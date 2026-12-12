import json,tempfile,unittest
from pathlib import Path
from store import Store,ValidationError
from agent_api import Agent
class JournalTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name);self.store=Store(self.root/'future.sqlite3');self.agent=Agent(self.store)
  self.apply('seed',[dict(type='project.create',id='p',title='งานจริง'),dict(type='task.create',projectId='p',id='t',title='งานย่อย')])
 def tearDown(self):self.store.close();self.tmp.cleanup()
 def apply(self,key,ops,actor='GO'):
  return self.agent.apply(dict(requestId=key,expectedRevision=self.store.load()['revision'],actor=actor,operations=ops))
 def test_owner_and_go_notes_keep_task_identity_after_replay_and_many_updates(self):
  from journal import read_progress
  initial=read_progress(self.store.db,'p')['total']
  request=dict(requestId='note',expectedRevision=1,actor='คุณ',operations=[dict(type='progress.add',projectId='p',taskId='t',text='ลงมือทดสอบแล้ว')])
  first=self.agent.apply(request);self.assertTrue(self.agent.apply(request)['replayed'])
  for n in range(205):self.apply('n'+str(n),[dict(type='progress.add',projectId='p',text='บันทึก'+str(n))])
  from journal import read_progress
  result=read_progress(self.store.db,'p',limit=50,offset=200)
  note=next(e for e in result['entries'] if e['requestId']=='note')
  self.assertEqual(note['actor'],'คุณ');self.assertEqual(note['taskId'],'t');self.assertEqual(result['total'],initial+206)
  self.assertEqual(sum(e['requestId']=='note' for e in result['entries']),1)
 def test_failed_batch_and_stale_save_do_not_leave_progress(self):
  from journal import read_progress
  before=read_progress(self.store.db,'p')['total']
  with self.assertRaises(ValidationError):self.apply('fail',[dict(type='progress.add',projectId='p',text='ต้องย้อนกลับ'),dict(type='task.update',projectId='p',taskId='missing',patch={'done':True})])
  self.assertEqual(read_progress(self.store.db,'p')['total'],before);self.assertIsNone(self.agent.receipt('fail'))
 def test_backup_merge_keeps_newer_history_and_status_change_does_not_complete_tasks(self):
  from journal import read_progress
  self.apply('status',[dict(type='project.update',projectId='p',patch={'status':'developing'})])
  self.assertFalse(self.agent.read('p')['project']['tasks'][0]['done'])
  backup=self.root/'backup.json';self.store.export_file(backup)
  self.apply('later',[dict(type='progress.add',projectId='p',text='ใหม่กว่าไฟล์สำรอง')])
  self.store.import_file(backup,self.store.load()['revision'])
  entries=read_progress(self.store.db,'p')['entries'];self.assertTrue(any(e['requestId']=='later' for e in entries))
  restored=Store(self.root/'restored.sqlite3')
  try:
   restored.import_file(backup,0)
   self.assertTrue(any(e['requestId']=='status' for e in read_progress(restored.db,'p')['entries']))
  finally:restored.close()

 def test_tools_share_journal_and_filter_actual_work_phase(self):
  from future_api import FutureAPI
  api=FutureAPI(self.root)
  try:
   self.apply('move',[dict(type='project.update',projectId='p',patch={'status':'tracking'})])
   self.assertEqual(api.call('future_list_projects',{'area':'sun'})['data']['total'],0)
   self.assertEqual(api.call('future_list_projects',{'area':'moon'})['data']['projects'][0]['id'],'p')
   req=dict(request_id='tool-note',expected_revision=self.store.load()['revision'],operations=[dict(type='progress.add',projectId='p',taskId='t',text='ผลทดสอบจริง')])
   self.assertTrue(api.call('future_apply_changes',req)['ok'])
   read=api.call('future_get_project',dict(project_id='p'))['data']['updates']
   self.assertEqual(read['entries'][0]['text'],'ผลทดสอบจริง');self.assertEqual(read['entries'][0]['actor'],'GO')
  finally:api.close()
 def test_restoring_backup_does_not_invent_new_owner_authored_history(self):
  from journal import read_progress
  backup=self.root/'restore.json';self.store.export_file(backup)
  expected=read_progress(self.store.db,'p')['entries']
  restored=Store(self.root/'copy.sqlite3')
  try:
   restored.import_file(backup,0)
   self.assertEqual(read_progress(restored.db,'p')['entries'],expected)
  finally:restored.close()
 def test_each_changed_task_and_icon_has_its_own_history(self):
  from journal import read_progress
  self.apply('second',[dict(type='task.create',projectId='p',id='t2',title='อีกงาน')])
  self.apply('both',[dict(type='task.update',projectId='p',taskId=t,patch={'done':True}) for t in ['t','t2']])
  for task in ['t','t2']:
   self.assertTrue(any(e['requestId']=='both' for e in read_progress(self.store.db,'p',task_id=task)['entries']))
  before=read_progress(self.store.db,'p')['total'];self.apply('icon',[dict(type='project.update',projectId='p',patch={'icon':'moon'})])
  self.assertEqual(read_progress(self.store.db,'p')['total'],before+1)
 def test_project_and_journal_read_share_one_database_snapshot(self):
  from future_api import FutureAPI
  self.store.db.execute('PRAGMA journal_mode=WAL')
  api=FutureAPI(self.root);original=api.agent.read
  def interleaved(project_id):
   value=original(project_id)
   self.apply('concurrent',[dict(type='project.update',projectId='p',patch={'status':'completed'})])
   return value
  api.agent.read=interleaved
  try:
   result=api.call('future_get_project',{'project_id':'p'})['data']
   self.assertEqual(result['revision'],1)
   self.assertTrue(all(e['revision']<=result['revision'] for e in result['updates']['entries']))
  finally:api.close()
 def test_digital_and_software_tracking_fields_preserve_data_and_are_shared_with_tools(self):
  from future_api import FutureAPI
  api=FutureAPI(self.root)
  try:
   req=dict(request_id='software',expected_revision=self.store.load()['revision'],operations=[dict(type='project.update',projectId='p',patch=dict(category='software',tracking=dict(version='1.4',environment='คอมของบิ๊ก',issues='แก้การติดตามงาน')))])
   self.assertTrue(api.call('future_apply_changes',req)['ok'])
   self.assertEqual(api.call('future_list_projects',{'category':'software'})['data']['total'],1)
   self.assertEqual(api.call('future_list_projects',{'category':'digital_product'})['data']['total'],0)
   self.assertEqual(api.call('future_get_project',{'project_id':'p'})['data']['project']['tracking']['version'],'1.4')
   self.apply('digital',[dict(type='project.update',projectId='p',patch={'category':'digital_product'})])
   self.assertEqual(self.agent.read('p')['project']['tracking']['version'],'1.4')
  finally:api.close()
 def test_partial_tracking_patch_preserves_other_fields_and_explicit_empty_clears_one(self):
  self.apply('tracking-base',[dict(type='project.update',projectId='p',patch={'category':'software','tracking':{'version':'1.0','environment':'ทดสอบ','issues':'บั๊กจริง','channel':'ร้านเดิม'}})])
  self.apply('version',[dict(type='project.update',projectId='p',patch={'tracking':{'version':'1.1'}})])
  tracking=self.agent.read('p')['project']['tracking'];self.assertEqual(tracking,dict(version='1.1',environment='ทดสอบ',issues='บั๊กจริง',channel='ร้านเดิม'))
  self.apply('clear-issue',[dict(type='project.update',projectId='p',patch={'tracking':{'issues':''}})])
  self.assertEqual(self.agent.read('p')['project']['tracking']['issues'],'')
