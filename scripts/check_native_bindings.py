"""Resolve explicit graph mapping against actual browser-engine snapshots."""
import json
from pathlib import Path
from engines.bindings import graph_digest, snapshot_digest, resolve_bindings
from engines.drainage import reference_graph
from schemas.graph import DesignGraph, Citation, Component
from schemas.native import NativeSnapshot, NativeBinding, NativeBindingSet

root = Path(__file__).resolve().parents[1]
snapshot = NativeSnapshot.model_validate_json((root / '.work/native-snapshot.json').read_bytes())
reopened = NativeSnapshot.model_validate_json((root / '.work/native-reopened-snapshot.json').read_bytes())
matches = [(t.tree_index, s) for t in snapshot.trees for s in t.surfaces if s.id == 'Breaker2P']
assert len(matches) == 1, 'The browser fixture must contain one explicitly selected native breaker'
index, part = matches[0]
citation = Citation(document='browser-native-project-fixture', clause='Explicit test mapping QF1',
                    locator='Actual original native placement/save/reopen task; geometry only, no rated device claim')
data = reference_graph().model_dump()
data['components'] += (Component(id='QF1', kind='breaker', terminals=('1', '2'), citation=citation).model_dump(),)
graph = DesignGraph.model_validate(data)
mapping = NativeBindingSet(graph_sha256=graph_digest(graph), snapshot_sha256=snapshot_digest(snapshot),
    bindings=(NativeBinding(component_id='QF1', tree_index=index, surface_name=part.name,
                            catalog_id=part.id, citation=citation),))
report = resolve_bindings(graph, snapshot, mapping)
assert report == resolve_bindings(graph, reopened, mapping), 'Native save/reopen preserves this source-bound mapping'
surface = report['bindings'][0]['surface']
assert surface['x_mm'] == 25 and surface['y_mm'] == 40 and surface['rotation_deg'] == 90
assert abs(surface['width_mm'] - 35.4) < 0.0001 and abs(surface['height_mm'] - 86.3) < 0.0001
report['native_project_roundtrip_verified'] = True
(root / '.work/native-binding-report.json').write_text(json.dumps(report, indent=2) + '\n')
print('PASS: actual native snapshot maps to QF1 and retains exact mm geometry after native save/reopen')
