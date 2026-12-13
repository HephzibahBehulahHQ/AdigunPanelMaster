"""Explicit, cited graph/native assignments; never infer device compatibility."""
import hashlib
from typing import Literal
import rfc8785
from pydantic import Field, UUID4, model_validator
from engines.bindings import resolve_persistent_bindings
from engines.editing import design_digest, with_revision
from schemas.electrical import ElectricalDesign
from schemas.graph import Citation, StrictModel
from schemas.native import NativeSnapshot, NativeInstanceRegistry, PersistentBindingSet, PersistentNativeBinding


def context_digest(snapshot: NativeSnapshot, registry: NativeInstanceRegistry) -> str:
    """Pin exact geometry and stable identities, independent of registry order."""
    data = registry.model_dump(mode="json")
    data["instances"].sort(key=lambda row: row["uuid"])
    return hashlib.sha256(rfc8785.dumps({"snapshot": snapshot.model_dump(mode="json"),
                                       "registry": data})).hexdigest()


class AssignmentEdit(StrictModel):
    operation: Literal["bind", "unbind"]
    component_id: str = Field(strict=True, min_length=1)
    expected_instance_uuid: UUID4 | None
    instance_uuid: UUID4 | None
    catalog_id: str | None
    citation: Citation

    @model_validator(mode="after")
    def explicit_target(self):
        if self.operation == "bind":
            if self.instance_uuid is None or not self.catalog_id:
                raise ValueError("Binding requires an explicit UUID and catalog identity")
        elif self.expected_instance_uuid is None or self.instance_uuid is not None or self.catalog_id is not None:
            raise ValueError("Unbinding requires the current UUID and no replacement target")
        return self


class AssignmentPreview(StrictModel):
    proposal_sha256: str
    before_sha256: str
    after_sha256: str
    native_context_sha256: str
    edit: AssignmentEdit
    candidate: ElectricalDesign


class AssignmentEditor:
    """Bounded local history; callers supply fresh actual native context each time.

    No authentication, persistence, placement, pin mapping or rating inference.
    Existing missing bindings must be explicitly unbound/reassigned; unrelated
    missing bindings prevent approval rather than receiving a catalog fallback.
    """
    def __init__(self, design: ElectricalDesign, history_limit: int = 32):
        if type(history_limit) is not int or not 1 <= history_limit <= 100:
            raise ValueError("History limit must be an integer from 1 to 100")
        self._design = ElectricalDesign.model_validate(design.model_dump(mode="json"))
        self._limit = history_limit
        self._history: list[ElectricalDesign] = []
        self._pending: AssignmentPreview | None = None

    @property
    def design(self):
        return self._design

    @property
    def can_undo(self):
        return bool(self._history)

    def _checked(self, snapshot, registry):
        snapshot = NativeSnapshot.model_validate(snapshot.model_dump(mode="json"))
        registry = NativeInstanceRegistry.model_validate(registry.model_dump(mode="json"))
        # Validate every registry selector, even when the document is unbound.
        empty = PersistentBindingSet(graph_sha256=self._design.bindings.graph_sha256, bindings=())
        resolve_persistent_bindings(self._design.graph, snapshot, registry, empty)
        return snapshot, registry

    def preview(self, edit: AssignmentEdit, expected_design_sha256: str,
                snapshot: NativeSnapshot, registry: NativeInstanceRegistry) -> AssignmentPreview:
        if expected_design_sha256 != design_digest(self._design):
            raise ValueError("Electrical design changed; review its current source first")
        snapshot, registry = self._checked(snapshot, registry)
        edit = AssignmentEdit.model_validate(edit.model_dump(mode="json"))
        if edit.component_id not in {c.id for c in self._design.graph.components}:
            raise ValueError("Assignment references a missing graph component")
        rows = list(self._design.bindings.bindings)
        current = next((b for b in rows if b.component_id == edit.component_id), None)
        if (current.instance_uuid if current else None) != edit.expected_instance_uuid:
            raise ValueError("Assignment no longer matches the expected native UUID")
        rows = [b for b in rows if b.component_id != edit.component_id]
        if edit.operation == "bind":
            target = next((i for i in registry.instances if i.uuid == edit.instance_uuid), None)
            if target is None or target.catalog_id != edit.catalog_id:
                raise ValueError("Explicit native UUID/catalog is not present")
            replacement = PersistentNativeBinding(component_id=edit.component_id,
                instance_uuid=edit.instance_uuid, catalog_id=edit.catalog_id, citation=edit.citation)
            if current == replacement:
                raise ValueError("Assignment must change the declared mapping or its source")
            rows.append(replacement)
        base = ElectricalDesign(graph=self._design.graph, bindings=PersistentBindingSet(
            graph_sha256=self._design.bindings.graph_sha256, bindings=tuple(rows)))
        candidate = with_revision(base, base.graph.model_dump(mode="json"), self._design.graph.revision + 1)
        resolve_persistent_bindings(candidate.graph, snapshot, registry, candidate.bindings)
        before, after = design_digest(self._design), design_digest(candidate)
        native = context_digest(snapshot, registry)
        token = hashlib.sha256(rfc8785.dumps({"before": before, "after": after,
            "native_context": native, "edit": edit.model_dump(mode="json")})).hexdigest()
        proposal = AssignmentPreview(proposal_sha256=token, before_sha256=before,
            after_sha256=after, native_context_sha256=native, edit=edit, candidate=candidate)
        self._pending = proposal
        return proposal

    def approve(self, proposal_sha256: str, snapshot: NativeSnapshot,
                registry: NativeInstanceRegistry) -> ElectricalDesign:
        pending = self._pending
        if pending is None or pending.proposal_sha256 != proposal_sha256:
            raise ValueError("Approval does not identify the active proposal")
        snapshot, registry = self._checked(snapshot, registry)
        if pending.before_sha256 != design_digest(self._design) or pending.native_context_sha256 != context_digest(snapshot, registry):
            raise ValueError("Design or native context changed; preview and review again")
        resolve_persistent_bindings(pending.candidate.graph, snapshot, registry, pending.candidate.bindings)
        self._history.append(self._design)
        self._history = self._history[-self._limit:]
        self._design, self._pending = pending.candidate, None
        return self._design

    def cancel(self):
        self._pending = None

    def undo(self, expected_design_sha256: str, snapshot: NativeSnapshot,
             registry: NativeInstanceRegistry) -> ElectricalDesign:
        if expected_design_sha256 != design_digest(self._design):
            raise ValueError("Electrical design changed; undo requires current source")
        if not self._history:
            raise ValueError("No approved assignment to undo")
        snapshot, registry = self._checked(snapshot, registry)
        previous = self._history[-1]
        candidate = with_revision(previous, previous.graph.model_dump(mode="json"), self._design.graph.revision + 1)
        resolve_persistent_bindings(candidate.graph, snapshot, registry, candidate.bindings)
        self._history.pop()
        self._design, self._pending = candidate, None
        return candidate
