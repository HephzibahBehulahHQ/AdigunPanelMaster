"""Pinned source admission; no physical scale, pinout or simulation claim."""
import hashlib
import json
from pathlib import Path
import unittest
import xml.etree.ElementTree as ET

from engines.qet_symbols import compile_local_bank, digest

ROOT = Path(__file__).resolve().parents[1]


class BreakerSourceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.bank = compile_local_bank(ROOT/'catalogue/qet-symbols')

    def test_original_definitions_retain_the_frozen_fingerprints(self):
        svg = ET.fromstring((ROOT/'tests/fixtures/qet-renderer-v1-all-rotations.svg').read_bytes())
        metadata = next(n for n in svg if n.attrib.get('id') == 'adigun-schematic-document')
        expected = json.loads(metadata.text)['source_definitions_sha256']
        actual = {d['id']: digest(d) for d in self.bank['definitions']}
        self.assertEqual(len(expected), 8)
        for key, value in expected.items():
            self.assertEqual(actual[key], value)
        originals = [d for d in self.bank['definitions'] if d['id'] in expected]
        self.assertFalse(any(p['type'] == 'dynamic_text' and p.get('info_name') == 'label' and p['text']
                             for d in originals for p in d['primitives']))

    def test_exact_pinned_breaker_bytes_and_declared_ports(self):
        raw = (ROOT/'catalogue/qet-symbols/raw/qet-circuit-breaker-1p.elmt').read_bytes()
        self.assertEqual(hashlib.sha1(b'blob '+str(len(raw)).encode()+b'\0'+raw).hexdigest(),
                         '90b2b2160a3a1a0e244af24f213b443dcbfa897a')
        self.assertEqual(hashlib.sha256(raw).hexdigest(),
                         '8f928623ee1e033324cde836b0ea3461ddf90f2fa603159b65e79c5acb0fa7c2')
        source = next(d for d in self.bank['definitions'] if d['id'] ==
                      'QET_fd1df95aac18391bec89969294a0ec7d509e65d31b72559770e3ef065ef920a5')
        self.assertEqual([(p['name'], p['x'], p['y']) for p in source['terminals']],
                         [('IN.1', 0, -30), ('OUT.2', 0, 20)])
        self.assertEqual(source['identity_material']['source']['commit'],
                         'c74a97a96baf055309b4976e2c2ce9506f621cb5')
        self.assertIsNone(source['physical_mm_scale'])
        self.assertFalse(source['capabilities']['device_simulation'])
        self.assertFalse(source['capabilities']['manufacturer_verified'])
        self.assertFalse(source['licence']['ml_training_permitted'])
        self.assertFalse(any('16A' in p.get('text', '') for p in source['primitives']))


if __name__ == '__main__':
    unittest.main()
