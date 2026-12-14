"""Exercise the full local collection's lazy packaging and exact byte recovery."""
import gzip
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('qet_stage',ROOT/'scripts/stage_qet_library.py')
stage=importlib.util.module_from_spec(spec);spec.loader.exec_module(stage)


class QetRuntime(unittest.TestCase):
    def test_all_sources_survive_lazy_groups(self):
        with tempfile.TemporaryDirectory() as output:
            folder=Path(output);summary=stage.stage(folder)
            self.assertEqual(summary['parts'],9028)
            index=json.loads(gzip.decompress((folder/'qet-index.json.gz').read_bytes()))
            chunks=[]
            for meta in index['chunks']:
                packed=(folder/meta['file']).read_bytes()
                self.assertEqual(hashlib.sha256(packed).hexdigest(),meta['sha256'])
                raw=gzip.decompress(packed)
                self.assertEqual(len(raw),meta['uncompressed_bytes'])
                self.assertLessEqual(len(raw),stage.MAX_CHUNK)
                group=json.loads(raw)['parts'];self.assertLessEqual(len(group),64);chunks.append(group)
            for part in index['parts']:
                item=chunks[part['chunk']][part['entry']]
                self.assertEqual(item['path'],part['path'])
                self.assertEqual(hashlib.sha256(item['xml'].encode()).hexdigest(),part['sha256'])
                self.assertEqual(item['xml'].encode(),(stage.BASE/'upstream'/part['path']).read_bytes())
