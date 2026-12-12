import tempfile,unittest
from pathlib import Path
from agent_api import Agent
from store import Store,ValidationError
from future_api import FutureAPI
from journal import read_progress
class EditingTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.path=Path(self.tmp.name);self.store=Store(self.path/'future.sqlite3');self.agent=Agent(self.store)
  self.apply('seed',[dict(type='project.create',id='p',title='งานจริง'),dict(type='task.create',projectId='p',id='t',title='งานย่อย'),dict(type='product.create',id='product',name='ผลงาน',projectId='p')])
 def tearDown(self):self.store.close();self.tmp.cleanup()
 def apply(self,key,ops):return self.agent.apply(dict(requestId=key,expectedRevision=self.store.load()['revision'],actor='GO',operations=ops))
 def test_brief_workflow_fields_and_status_are_editable_without_replacing_other_data(self):
  self.apply('edit',[dict(type='brief.set',projectId='p',text='บรีฟที่เจ้าของขอ'),dict(type='workflow.upsert',projectId='p',id='design',title='ออกแบบ',status='active'),dict(type='workflow.upsert',projectId='p',id='ship',title='ส่งมอบ',position=0),dict(type='field.upsert',projectId='p',field={'id':'link','label':'แหล่งงาน','type':'url','value':'https://example.com','options':[]}),dict(type='project.update',projectId='p',patch={'status':'developing'})])
  self.apply('update-step',[dict(type='workflow.upsert',projectId='p',id='design',title='ทำต้นแบบ',note='มีผลจริงแล้ว',position=0)])
  p=self.agent.read('p')['project'];self.assertEqual(p['note'],'บรีฟที่เจ้าของขอ');self.assertEqual(p['workflow'][0]['title'],'ทำต้นแบบ');self.assertEqual(p['workflow'][0]['status'],'active');self.assertEqual(len(p['tasks']),1);self.assertEqual(p['status'],'developing')
  self.apply('delete-items',[dict(type='workflow.delete',projectId='p',stepId='design'),dict(type='field.delete',projectId='p',fieldId='link'),dict(type='task.delete',projectId='p',taskId='t'),dict(type='brief.set',projectId='p',text='')])
  p=self.agent.read('p')['project'];self.assertEqual([s['id'] for s in p['workflow']],['ship']);self.assertEqual(p['tasks'],[]);self.assertEqual(p['fields'],[]);self.assertEqual(p['note'],'')
 def test_deletion_replays_once_preserves_logs_snapshots_and_unlinks_product(self):
  self.apply('report',[dict(type='project.report',projectId='p')])
  req=dict(requestId='delete-p',expectedRevision=self.store.load()['revision'],actor='GO',operations=[dict(type='project.delete',projectId='p')])
  self.assertEqual(self.agent.apply(req)['status'],'APPLIED');self.assertTrue(self.agent.apply(req)['replayed'])
  data=self.store.load()['data'];self.assertEqual(data['projects'],[]);self.assertIsNone(data['products'][0]['projectId']);self.assertEqual(len(data['reports']),1)
  self.assertTrue(any('ลบโปรเจกต์' in e['text'] for e in read_progress(self.store.db,'p')['entries']))
  api=FutureAPI(self.path)
  try:self.assertFalse(api.call('future_read_history',{'project_id':'p'})['data']['exists'])
  finally:api.close()
  self.apply('delete-product',[dict(type='product.delete',productId='product')]);self.assertEqual(self.store.load()['data']['products'],[])
 def test_purpose_is_optional_editable_and_failed_batch_rolls_back_delete(self):
  self.apply('purpose',[dict(type='settings.update',patch={'futurePurpose':'มีเวลาสำหรับครอบครัว'})]);self.assertEqual(self.store.load()['data']['settings']['futurePurpose'],'มีเวลาสำหรับครอบครัว')
  revision=self.store.load()['revision']
  with self.assertRaises(ValidationError):self.apply('bad-delete',[dict(type='project.delete',projectId='p'),dict(type='task.delete',projectId='missing',taskId='no')])
  self.assertEqual(self.store.load()['revision'],revision);self.assertEqual(len(self.store.load()['data']['projects']),1);self.assertIsNone(self.agent.receipt('bad-delete'))
 def test_removed_project_and_task_ids_cannot_mix_new_entities_with_old_history(self):
  self.apply('remove-task',[dict(type='task.delete',projectId='p',taskId='t')])
  with self.assertRaises(ValidationError):self.apply('reuse-task',[dict(type='task.create',projectId='p',id='t',title='งานใหม่คนละงาน')])
  with self.assertRaises(ValidationError):self.apply('reuse-project-in-batch',[dict(type='project.delete',projectId='p'),dict(type='project.create',id='p',title='งานใหม่คนละโปรเจกต์')])
  self.assertEqual(self.agent.read('p')['project']['title'],'งานจริง')
  self.apply('delete-project',[dict(type='project.delete',projectId='p')])
  with self.assertRaises(ValidationError):self.apply('reuse-deleted-project',[dict(type='project.create',id='p',title='โปรเจกต์ใหม่')])
 def test_field_patch_typos_are_rejected_and_settings_can_be_read(self):
  self.apply('field-base',[dict(type='field.upsert',projectId='p',field={'id':'f','label':'ของเดิม','type':'text','value':'ค่าจริง','options':[]})])
  with self.assertRaises(ValidationError):self.apply('typo',[dict(type='field.upsert',projectId='p',field={'id':'f','lable':'สะกดผิด'})])
  self.apply('partial-field',[dict(type='field.upsert',projectId='p',field={'id':'f','label':'แก้ป้าย'})]);self.assertEqual(self.agent.read('p')['project']['fields'][0]['value'],'ค่าจริง')
  api=FutureAPI(self.path)
  try:self.assertEqual(api.call('future_start_here',{})['data']['settings']['name'],'BIG')
  finally:api.close()
