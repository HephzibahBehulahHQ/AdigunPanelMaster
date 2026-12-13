import csv
import hashlib
import io
import json
import unittest
from xml.etree import ElementTree as ET

from engines.documents import compile_documents, ROWS_PER_PAGE, SVG
from engines.drainage import reference_graph
from schemas.graph import DesignGraph


class DocumentTests(unittest.TestCase):
    def test_graph_source_and_every_declared_terminal_are_retained(self):
        graph = reference_graph()
        before = graph.model_dump_json()
        files = compile_documents(graph)
        restored = DesignGraph.model_validate_json(files["graph.json"])
        self.assertEqual({c.id: c for c in restored.components}, {c.id: c for c in graph.components})
        self.assertEqual(restored.wires, graph.wires)
        self.assertEqual(restored.plc_tags, graph.plc_tags)
        self.assertEqual(graph.model_dump_json(), before)
        rows = list(csv.DictReader(io.StringIO(files["terminals.csv"].decode())))
        self.assertEqual({(r["component"], r["terminal"]) for r in rows},
                         {(c.id, t) for c in graph.components for t in c.terminals})
        connected = {(r["component"], r["terminal"]) for r in rows if r["status"] == "connected"}
        self.assertEqual(connected, {("THR1", "96"), ("PLC1", "X04")})
        self.assertEqual(sum(r["status"] == "open" for r in rows), 8)
        for row in rows:
            self.assertEqual(json.loads(row["wire_ids"]), ["W_X04"] if row["status"] == "connected" else [])
        manifest = json.loads(files["manifest.json"])
        self.assertEqual(manifest["graph_sha256"], hashlib.sha256(files["graph.json"]).hexdigest())
        self.assertEqual(set(manifest["files"]), set(files) - {"manifest.json"})
        for name, digest in manifest["files"].items():
            self.assertEqual(hashlib.sha256(files[name]).hexdigest(), digest)

    def test_pagination_covers_wires_and_their_exact_endpoints_once(self):
        data = reference_graph().model_dump()
        wire = data["wires"][0]
        data["wires"] = [dict(wire, id=f"W_{i:03}") for i in range(ROWS_PER_PAGE * 2 + 1)]
        data["plc_tags"] = []
        graph = DesignGraph.model_validate(data)
        files = compile_documents(graph)
        sheets = [value for name, value in files.items() if name.endswith(".svg")]
        self.assertEqual(len(sheets), 3)
        found = {}
        for sheet in sheets:
            root = ET.fromstring(sheet)
            self.assertLessEqual(len(root.findall(f"{{{SVG}}}g")), ROWS_PER_PAGE)
            for group in root.findall(f"{{{SVG}}}g"):
                wire_id = group.attrib["data-wire-id"]
                self.assertNotIn(wire_id, found)
                endpoints = [(t.attrib["data-component"], t.attrib["data-terminal"])
                             for t in group.findall(f"{{{SVG}}}text") if "data-terminal" in t.attrib]
                found[wire_id] = endpoints
        self.assertEqual(set(found), {w.id for w in graph.wires})
        self.assertTrue(all(v == [("THR1", "96"), ("PLC1", "X04")] for v in found.values()))

    def test_contact_change_updates_sheet_and_digest_deterministically(self):
        good = compile_documents(reference_graph("NC"))
        bad = compile_documents(reference_graph("NO"))
        self.assertNotEqual(good["connections-001.svg"], bad["connections-001.svg"])
        self.assertNotEqual(json.loads(good["manifest.json"])["graph_sha256"],
                            json.loads(bad["manifest.json"])["graph_sha256"])
        self.assertEqual(good, compile_documents(reference_graph("NC")))
        self.assertIn(b" | NC | ", good["connections-001.svg"])
        self.assertIn(b" | NO | ", bad["connections-001.svg"])

    def test_xml_and_csv_user_text_is_data_and_remains_exact_in_json(self):
        data = reference_graph().model_dump()
        data["project"] = '<script>alert("test")</script> & example'
        data["components"][0]["terminals"] += (" =1+1",)
        graph = DesignGraph.model_validate(data)
        files = compile_documents(graph)
        root = ET.fromstring(files["connections-001.svg"])
        self.assertFalse(root.findall(f".//{{{SVG}}}script"))
        self.assertIn(data["project"], "".join(root.itertext()))
        rows = list(csv.DictReader(io.StringIO(files["terminals.csv"].decode())))
        self.assertIn("' =1+1", {r["terminal"] for r in rows})
        self.assertIn(" =1+1", next(c for c in DesignGraph.model_validate_json(files["graph.json"]).components if c.id == "THR1").terminals)
        data["project"] = "Invalid\x00XML"
        with self.assertRaises(ValueError):
            compile_documents(DesignGraph.model_validate(data))

    def test_empty_graph_and_input_order_do_not_invent_connections(self):
        graph = reference_graph()
        data = graph.model_dump()
        data["components"] = tuple(reversed(data["components"]))
        self.assertEqual(compile_documents(graph), compile_documents(DesignGraph.model_validate(data)))
        data["wires"] = data["plc_tags"] = []
        files = compile_documents(DesignGraph.model_validate(data))
        self.assertFalse(ET.fromstring(files["connections-001.svg"]).findall(f"{{{SVG}}}g"))
        self.assertTrue(all(r["status"] == "open" for r in csv.DictReader(io.StringIO(files["terminals.csv"].decode()))))


if __name__ == "__main__":
    unittest.main()
