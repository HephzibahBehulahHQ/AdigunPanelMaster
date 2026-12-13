"""Bounded in-memory preview/approval/undo for explicit contact-polarity edits.

This is a deterministic engine, not an account service or an AI implementation.
Native geometry is outside its state and is never inferred or modified.
"""
import hashlib
import json
from typing import Literal
import rfc8785
from pydantic import Field, model_validator
from schemas.electrical import ElectricalDesign
from schemas.graph import Citation, DesignGraph, StrictModel
from schemas.native import PersistentBindingSet


def design_digest(design: ElectricalDesign) -> str:
    data = design.model_dump(mode="json")
    data["graph"] = json.loads(design.graph.canonical_bytes())
    data["bindings"]["bindings"].sort(key=lambda row: row["component_id"])
    return hashlib.sha256(rfc8785.dumps(data)).hexdigest()


class ContactEdit(StrictModel):
    operation: Literal["set_contact"] = "set_contact"
    wire_id: str = Field(strict=True, min_length=1)
    expected_contact: Literal["NO", "NC"]
    contact: Literal["NO", "NC"]
    citation: Citation

    @model_validator(mode="after")
    def actual_change(self):
        if self.expected_contact == self.contact:
            raise ValueError("Contact edit must change the declared polarity")
        return self


class EditPreview(StrictModel):
    proposal_sha256: str
    before_sha256: str
    after_sha256: str
    edit: ContactEdit
    candidate: ElectricalDesign


def with_revision(source: ElectricalDesign, graph_data: dict, revision: int) -> ElectricalDesign:
    graph = DesignGraph.model_validate({**graph_data, "revision": revision})
    mapping = PersistentBindingSet(graph_sha256=hashlib.sha256(graph.canonical_bytes()).hexdigest(),
                                   bindings=source.bindings.bindings)
    return ElectricalDesign(graph=graph, bindings=mapping)


class ContactEditor:
    """One active proposal, bounded approved history, no mutation on preview.

    Callers must present the preview and obtain approval before calling approve.
    Approval tokens pin the entire electrical document, including UUID mappings.
    This engine provides no authentication or persistence guarantee.
    """
    def __init__(self, design: ElectricalDesign, history_limit: int = 32):
        if type(history_limit) is not int or not 1 <= history_limit <= 100:
            raise ValueError("History limit must be an integer from 1 to 100")
        self._design = ElectricalDesign.model_validate(design.model_dump(mode="json"))
        self._history_limit = history_limit
        self._history: list[ElectricalDesign] = []
        self._pending: EditPreview | None = None

    @property
    def design(self) -> ElectricalDesign:
        return self._design

    @property
    def can_undo(self) -> bool:
        return bool(self._history)

    def preview(self, edit: ContactEdit, expected_design_sha256: str) -> EditPreview:
        if expected_design_sha256 != design_digest(self._design):
            raise ValueError("Electrical design changed; review its current source first")
        edit = ContactEdit.model_validate(edit.model_dump(mode="json"))
        data = self._design.graph.model_dump(mode="json")
        wire = next((w for w in data["wires"] if w["id"] == edit.wire_id), None)
        if wire is None or wire["role"] != "control" or wire["contact"] != edit.expected_contact:
            raise ValueError("Contact edit does not match the current control wire")
        wire["contact"] = edit.contact
        wire["citation"] = edit.citation.model_dump(mode="json")
        candidate = with_revision(self._design, data, self._design.graph.revision + 1)
        before, after = design_digest(self._design), design_digest(candidate)
        token = hashlib.sha256(rfc8785.dumps({"before": before, "after": after,
                                            "edit": edit.model_dump(mode="json")})).hexdigest()
        proposal = EditPreview(proposal_sha256=token, before_sha256=before,
                               after_sha256=after, edit=edit, candidate=candidate)
        self._pending = proposal
        return proposal

    def approve(self, proposal_sha256: str) -> ElectricalDesign:
        pending = self._pending
        if pending is None or pending.proposal_sha256 != proposal_sha256:
            raise ValueError("Approval does not identify the active proposal")
        if pending.before_sha256 != design_digest(self._design):
            raise ValueError("Proposal is stale; preview and review again")
        self._history.append(self._design)
        self._history = self._history[-self._history_limit:]
        self._design = pending.candidate
        self._pending = None
        return self._design

    def cancel(self) -> None:
        self._pending = None

    def undo(self, expected_design_sha256: str) -> ElectricalDesign:
        if expected_design_sha256 != design_digest(self._design):
            raise ValueError("Electrical design changed; undo requires current source")
        if not self._history:
            raise ValueError("No approved contact edit to undo")
        previous = self._history[-1]
        restored = with_revision(previous, previous.graph.model_dump(mode="json"), self._design.graph.revision + 1)
        self._history.pop()
        self._design = restored
        self._pending = None
        return restored
