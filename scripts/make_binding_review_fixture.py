"""Compile an actual captured native UUID into an explicit synthetic UI report."""
import argparse
import json
from pathlib import Path
from engines.bindings import graph_digest, resolve_persistent_bindings
from schemas.electrical import make_electrical_design
from schemas.graph import Citation, Component, DesignGraph
from schemas.native import NativeSnapshot, NativeInstanceRegistry, PersistentBindingSet, PersistentNativeBinding

parser = argparse.ArgumentParser()
parser.add_argument('--instance-uuid', required=True)
parser.add_argument('--output', type=Path, required=True)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
snapshot = NativeSnapshot.model_validate_json((root / '.work/native-review-snapshot.json').read_bytes())
registry = NativeInstanceRegistry.model_validate_json((root / '.work/native-review-ids.json').read_bytes())
instance = next(i for i in registry.instances if str(i.uuid) == args.instance_uuid)
citation = Citation(document='browser-review-fixture', clause='Explicit QF1 UUID binding',
                    locator='Actual native geometry; synthetic logical tag, no physical terminal/rating claim')
graph = DesignGraph(revision=1, project='Native binding inspection fixture', components=(
    Component(id='QF1', kind='breaker', terminals=('test_a', 'test_b'), citation=citation),), wires=(), plc_tags=())
mapping = PersistentBindingSet(graph_sha256=graph_digest(graph), bindings=(PersistentNativeBinding(
    component_id='QF1', instance_uuid=instance.uuid, catalog_id=instance.catalog_id, citation=citation),))
report = resolve_persistent_bindings(graph, snapshot, registry, mapping)
args.output.write_text(json.dumps(report, indent=2) + '\n')

# Store the same explicit assignment as authored data, then compile its new digest.
design = make_electrical_design(graph, mapping)
args.output.with_suffix('.design.json').write_text(design.model_dump_json(indent=2))
args.output.with_suffix('.design-report.json').write_text(json.dumps(
    resolve_persistent_bindings(design.graph, snapshot, registry, design.bindings), indent=2)+'\n')
