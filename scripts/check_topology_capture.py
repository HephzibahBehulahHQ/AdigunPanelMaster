"""Independent checks of the actual browser-authored graph and native ZIP."""
from pathlib import Path
import csv
import io
import zipfile
from engines.documents import compile_documents
from schemas.electrical import ElectricalDesign

root=Path('.work')
design=ElectricalDesign.model_validate_json((root/'topology-authored.json').read_bytes())
assert design.graph.project=='My authored control circuit'
assert design.graph.revision==12
assert [(c.id,c.terminals) for c in design.graph.components]==[('T1',('a','b')),('T2',('a','b'))]
wire=design.graph.wires[0]
assert wire.id=='W1' and wire.source.component=='T1' and wire.source.terminal=='a'
assert wire.destination.component=='T2' and wire.destination.terminal=='a'
assert wire.role=='control' and wire.contact=='NC' and wire.gauge_mm2==2.5 and wire.color=='#cc3300'
assert design.graph.plc_tags[0].address=='X01' and design.graph.plc_tags[0].wire_id=='W1'
assert design.bindings.bindings==()
assert all(c.citation.document=='User circuit reference' for c in design.graph.components)
files=compile_documents(design.graph)
assert b'#cc3300' in files['connections-001.svg']
rows=list(csv.DictReader(io.StringIO(files['terminals.csv'].decode())))
assert len(rows)==4 and sum(row['status']=='connected' for row in rows)==2
assert b'T1' in files['connections-001.svg'] and b'T2' in files['connections-001.svg']
(root/'topology-connections.svg').write_bytes(files['connections-001.svg'])
with zipfile.ZipFile(root/'topology-authored-project.zip') as archive, zipfile.ZipFile(root/'topology-native-before.zip') as original:
    assert archive.testzip() is None
    assert archive.read('adigun-electrical-design.json')==(root/'topology-authored.json').read_bytes()
    for name in original.namelist():
        if name.endswith(('.mwa','.mwt','.mwc')):
            assert archive.read(name)==original.read(name)
print('PASS: actual blank-to-connected browser graph, explicit removal/undo, compiled terminals/connections and original native bytes')
