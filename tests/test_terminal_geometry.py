"""Probe actual source-derived terminal voids/material, not labelled envelopes."""
import hashlib,importlib.util,json,os,shutil,subprocess,sys,tempfile,unittest,zipfile
from pathlib import Path
from unittest.mock import patch
ROOT=Path(__file__).resolve().parents[1]
FOLDER=ROOT/'catalogue/industrial-candidates/green-terminal'
spec=importlib.util.spec_from_file_location('terminal_body',FOLDER/'build_geometry.py');M=importlib.util.module_from_spec(spec);spec.loader.exec_module(M)

class TerminalSourceTests(unittest.TestCase):
 def test_source_dimensions_and_non_executing_tuple_read(self):
  row=M.parameters();self.assertEqual(row,['gt_5p08',5.08,7.9,10,5.0,7,0.0,6.8,1.45,1.95,.5,4.0,5.4,.5,0,0,0]);self.assertEqual(M.parameters('gt_6p35')[-1],21.4)
 def test_changed_source_refused_before_geometry(self):
  with tempfile.TemporaryDirectory() as tmp:
   folder=Path(tmp)/'source';shutil.copytree(FOLDER,folder)
   p=folder/'raw/green_terminals.scad';p.write_bytes(p.read_bytes()+b'\n')
   with patch.object(M,'HERE',folder):
    with self.assertRaisesRegex(ValueError,'source changed'):M.parameters()
 def test_unreviewed_family_and_invalid_ways_refused(self):
  with self.assertRaisesRegex(ValueError,'family'):M.parameters('not-reviewed')
  for ways in [True,0,13,1.5]:
   with self.assertRaisesRegex(ValueError,'ways'):M.build(ways=ways)

@unittest.skipUnless(importlib.util.find_spec('cadquery'),'Pinned source SDK required in source-geometry CI')
class TerminalMechanicalTests(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  import cadquery as cq
  cls.cq=cq;cls.body,cls.review=M.build();cls.solids=cls.body.Solids()
 def inside(self,x,y,z):return any(s.isInside(self.cq.Vector(x,y,z),1e-6) for s in self.solids)
 def test_valid_material_and_pin_bounds(self):
  self.assertTrue(self.body.isValid());self.assertEqual(len(self.solids),10)
  for actual,wanted in zip(self.review['bounds_mm']['size'],[7.9,15.24,13.3]):self.assertAlmostEqual(actual,wanted,places=6)
  self.assertAlmostEqual(self.review['bounds_mm']['min'][2],-3.3,places=6)
 def test_real_wire_entrance_contact_wall_and_hollow(self):
  self.assertFalse(self.inside(3.7,0,3.5),'Front wire entry is actually open')
  self.assertFalse(self.inside(0,0,3.5),'Contact box has an actual hollow')
  self.assertTrue(self.inside(0,1.99,3.5),'Thin metal contact wall is present')
  self.assertTrue(self.inside(0,2.50,3.5),'Insulating divider is material')
 def test_slotted_screw_and_three_separate_pins(self):
  self.assertFalse(self.inside(0,0,9),'Actual screwdriver slot')
  self.assertTrue(self.inside(.9,.9,9),'Screw head material around slot')
  for y in [-5.08,0,5.08]:self.assertTrue(self.inside(0,y,-2))
  self.assertFalse(self.inside(0,2.54,-2),'No invented connecting slab below pins')
 def test_source_families_and_optional_tubes_remain_valid(self):
  for family in ['gt_2p54','gt_3p5','gt_5p08','gt_6p35','gt_5x11','gt_5x17']:
   with self.subTest(family=family):
    body,review=M.build(family,2);self.assertTrue(body.isValid());self.assertEqual(review['solids'],7);self.assertAlmostEqual(review['bounds_mm']['size'][1],2*M.parameters(family)[1],places=6)
    if family=='gt_6p35':self.assertAlmostEqual(review['bounds_mm']['max'][2],21.4,places=6)
 def test_standalone_corresponding_source_rebuilds_every_generated_byte(self):
  generated=FOLDER/'generated';receipt=json.loads((generated/'candidate.json').read_text());archive=generated/receipt['corresponding_source_file']
  self.assertEqual(hashlib.sha256(archive.read_bytes()).hexdigest(),receipt['corresponding_source_sha256'])
  with tempfile.TemporaryDirectory() as tmp:
   root=Path(tmp)/'source';output=Path(tmp)/'output';root.mkdir()
   with zipfile.ZipFile(archive) as source:
    self.assertFalse(any(n.startswith('/') or '..' in n.split('/') for n in source.namelist()));source.extractall(root)
   result=subprocess.run([sys.executable,str(root/'catalogue/industrial-candidates/green-terminal/generate_green_terminal.py'),'--output',str(output)],cwd=root,env=os.environ.copy(),capture_output=True,text=True)
   self.assertEqual(result.returncode,0,result.stderr)
   self.assertEqual({p.name for p in output.iterdir()},{p.name for p in generated.iterdir()})
   for file in output.iterdir():self.assertEqual(file.read_bytes(),(generated/file.name).read_bytes(),file.name)
 def test_step_fresh_reopen_retains_geometry(self):
  with tempfile.TemporaryDirectory() as tmp:
   file=Path(tmp)/'body.step';self.body.exportStep(str(file));again=self.cq.importers.importStep(str(file)).val();self.assertTrue(again.isValid());self.assertEqual(len(again.Solids()),10)
   for actual,wanted in zip([again.BoundingBox().xlen,again.BoundingBox().ylen,again.BoundingBox().zlen],[7.9,15.24,13.3]):self.assertAlmostEqual(actual,wanted,places=6)

if __name__=='__main__':unittest.main()
