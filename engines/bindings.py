"""Explicit source-bound electrical/native mapping, never name-based auto-guessing."""
import hashlib
import json
from schemas.graph import DesignGraph
from schemas.native import NativeSnapshot, NativeBindingSet


def graph_digest(graph: DesignGraph) -> str:
    return hashlib.sha256(graph.canonical_bytes()).hexdigest()


def snapshot_digest(snapshot: NativeSnapshot) -> str:
    data = json.dumps(snapshot.model_dump(mode="json"), sort_keys=True, separators=(",", ":"), allow_nan=False)
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def resolve_bindings(graph: DesignGraph, snapshot: NativeSnapshot, mapping: NativeBindingSet) -> dict:
    if mapping.graph_sha256 != graph_digest(graph):
        raise ValueError("Electrical graph changed; mapping requires review")
    if mapping.snapshot_sha256 != snapshot_digest(snapshot):
        raise ValueError("Native snapshot changed; mapping requires review")
    components = {c.id: c for c in graph.components}
    surfaces = {(t.tree_index, s.name): s for t in snapshot.trees for s in t.surfaces}
    resolved = []
    for binding in sorted(mapping.bindings, key=lambda b: b.component_id):
        component = components.get(binding.component_id)
        surface = surfaces.get((binding.tree_index, binding.surface_name))
        if component is None or surface is None:
            raise ValueError("Binding references a missing graph component or native instance")
        if surface.id != binding.catalog_id:
            raise ValueError("Native catalog identity differs from explicit mapping")
        resolved.append({"component_id": component.id, "kind": component.kind,
                         "tree_index": binding.tree_index, "surface": surface.model_dump(),
                         "mapping_citation": binding.citation.model_dump(),
                         "electrical_citation": component.citation.model_dump()})
    bound = {b.component_id for b in mapping.bindings}
    return {"format": "adigun-native-binding-report-v1", "graph_sha256": mapping.graph_sha256,
            "snapshot_sha256": mapping.snapshot_sha256, "units": "mm", "bindings": resolved,
            "unbound_components": sorted(set(components) - bound),
            "scope": "Source-bound review mapping; no inferred ratings, terminals, 3D depth or persistent native UUIDs"}
