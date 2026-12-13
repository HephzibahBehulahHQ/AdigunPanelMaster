"""Explicit unbound educational design; no native part/device equivalence claim."""
from pathlib import Path
from engines.drainage import reference_graph
from schemas.electrical import make_electrical_design

Path('.work/contact-design.json').write_text(make_electrical_design(reference_graph('NO')).model_dump_json(indent=2))
