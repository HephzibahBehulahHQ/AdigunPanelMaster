"""Explicit source-bound electrical/native mapping, never name-based auto-guessing."""
import hashlib
import json
from schemas.graph import DesignGraph
from schemas.native import NativeSnapshot, NativeBindingSet, NativeInstanceRegistry, PersistentBindingSet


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


def resolve_persistent_bindings(graph: DesignGraph, snapshot: NativeSnapshot,
                                registry: NativeInstanceRegistry, mapping: PersistentBindingSet) -> dict:
    """Follow actual placed UUIDs, never substitute another copy of a catalog part."""
    if mapping.graph_sha256 != graph_digest(graph):
        raise ValueError("Electrical graph changed; persistent mapping requires review")
    components = {c.id: c for c in graph.components}
    surfaces = {(t.tree_index, s.name): s for t in snapshot.trees for s in t.surfaces}
    instances = {}
    for instance in registry.instances:
        surface = surfaces.get((instance.tree_index, instance.surface_name))
        if surface is None or surface.id != instance.catalog_id:
            raise ValueError("Native registry does not match the current geometry snapshot")
        instances[instance.uuid] = (instance, surface)
    resolved = []
    for binding in sorted(mapping.bindings, key=lambda b: b.component_id):
        if binding.component_id not in components:
            raise ValueError("Persistent binding references a missing graph component")
        found = instances.get(binding.instance_uuid)
        if found is None:
            raise ValueError("Bound native UUID is missing; no catalog fallback is permitted")
        instance, surface = found
        if surface.id != binding.catalog_id:
            raise ValueError("Bound native catalog changed; persistent mapping requires review")
        component = components[binding.component_id]
        resolved.append({"component_id": component.id, "instance_uuid": str(instance.uuid),
                         "kind": component.kind, "tree_index": instance.tree_index,
                         "surface": surface.model_dump(), "mapping_citation": binding.citation.model_dump(),
                         "electrical_citation": component.citation.model_dump()})
    bound_components = {b.component_id for b in mapping.bindings}
    bound_instances = {b.instance_uuid for b in mapping.bindings}
    selectors = {(i.tree_index, i.surface_name) for i in registry.instances}
    return {"format": "adigun-native-binding-report-v2", "graph_sha256": mapping.graph_sha256,
            "snapshot_sha256": snapshot_digest(snapshot), "units": "mm", "bindings": resolved,
            "unbound_components": sorted(set(components) - bound_components),
            "unbound_instance_uuids": sorted(str(i.uuid) for i in registry.instances if i.uuid not in bound_instances),
            "surfaces_without_instance_ids": [{"tree_index": index, "name": name, "catalog_id": surface.id}
                                             for (index, name), surface in sorted(surfaces.items()) if (index, name) not in selectors],
            "scope": "Read-only live UUID mapping; no inferred ratings, terminal positions, physical routing or automatic electrical editing"}
