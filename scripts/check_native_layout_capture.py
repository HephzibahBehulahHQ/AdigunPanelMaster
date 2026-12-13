"""Independent physical geometry/UUID/hierarchy checks on actual WASM output."""
import json
from pathlib import Path
from schemas.native import NativeLayout, NativeSnapshot, NativeInstanceRegistry

data=json.loads(Path('.work/layout-captured.json').read_bytes())
layout=NativeLayout.model_validate(data['layout'])
snapshot=NativeSnapshot.model_validate(data['geometry'])
registry=NativeInstanceRegistry.model_validate(data['ids'])
assert len(layout.instances)==len(registry.instances)==5
rail=next(i for i in layout.instances if i.catalog_id=='DinRiel')
duct=next(i for i in layout.instances if i.catalog_id=='WireDuct_25mm')
surfaces={(t.tree_index,s.name):s for t in snapshot.trees for s in t.surfaces}
r=surfaces[(rail.tree_index,rail.name)];d=surfaces[(duct.tree_index,duct.name)]
assert (r.width_mm,r.height_mm,r.y_mm)==(360,35,-40)
assert (d.width_mm,d.height_mm,d.rotation_deg,d.x_mm)==(440,25,90,150)
children=[i for i in layout.instances if i.parent_uuid==rail.uuid]
assert len(children)==3
assert all(surfaces[(i.tree_index,i.name)].y_mm==-40 for i in children)
assert all(len(i.anchors)==3 for i in (rail,duct))
assert {i.uuid for i in layout.instances}=={i.uuid for i in registry.instances}
print('Actual native rails, ducts, physical mm, UUID children and anchors verified')
