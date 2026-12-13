import unittest
from schemas.native import NativeLayout


class NativeLayoutContractTests(unittest.TestCase):
    def test_explicit_parent_identity_cycles_missing_and_wrong_selection(self):
        first='12345678-1234-4234-8234-123456789abc'
        second='12345678-1234-4234-8234-123456789abd'
        data={'kind':'adigun-native-layout','version':1,'units':'mm','active_tree':0,
              'selected_uuid':second,'instances':[
                  {'uuid':first,'name':'Rail','tree_index':0,'catalog_id':'DinRiel','type':1,'parent_uuid':None,'anchors':[]},
                  {'uuid':second,'name':'Relay','tree_index':0,'catalog_id':'Relay','type':0,'parent_uuid':first,'anchors':[]}]}
        model=NativeLayout.model_validate(data)
        self.assertEqual(NativeLayout.model_validate_json(model.model_dump_json()),model)
        for change in ('cycle','missing','other_tree','duplicate','wrong_selection'):
            value=model.model_dump(mode='json')
            if change=='cycle':value['instances'][0]['parent_uuid']=second
            elif change=='missing':value['instances'][1]['parent_uuid']='12345678-1234-4234-8234-123456789abe'
            elif change=='other_tree':value['instances'][1]['tree_index']=1
            elif change=='duplicate':value['instances'].append(value['instances'][0].copy())
            else:value['selected_uuid']='12345678-1234-4234-8234-123456789abe'
            with self.assertRaises(ValueError):NativeLayout.model_validate(value)
