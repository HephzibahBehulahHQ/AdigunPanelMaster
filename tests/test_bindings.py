import copy
import unittest
from pydantic import ValidationError
from engines.bindings import graph_digest, snapshot_digest, resolve_bindings, resolve_persistent_bindings
from engines.documents import compile_documents
from engines.drainage import reference_graph
from schemas.graph import DesignGraph
from schemas.native import NativeSnapshot, NativeBindingSet, NativeInstanceRegistry, PersistentBindingSet


def fixture():
    graph_data = reference_graph().model_dump()
    citation = graph_data["components"][0]["citation"]
    graph_data["components"] += tuple({"id": f"QF{i}", "kind": "breaker", "terminals": ("1", "2"), "citation": citation}
                                      for i in (1, 2))
    graph = DesignGraph.model_validate(graph_data)
    snapshot = NativeSnapshot.model_validate({"kind": "panelmaster-native-geometry", "version": 1,
        "units": "mm", "library_loaded": True, "trees": [{"tree_index": 0, "width_mm": 450,
        "height_mm": 550, "anchors": [], "surfaces": [
        {"id": "Breaker2P", "name": name, "x_mm": x, "y_mm": 40, "rotation_deg": 90,
         "width_mm": 35.4, "height_mm": 86.3} for name, x in (("Breaker", 25), ("Breaker(1)", -40))]}]})
    mapping = NativeBindingSet.model_validate({"graph_sha256": graph_digest(graph), "snapshot_sha256": snapshot_digest(snapshot),
        "bindings": [{"component_id": f"QF{i}", "tree_index": 0, "surface_name": name,
                      "catalog_id": "Breaker2P", "citation": citation} for i, name in ((1, "Breaker"), (2, "Breaker(1)"))]})
    return graph, snapshot, mapping


class BindingTests(unittest.TestCase):
    def test_two_instances_of_same_catalog_part_remain_distinct(self):
        graph, snapshot, mapping = fixture()
        before = snapshot.model_dump_json()
        report = resolve_bindings(graph, snapshot, mapping)
        self.assertEqual([(b["component_id"], b["surface"]["x_mm"]) for b in report["bindings"]], [("QF1", 25), ("QF2", -40)])
        self.assertTrue(all(b["surface"]["width_mm"] == 35.4 and b["surface"]["height_mm"] == 86.3 for b in report["bindings"]))
        self.assertEqual(report["unbound_components"], ["P1", "P2", "PLC1", "THR1"])
        self.assertEqual(snapshot.model_dump_json(), before)
        self.assertEqual(report, resolve_bindings(graph, snapshot, mapping))

    def test_edit_move_rename_and_graph_changes_invalidate_mapping(self):
        graph, snapshot, mapping = fixture()
        for field, value in (("x_mm", 26), ("rotation_deg", 180), ("width_mm", 36), ("name", "Renamed")):
            data = snapshot.model_dump()
            data["trees"][0]["surfaces"][0][field] = value
            with self.assertRaisesRegex(ValueError, "snapshot changed"):
                resolve_bindings(graph, NativeSnapshot.model_validate(data), mapping)
        data = graph.model_dump()
        data["revision"] += 1
        with self.assertRaisesRegex(ValueError, "graph changed"):
            resolve_bindings(DesignGraph.model_validate(data), snapshot, mapping)

    def test_missing_and_conflicting_references_never_auto_match_catalog_id(self):
        graph, snapshot, mapping = fixture()
        for field, value in (("component_id", "Missing"), ("surface_name", "Missing"), ("catalog_id", "Different")):
            data = mapping.model_dump()
            data["bindings"][0][field] = value
            with self.assertRaises(ValueError):
                resolve_bindings(graph, snapshot, NativeBindingSet.model_validate(data))
        data = mapping.model_dump()
        data["bindings"] += (copy.deepcopy(data["bindings"][0]),)
        with self.assertRaises(ValidationError):
            NativeBindingSet.model_validate(data)
        data = snapshot.model_dump()
        data["trees"][0]["surfaces"][1]["name"] = "Breaker"
        with self.assertRaises(ValidationError):
            NativeSnapshot.model_validate(data)

    def test_units_and_nonfinite_geometry_are_rejected(self):
        _, snapshot, _ = fixture()
        data = snapshot.model_dump()
        data["units"] = "px"
        with self.assertRaises(ValidationError):
            NativeSnapshot.model_validate(data)
        for value in (float("inf"), float("nan"), -1):
            data = snapshot.model_dump()
            data["trees"][0]["surfaces"][0]["width_mm"] = value
            with self.assertRaises(ValidationError):
                NativeSnapshot.model_validate(data)

    def test_graph_digest_is_the_same_as_document_source_receipt(self):
        import json
        graph, _, _ = fixture()
        self.assertEqual(graph_digest(graph), json.loads(compile_documents(graph)["manifest.json"])["graph_sha256"])


