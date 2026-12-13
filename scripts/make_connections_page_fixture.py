"""Explicit parallel-wire pagination fixture derived from actual UI-authored data."""
from pathlib import Path
from schemas.electrical import ElectricalDesign, make_electrical_design
from schemas.graph import DesignGraph

root=Path('.work')
design=ElectricalDesign.model_validate_json((root/'topology-authored.json').read_bytes())
data=design.graph.model_dump(mode='json')
data['project']='Declared pagination fixture'
wire=data['wires'][0]
data['wires'] += [dict(wire,id=f'W_page_{i:02}') for i in range(26)]
(root/'connections-pages.json').write_text(make_electrical_design(DesignGraph.model_validate(data)).model_dump_json(indent=2))
