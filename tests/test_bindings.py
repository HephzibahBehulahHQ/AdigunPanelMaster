import copy
import unittest
from pydantic import ValidationError
from engines.bindings import graph_digest, snapshot_digest, resolve_bindings
from engines.documents import compile_documents
from engines.drainage import reference_graph
from schemas.graph import DesignGraph
from schemas.native import NativeSnapshot, NativeBindingSet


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


if __name__ == "__main__":
    unittest.main()
