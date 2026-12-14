"""Independent backend verification of actual browser-exported source drawings."""
from pathlib import Path
import json
import sys
from engines.qet_schematic import import_svg, connection_report

bank = json.loads(Path(sys.argv[1]).read_text())
root = Path(sys.argv[2])
rows = []
for name in ('schematic', 'all-source-rotations'):
    document = import_svg((root / (name + '.svg')).read_text(), bank)
    assert document == json.loads((root / (name + '.json')).read_text())
    report = connection_report(document, bank)
    if name == 'schematic':
        assert len(report['wires']) == 1
        assert report['connected_terminal_count'] == 2
    else:
        assert len(document['instances']) == 32
        assert {i['definition_id'] for i in document['instances']} == {d['id'] for d in bank['definitions']}
        for definition in bank['definitions']:
            assert {i['rotation_deg'] for i in document['instances'] if i['definition_id'] == definition['id']} == {0, 90, 180, 270}
    rows.append({'name': name, 'instances': report['instance_count'], 'wires': report['wires']})
(root / 'python-roundtrip-report.json').write_text(json.dumps({'passed': True, 'artifacts': rows}, ensure_ascii=False, indent=2))
print('PASS independent Python import of actual browser SVG: source hashes, credits, all primitives/rotations and explicit terminal graph')
