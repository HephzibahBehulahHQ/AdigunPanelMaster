# SPDX-License-Identifier: GPL-3.0-or-later
"""Pinned mechanical geometry only, not manufacturer fit/pinout/electrical tests."""
import importlib.util,json,math,shutil,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
SPEC=importlib.util.spec_from_file_location('psu_geometry',ROOT/'catalogue/industrial-candidates/lrs15024/build_geometry.py');G=importlib.util.module_from_spec(SPEC);SPEC.loader.exec_module(G)
class PsuSourceTests(unittest.TestCase):
 def test_no_arbitrary_source_expression_execution(self):
  self.assertEqual(G.literal('[-159/2+24+78,97/2-32]'),[22.5,16.5])
  for code in ["__import__('os')",'a.b','[x for x in []]','2**10']:
   with self.assertRaises((ValueError,SyntaxError)):G.literal(code)
 def test_actual_record_fasteners_and_terminal_tuple(self):
  s,p,screw,w,eps=G.checked();self.assertEqual(s[2:5],[159,97,30]);self.assertEqual(s[10],[7,11,[9.525,1.5,15,17.8,7,15]]);self.assertEqual(p,1.25);self.assertEqual(screw[4:6],[5.4,2.0]);self.assertEqual(w[6:8],[5.6,1]);self.assertEqual(eps,1/128)
 def test_changed_source_and_conflicting_dimensions_refused(self):
  with tempfile.TemporaryDirectory() as tmp:
   target=Path(tmp)/'source';shutil.copytree(G.HERE,target);file=target/'raw/terminal.scad';file.write_bytes(file.read_bytes()+b'\n')
   with patch.object(G,'HERE',target),self.assertRaisesRegex(ValueError,'Source hash changed'):G.checked()
  with tempfile.TemporaryDirectory() as tmp:
   target=Path(tmp)/'source';shutil.copytree(G.HERE,target);p=json.loads((target/'parameters.json').read_text());p['bounds'][0]=160;(target/'parameters.json').write_text(json.dumps(p))
   with patch.object(G,'HERE',target),self.assertRaisesRegex(ValueError,'Source/parameter mismatch'):G.checked()
@unittest.skipUnless(importlib.util.find_spec('cadquery'), 'CadQuery geometry is required by the source-geometry job')
class PsuMechanicalTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  import cadquery as cq
  cls.cq=cq;cls.body,cls.review=G.build();cls.solids=cls.body.Solids()
 def material(self,x,y,z):return any(s.isInside(self.cq.Vector(x,y,z),1e-5) for s in self.solids)
 def test_all_solids_valid_and_source_fastener_bounds_retained(self):
  self.assertTrue(self.review['valid']);self.assertEqual(len(self.solids),27)
  for s in self.solids:self.assertTrue(s.isValid());self.assertGreater(s.Volume(),0)
  for actual,expected in zip(self.review['bounds_mm']['min'],[-79.5,-48.5,-3]):self.assertAlmostEqual(actual,expected,places=6)
  for actual,expected in zip(self.review['bounds_mm']['max'],[79.5,48.5,30]):self.assertAlmostEqual(actual,expected,places=6)
  self.assertTrue(self.material(-75,44.25,-2));self.assertFalse(self.material(-73,44.25,-2))
 def test_real_grill_holes_and_material_webs_not_solid_box(self):
  top=self.review['faces'][1];back=self.review['faces'][5];self.assertEqual(len(top['grill_centres_local_mm']),387);self.assertEqual(len(back['grill_centres_local_mm']),108)
  for x,y in top['grill_centres_local_mm'][::43]:self.assertFalse(self.material(x+3.25,y,29.75))
  first,second=top['grill_centres_local_mm'][:2];self.assertTrue(self.material((first[0]+second[0])/2+3.25,first[1],29.75))
 def test_source_terminal_dividers_wells_and_pitch(self):
  centres=self.review['terminal_screw_centres_source_mm'];self.assertEqual(len(centres),7)
  for a,b in zip(centres,centres[1:]):self.assertAlmostEqual(b[1]-a[1],9.525,places=7)
  for i in range(8):self.assertTrue(self.material(-75,-30.675+i*9.525+.75,15))
  for i in range(7):self.assertFalse(self.material(-75,-30.675+i*9.525+1.5+8.025/2,15))
 def test_board_corner_notch_is_geometry(self):
  self.assertFalse(self.material(-78,-45,2.5));self.assertTrue(self.material(-70,-45,2.5))
 def test_step_reopen_retains_solids_and_bounds(self):
  with tempfile.TemporaryDirectory() as tmp:
   file=Path(tmp)/'part.step';self.body.exportStep(str(file));read=self.cq.importers.importStep(str(file)).val();self.assertTrue(read.isValid());self.assertEqual(len(read.Solids()),27);b=read.BoundingBox()
   for actual,expected in zip([b.xlen,b.ylen,b.zlen],[159,97,33]):self.assertAlmostEqual(actual,expected,places=5)
if __name__=='__main__':unittest.main()