def persistent_fixture():
    graph, snapshot, old = fixture()
    uuids = ("cfddc04a-962b-40ae-9b4f-2aa860191bad", "e479ef3e-0b23-444b-8ab6-a6dfbb76d7f0")
    registry = NativeInstanceRegistry.model_validate({"instances": [
        {"uuid": uuid, "tree_index": row.tree_index, "surface_name": row.surface_name, "catalog_id": row.catalog_id}
        for uuid, row in zip(uuids, old.bindings)]})
    mapping = PersistentBindingSet.model_validate({"graph_sha256": graph_digest(graph), "bindings": [
        {"component_id": row.component_id, "instance_uuid": uuid, "catalog_id": row.catalog_id, "citation": row.citation.model_dump()}
        for uuid, row in zip(uuids, old.bindings)]})
    return graph, snapshot, registry, mapping


class PersistentBindingTests(unittest.TestCase):
    def test_move_and_rename_follow_uuid_without_rematching_catalog_copies(self):
        graph, snapshot, registry, mapping = persistent_fixture()
        before = snapshot.model_dump_json()
        geometry = snapshot.model_dump()
        geometry["trees"][0]["surfaces"][0].update(name="Renamed", x_mm=120, rotation_deg=180)
        ids = registry.model_dump(mode="json")
        ids["instances"][0]["surface_name"] = "Renamed"
        report = resolve_persistent_bindings(graph, NativeSnapshot.model_validate(geometry), NativeInstanceRegistry.model_validate(ids), mapping)
        self.assertEqual([(b["component_id"], b["surface"]["x_mm"]) for b in report["bindings"]], [("QF1", 120), ("QF2", -40)])
        self.assertEqual(report["bindings"][0]["instance_uuid"], str(mapping.bindings[0].instance_uuid))
        self.assertEqual(snapshot.model_dump_json(), before)

    def test_delete_or_replace_does_not_fall_back_to_identical_catalog_part(self):
        graph, snapshot, registry, mapping = persistent_fixture()
        ids = registry.model_dump(mode="json")
        ids["instances"] = ids["instances"][1:]
        geometry = snapshot.model_dump()
        geometry["trees"][0]["surfaces"] = geometry["trees"][0]["surfaces"][1:]
        with self.assertRaisesRegex(ValueError, "UUID is missing"):
            resolve_persistent_bindings(graph, NativeSnapshot.model_validate(geometry), NativeInstanceRegistry.model_validate(ids), mapping)
        ids = registry.model_dump(mode="json")
        ids["instances"][0]["uuid"] = "15da8a79-5e23-44f2-b73c-f0f4528c01b5"
        with self.assertRaisesRegex(ValueError, "UUID is missing"):
            resolve_persistent_bindings(graph, snapshot, NativeInstanceRegistry.model_validate(ids), mapping)

    def test_registry_geometry_and_expected_catalog_are_cross_checked(self):
        graph, snapshot, registry, mapping = persistent_fixture()
        for field in ("surface_name", "catalog_id"):
            ids = registry.model_dump(mode="json")
            ids["instances"][0][field] = "Wrong"
            with self.assertRaisesRegex(ValueError, "registry does not match"):
                resolve_persistent_bindings(graph, snapshot, NativeInstanceRegistry.model_validate(ids), mapping)
        data = mapping.model_dump(mode="json")
        data["bindings"][0]["catalog_id"] = "Wrong"
        with self.assertRaisesRegex(ValueError, "catalog changed"):
            resolve_persistent_bindings(graph, snapshot, registry, PersistentBindingSet.model_validate(data))

    def test_stale_graph_and_duplicate_uuid_bindings_are_rejected(self):
        graph, snapshot, registry, mapping = persistent_fixture()
        data = graph.model_dump()
        data["revision"] += 1
        with self.assertRaisesRegex(ValueError, "graph changed"):
            resolve_persistent_bindings(DesignGraph.model_validate(data), snapshot, registry, mapping)
        data = mapping.model_dump(mode="json")
        data["bindings"][1]["instance_uuid"] = data["bindings"][0]["instance_uuid"]
        with self.assertRaises(ValidationError):
            PersistentBindingSet.model_validate(data)
        data = registry.model_dump(mode="json")
        data["instances"][1]["uuid"] = data["instances"][0]["uuid"]
        with self.assertRaises(ValidationError):
            NativeInstanceRegistry.model_validate(data)

    def test_persistent_json_roundtrip_preserves_identities_and_provenance(self):
        graph, snapshot, registry, mapping = persistent_fixture()
        reopened = PersistentBindingSet.model_validate_json(mapping.model_dump_json())
        report = resolve_persistent_bindings(graph, snapshot, registry, reopened)
        self.assertEqual(report, resolve_persistent_bindings(graph, snapshot, registry, mapping))
        self.assertTrue(all(b["mapping_citation"] and b["electrical_citation"] for b in report["bindings"]))
        self.assertEqual(report["unbound_components"], ["P1", "P2", "PLC1", "THR1"])


if __name__ == "__main__":
    unittest.main()
