"""Check actual browser property data independently of the JS editor."""
import json
from pathlib import Path
from schemas.electrical import ElectricalDesign
from engines.documents import compile_documents

before = ElectricalDesign.model_validate_json(Path('.work/property-source.json').read_bytes())
after = ElectricalDesign.model_validate_json(Path('.work/property-approved.json').read_bytes())
part = next(c for c in after.graph.components if c.id == 'QF1')
assert part.rated_current_a == 6.3 and part.terminals == ('test_a', 'test_b', 'PE')
assert part.citation.clause == 'PROP-1'
assert after.graph.wires == before.graph.wires and after.graph.plc_tags == before.graph.plc_tags
assert after.bindings.bindings == before.bindings.bindings
assert after.graph.revision == before.graph.revision + 1
compiled = compile_documents(after.graph)
manifest = json.loads(compiled['manifest.json'])
assert manifest['graph_sha256'] == after.bindings.graph_sha256
print('Browser component properties preserve real endpoints, assignments and compiler source')
