"""Refresh a factual catalogue cross-check, outside the build. No vendor images or prose."""
import concurrent.futures
import datetime
import json
import re
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / '.work/wago92'
ROWS = json.loads((ROOT / 'catalogue/sources/wago-mapped-terminals.json').read_text())


def check(code):
    slug = code.replace('/', '_')
    path = CACHE / (slug + '.json')
    if path.exists():
        return json.loads(path.read_text())
    url = 'https://www.wago.com/global/p/' + slug
    time.sleep(.45)
    response = subprocess.run(['curl', '-fsSL', '--max-time', '15', url], capture_output=True)
    if response.returncode:
        return None
    page = response.stdout.decode()
    for block in re.findall(r'<script[^>]+application/ld\+json[^>]*>(.*?)</script>', page, re.S):
        doc = json.loads(block)
        for obj in doc.get('@graph', [doc]):
            if obj.get('@type') != 'Product' or obj.get('sku') != code:
                continue
            data = {'checked': str(datetime.date.today()), 'gtin': obj.get('gtin13')}
            text = ' '.join(obj.get('description', '').split())
            match = re.search(r'\(([\d.]+) x ([\d.]+) x ([\d.]+)\) mm \(width x height x depth\)', text)
            if match:
                data['mm'] = list(map(float, match.groups()))
            path.write_text(json.dumps(data))
            return data
    return None


if __name__ == '__main__':
    CACHE.mkdir(parents=True, exist_ok=True)
    codes = [row['orderCode'] for row in ROWS]
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        results = dict(zip(codes, pool.map(check, codes)))
    matched = {code: result for code, result in results.items() if result}
    print(len(matched), 'exact WAGO SKU matches out of', len(codes))
    if len(matched) < 762:
        raise SystemExit('Incomplete source check. Retaining existing snapshot.')
    if matched:
        (ROOT / 'frontend/bridge/wago-evidence.json').write_text(json.dumps(matched, indent=1) + '\n')
