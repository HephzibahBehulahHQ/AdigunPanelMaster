"""Independent Python resolution of the actual browser-authored assignment."""
import json
from pathlib import Path
from engines.bindings import resolve_persistent_bindings
from schemas.electrical import ElectricalDesign
from schemas.native import NativeSnapshot, NativeInstanceRegistry

design = ElectricalDesign.model_validate_json(Path('.work/assignment-approved.json').read_bytes())
context = json.loads(Path('.work/assignment-captured-context.json').read_bytes())
snapshot = NativeSnapshot.model_validate(context['snapshot'])
registry = NativeInstanceRegistry.model_validate(context['registry'])
report = resolve_persistent_bindings(design.graph, snapshot, registry, design.bindings)
assert len(report['bindings']) == 1
binding = report['bindings'][0]
assert binding['component_id'] == 'QF1'
assert binding['instance_uuid'] == str(registry.instances[0].uuid)
assert binding['surface']['id'] == 'Breaker2P'
assert abs(binding['surface']['width_mm'] - 35.4) < 0.0001
assert binding['mapping_citation']['clause'] == 'ASSIGN-1'
print('Actual browser assignment resolves against Python graph and native UUID context')
