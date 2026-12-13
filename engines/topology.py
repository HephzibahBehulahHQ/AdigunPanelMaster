"""Atomic, source-cited topology transactions; no native inference or cascade."""
import hashlib
from typing import Annotated, Literal
import rfc8785
from pydantic import Field
from engines.editing import design_digest, with_revision
from schemas.electrical import ElectricalDesign, make_electrical_design
from schemas.graph import Citation, Component, DesignGraph, PLCTag, StrictModel, Wire


class AddComponent(StrictModel):
    operation: Literal["add_component"]
    component: Component


class AddWire(StrictModel):
    operation: Literal["add_wire"]
    wire: Wire


class UpdateComponent(StrictModel):
    operation: Literal["update_component"]
    expected: Component
    component: Component


class AddTag(StrictModel):
    operation: Literal["add_tag"]
    tag: PLCTag


class RemoveComponent(StrictModel):
    operation: Literal["remove_component"]
    component_id: str = Field(strict=True, min_length=1)


class RemoveWire(StrictModel):
    operation: Literal["remove_wire"]
    wire_id: str = Field(strict=True, min_length=1)


class RemoveTag(StrictModel):
    operation: Literal["remove_tag"]
    tag_id: str = Field(strict=True, min_length=1)


class UnbindComponent(StrictModel):
    operation: Literal["unbind_component"]
    component_id: str = Field(strict=True, min_length=1)


Operation = Annotated[AddComponent | UpdateComponent | AddWire | AddTag | RemoveComponent | RemoveWire | RemoveTag | UnbindComponent,
                      Field(discriminator="operation")]


class TopologyTransaction(StrictModel):
    operation: Literal["topology_transaction"] = "topology_transaction"
    operations: tuple[Operation, ...] = Field(min_length=1, max_length=32)
    citation: Citation


class TopologyPreview(StrictModel):
    proposal_sha256: str
    before_sha256: str
    after_sha256: str
    edit: TopologyTransaction
    candidate: ElectricalDesign


def new_design(project: str) -> ElectricalDesign:
    if not isinstance(project, str) or not project.strip():
        raise ValueError("An explicit project name is required")
    return make_electrical_design(DesignGraph(schema_version="1.1", revision=1, project=project,
                                            components=(), wires=(), plc_tags=()))


def apply_transaction(source: ElectricalDesign, transaction: TopologyTransaction) -> ElectricalDesign:
    data = source.graph.model_dump(mode="json")
    assignments = list(source.bindings.bindings)
    changed_kinds = set()
    for op in transaction.operations:
        name = op.operation
        if name.startswith("add_"):
            field, value = {"add_component": ("components", getattr(op, "component", None)),
                            "add_wire": ("wires", getattr(op, "wire", None)),
                            "add_tag": ("plc_tags", getattr(op, "tag", None))}[name]
            if any(row["id"] == value.id for row in data[field]):
                raise ValueError("Added identity already exists")
            data[field].append(value.model_dump(mode="json"))
        elif name == "update_component":
            if op.component.id != op.expected.id:
                raise ValueError("Component edits preserve identity; renames require explicit rewiring")
            index = next((i for i, row in enumerate(data["components"]) if row["id"] == op.expected.id), None)
            if index is None or Component.model_validate(data["components"][index]) != op.expected:
                raise ValueError("Component properties no longer match their expected source")
            if op.component.kind != op.expected.kind:
                changed_kinds.add(op.component.id)
            data["components"][index] = op.component.model_dump(mode="json")
        elif name == "unbind_component":
            if not any(row.component_id == op.component_id for row in assignments):
                raise ValueError("Explicit assignment to remove does not exist")
            assignments = [row for row in assignments if row.component_id != op.component_id]
        else:
            field, identity = {"remove_component": ("components", getattr(op, "component_id", None)),
                               "remove_wire": ("wires", getattr(op, "wire_id", None)),
                               "remove_tag": ("plc_tags", getattr(op, "tag_id", None))}[name]
            if not any(row["id"] == identity for row in data[field]):
                raise ValueError("Removed identity does not exist")
            data[field] = [row for row in data[field] if row["id"] != identity]
    # Validate the complete final graph once. Missing endpoints, PLC references
    # and live UUID assignments fail rather than silently deleting dependants.
    if any(row.component_id in changed_kinds for row in assignments):
        raise ValueError("Changing a bound component kind requires explicit unbinding and review")
    from schemas.native import PersistentBindingSet
    graph = DesignGraph.model_validate({**data, "revision": source.graph.revision + 1})
    checked = ElectricalDesign(graph=graph, bindings=PersistentBindingSet(
        graph_sha256=hashlib.sha256(graph.canonical_bytes()).hexdigest(), bindings=tuple(assignments)))
    comparable = DesignGraph.model_validate({**data, "revision": source.graph.revision})
    if comparable.canonical_bytes() == source.graph.canonical_bytes() and tuple(assignments) == source.bindings.bindings:
        raise ValueError("Transaction has no authored effect")
    return checked


class TopologyEditor:
    def __init__(self, design: ElectricalDesign, history_limit: int = 32):
        if type(history_limit) is not int or not 1 <= history_limit <= 100:
            raise ValueError("History limit must be an integer from 1 to 100")
        self._design = ElectricalDesign.model_validate(design.model_dump(mode="json"))
        self._limit = history_limit
        self._history: list[ElectricalDesign] = []
        self._pending: TopologyPreview | None = None

    @property
    def design(self):
        return self._design

    @property
    def can_undo(self):
        return bool(self._history)

    def preview(self, edit: TopologyTransaction, expected_design_sha256: str) -> TopologyPreview:
        if expected_design_sha256 != design_digest(self._design):
            raise ValueError("Electrical design changed; review its current source first")
        edit = TopologyTransaction.model_validate(edit.model_dump(mode="json"))
        candidate = apply_transaction(self._design, edit)
        before, after = design_digest(self._design), design_digest(candidate)
        token = hashlib.sha256(rfc8785.dumps({"before": before, "after": after,
                                            "edit": edit.model_dump(mode="json")})).hexdigest()
        proposal = TopologyPreview(proposal_sha256=token, before_sha256=before,
                                   after_sha256=after, edit=edit, candidate=candidate)
        self._pending = proposal
        return proposal

    def approve(self, token: str):
        if self._pending is None or token != self._pending.proposal_sha256:
            raise ValueError("Approval does not identify the active topology proposal")
        if self._pending.before_sha256 != design_digest(self._design):
            raise ValueError("Topology proposal is stale")
        self._history.append(self._design)
        self._history = self._history[-self._limit:]
        self._design = self._pending.candidate
        self._pending = None
        return self._design

    def cancel(self):
        self._pending = None

    def undo(self, expected_design_sha256: str):
        if expected_design_sha256 != design_digest(self._design):
            raise ValueError("Undo requires the current complete design fingerprint")
        if not self._history:
            raise ValueError("No approved topology edit to undo")
        previous = self._history[-1]
        restored = with_revision(previous, previous.graph.model_dump(mode="json"), self._design.graph.revision + 1)
        self._history.pop()
        self._design, self._pending = restored, None
        return restored
