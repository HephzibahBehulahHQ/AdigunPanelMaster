"""Check graph UUID bindings against actual native move/rename/delete/reopen captures."""
import json
import subprocess
import sys
import tempfile
from pathlib import Path
from engines.bindings import graph_digest, resolve_persistent_bindings
from engines.drainage import reference_graph
from schemas.graph import DesignGraph, Citation, Component
from schemas.native import NativeSnapshot, NativeInstanceRegistry, PersistentBindingSet, PersistentNativeBinding

root = Path(__file__).resolve().parents[1]
states = json.loads((root / '.work/native-identity-lifecycle.json').read_bytes())
registry = NativeInstanceRegistry.model_validate(states['before']['registry'])
assert len(registry.instances) == 1
first = registry.instances[0]
citation = Citation(document='browser-native-project-fixture', clause='Explicit UUID mapping QF1',
                    locator='Actual native identity lifecycle captures; geometry only, no vendor pin/rating claim')
data = reference_graph().model_dump()
data['components'] += (Component(id='QF1', kind='breaker', terminals=('1', '2'), citation=citation).model_dump(),)
graph = DesignGraph.model_validate(data)
mapping = PersistentBindingSet(graph_sha256=graph_digest(graph), bindings=(PersistentNativeBinding(
    component_id='QF1', instance_uuid=first.uuid, catalog_id=first.catalog_id, citation=citation),))
reports = {}
for name in ('before', 'moved', 'renamed', 'reopened'):
    state = states[name]
    report = resolve_persistent_bindings(graph, NativeSnapshot.model_validate(state['snapshot']),
        NativeInstanceRegistry.model_validate(state['registry']), PersistentBindingSet.model_validate_json(mapping.model_dump_json()))
    assert report['bindings'][0]['instance_uuid'] == str(first.uuid)
    reports[name] = report['bindings'][0]
assert reports['before']['surface']['x_mm'] == 0
assert reports['moved']['surface']['x_mm'] == 25 and reports['moved']['surface']['y_mm'] == 40
assert reports['moved']['surface']['rotation_deg'] == 90
assert reports['renamed']['surface']['name'] == 'identity-check'
assert reports['reopened'] == reports['moved']
with tempfile.TemporaryDirectory(dir=root / '.work', prefix='binding-cli-') as directory:
    directory = Path(directory)
    (directory / 'graph.json').write_bytes(graph.canonical_bytes())
    (directory / 'snapshot.json').write_text(json.dumps(states['renamed']['snapshot']))
    (directory / 'registry.json').write_text(json.dumps(states['renamed']['registry']))
    (directory / 'bindings.json').write_text(mapping.model_dump_json())
    command = [sys.executable, '-m', 'backend', '--format', 'binding-report', '--graph', str(directory / 'graph.json'),
               '--native-snapshot', str(directory / 'snapshot.json'), '--binding-file', str(directory / 'bindings.json')]
    result = subprocess.run(command + ['--instance-registry', str(directory / 'registry.json')], cwd=root, capture_output=True, text=True, check=True)
    assert json.loads(result.stdout)['bindings'][0] == reports['renamed']
    assert subprocess.run(command, cwd=root, capture_output=True).returncode == 2

second_registry = NativeInstanceRegistry.model_validate(states['second']['registry'])
second = next(i for i in second_registry.instances if i.uuid != first.uuid)
data['components'] += (Component(id='QF2', kind='breaker', terminals=('1', '2'), citation=citation).model_dump(),)
second_graph = DesignGraph.model_validate(data)
second_mapping = PersistentBindingSet(graph_sha256=graph_digest(second_graph), bindings=(PersistentNativeBinding(
    component_id='QF2', instance_uuid=second.uuid, catalog_id=second.catalog_id, citation=citation),))
resolve_persistent_bindings(second_graph, NativeSnapshot.model_validate(states['second']['snapshot']), second_registry, second_mapping)
try:
    resolve_persistent_bindings(second_graph, NativeSnapshot.model_validate(states['deleted']['snapshot']),
        NativeInstanceRegistry.model_validate(states['deleted']['registry']), second_mapping)
except ValueError as error:
    assert 'Bound native UUID is missing' in str(error)
else:
    raise AssertionError('Deleted UUID silently matched another native catalog copy')
output = {'format': 'adigun-persistent-binding-evidence-v1', 'passed': True, 'states': reports,
          'deleted_reference_rejected': True, 'cli_verified': True,
          'scope': 'Actual native lifecycle with explicit synthetic electrical tags; no complete-product acceptance'}
(root / '.work/persistent-binding-report.json').write_text(json.dumps(output, indent=2) + '\n')
print('PASS: actual UUID graph binding follows move/rename/reopen and rejects a deleted identical catalog copy')
