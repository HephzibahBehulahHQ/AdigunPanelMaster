import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from pydantic import ValidationError
from engines.drainage import reference_graph
from schemas.electrical import ElectricalDesign, make_electrical_design
from schemas.graph import DesignGraph
from schemas.native import PersistentBindingSet


class ElectricalDesignTests(unittest.TestCase):
    def test_explicit_migration_preserves_source_and_connections(self):
        source = reference_graph()
        original = source.canonical_bytes()
        bindings = PersistentBindingSet(graph_sha256=hashlib.sha256(original).hexdigest(), bindings=())
        design = make_electrical_design(source, bindings)
        self.assertEqual(source.canonical_bytes(), original)
        self.assertEqual(design.graph.wires, source.wires)
        self.assertEqual(design.graph.plc_tags, source.plc_tags)
        self.assertEqual(design.graph.schema_version, '1.1')
        self.assertEqual(ElectricalDesign.model_validate_json(design.model_dump_json()), design)
        self.assertNotEqual(design.bindings.graph_sha256, bindings.graph_sha256)
        with self.assertRaises(ValueError):
            make_electrical_design(source, bindings.model_copy(update={'graph_sha256': '0'*64}))

    def test_explicit_assignments_preserved_and_missing_components_rejected(self):
        graph = reference_graph()
        mapping = PersistentBindingSet.model_validate({
            'version': 2, 'graph_sha256': hashlib.sha256(graph.canonical_bytes()).hexdigest(),
            'bindings': [{'component_id': graph.components[0].id,
                'instance_uuid': '12345678-1234-4234-8234-123456789abc',
                'catalog_id': 'reviewed-native-part',
                'citation': {'document': 'Manual review', 'clause': 'Assignment', 'locator': 'Test fixture'}}]})
        design = make_electrical_design(graph, mapping)
        self.assertEqual(design.bindings.bindings, mapping.bindings)
        data = design.model_dump(mode='json')
        data['bindings']['bindings'][0]['component_id'] = 'MISSING'
        with self.assertRaises(ValidationError):
            ElectricalDesign.model_validate(data)
        data = design.model_dump(mode='json')
        data['bindings']['bindings'].append(dict(data['bindings']['bindings'][0]))
        with self.assertRaises(ValidationError):
            ElectricalDesign.model_validate(data)

    def test_fingerprint_detects_contact_change(self):
        data = make_electrical_design(reference_graph()).model_dump(mode='json')
        data['graph']['wires'][0]['contact'] = 'NO'
        with self.assertRaises(ValidationError):
            ElectricalDesign.model_validate(data)
        migrated = make_electrical_design(DesignGraph.model_validate(data['graph']))
        self.assertNotEqual(migrated.bindings.graph_sha256, data['bindings']['graph_sha256'])

    def test_shared_numeric_and_unicode_domain(self):
        data = reference_graph().model_dump(mode='json')
        data.update(schema_version='1.1', revision=9007199254740992)
        with self.assertRaises(ValueError):
            DesignGraph.model_validate(data)
        data.update(revision=1, project='bad\ud800')
        with self.assertRaises((ValueError, UnicodeError)):
            DesignGraph.model_validate(data)

    def test_canonical_javascript_interoperability(self):
        data = reference_graph().model_dump(mode='json')
        data.update(schema_version='1.1', project='Yorùbá 😀 Straße')
        data['wires'] += [dict(data['wires'][0], id=identity) for identity in ('\ue000', '😀')]
        for number in (5e-324, 1e-7, 1e-6, 1e20, 1e21, 333333333.33333329, 0.00000123456789):
            data['components'][0]['rated_current_a'] = number
            graph = DesignGraph.model_validate(data)
            result = subprocess.run(['node', 'tests/canonical_graph.cjs'], input=graph.model_dump_json(), text=True, capture_output=True, check=True)
            self.assertEqual(result.stdout.encode(), graph.canonical_bytes())
        reversed_data = graph.model_dump(mode='json')
        reversed_data['components'].reverse()
        self.assertEqual(DesignGraph.model_validate(reversed_data).canonical_bytes(), graph.canonical_bytes())

    def test_browser_design_validation_and_normalized_roundtrip(self):
        design = make_electrical_design(reference_graph())
        result = subprocess.run(['node', 'tests/electrical_design.cjs', design.graph.canonical_bytes().decode()],
            input=design.model_dump_json(), text=True, capture_output=True, check=True)
        self.assertEqual(ElectricalDesign.model_validate_json(result.stdout), design)

    def test_cli_migration_and_required_source(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)/'source.json'
            path.write_text(reference_graph().model_dump_json())
            result = subprocess.run([sys.executable, '-m', 'backend', '--format', 'electrical-design', '--graph', str(path)], capture_output=True, text=True, check=True)
            design = ElectricalDesign.model_validate_json(result.stdout)
            self.assertEqual(design.graph.wires, reference_graph().wires)
        result = subprocess.run([sys.executable, '-m', 'backend', '--format', 'electrical-design'], capture_output=True, text=True)
        self.assertEqual(result.returncode, 2)
