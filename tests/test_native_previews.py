"""Thumbnails must remain the exact geometry of their placeable native parts."""
import importlib.util
import json
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('native_previews', ROOT/'scripts/build_native_previews.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class NativePreviews(unittest.TestCase):
    def test_exact_native_geometry_and_order(self):
        for name in module.PARTS:
            with self.subTest(part=name):
                result = module.preview(name)
                original = json.loads((ROOT/'vendor/panelmaster/components/dist'/f'{name}.mwc').read_text())
                self.assertEqual(result['widthMm'], original['width'])
                self.assertEqual(result['heightMm'], original['height'])
                self.assertEqual(result['segmentCount'], len(original['skin']['LOD'][0]['lines']))
                self.assertGreater(result['segmentCount'], 100)
                self.assertEqual(result['path'].count('M'), result['segmentCount'])
                x, y, w, h = result['viewBox']
                self.assertTrue(all(x <= p['x'] <= x+w and y <= p['y'] <= y+h for p in original['skin']['points']))

    def test_generated_asset_is_current_and_packaged(self):
        self.assertEqual((ROOT/'frontend/bridge/native-previews.js').read_text(), module.generate())
        self.assertIn("('native-previews.js','native-previews.js')", (ROOT/'scripts/build_web.py').read_text())
        html = (ROOT/'frontend/bridge/index.html').read_text()
        self.assertLess(html.index('src="native-previews.js"'), html.index('src="starter.js"'))
