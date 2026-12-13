"""Canonical editable design/configuration; distinct from compiled reports."""
import hashlib
from typing import Literal
from pydantic import model_validator
from schemas.graph import StrictModel, DesignGraph
from schemas.native import PersistentBindingSet


class ElectricalDesign(StrictModel):
    version: Literal[1] = 1
    kind: Literal["adigun-electrical-design"] = "adigun-electrical-design"
    graph: DesignGraph
    bindings: PersistentBindingSet

    @model_validator(mode="after")
    def checked_design(self):
        if self.graph.schema_version != "1.1":
            raise ValueError("Electrical designs require shared canonical graph schema 1.1")
        if self.bindings.graph_sha256 != hashlib.sha256(self.graph.canonical_bytes()).hexdigest():
            raise ValueError("Electrical design graph fingerprint does not match its bindings")
        ids = {c.id for c in self.graph.components}
        if any(b.component_id not in ids for b in self.bindings.bindings):
            raise ValueError("Electrical design binding references a missing graph component")
        if len(self.graph.components)>4096 or len(self.graph.wires)>8192 or len(self.graph.plc_tags)>8192:
            raise ValueError("Electrical design exceeds the bounded editing contract")
        return self


def make_electrical_design(graph: DesignGraph, bindings: PersistentBindingSet | None = None) -> ElectricalDesign:
    """Explicit 1.0→1.1 digest migration; no terminal/native assignment inference."""
    if bindings and bindings.graph_sha256 != hashlib.sha256(graph.canonical_bytes()).hexdigest():
        raise ValueError("Input bindings do not belong to the supplied source graph")
    data = graph.model_dump()
    data["schema_version"] = "1.1"
    upgraded = DesignGraph.model_validate(data)
    mapping = PersistentBindingSet(graph_sha256=hashlib.sha256(upgraded.canonical_bytes()).hexdigest(),
                                   bindings=bindings.bindings if bindings else ())
    return ElectricalDesign(graph=upgraded, bindings=mapping)
