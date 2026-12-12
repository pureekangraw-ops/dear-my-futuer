import json,tempfile,unittest
from pathlib import Path
from agent_api import Agent
from store import Store
from future_api import FutureAPI

class BoardAPITests(unittest.TestCase):
 def setUp(self):
  self.folder=tempfile.TemporaryDirectory();db=Store(Path(self.folder.name)/'future.sqlite3');ops=[]
  for status in ['planning','active','review','paused','completed','tracking','developing']:
   ops.append(dict(type='project.create',id='p-'+status,title=status,status=status))
   if status!='paused':ops.append(dict(type='task.create',projectId='p-'+status,id='t-'+status,title='next '+status))
  ops.append(dict(type='project.update',projectId='p-active',patch=dict(category='software',milestone='Milestone first',tracking={'environment':'https://example.com/test'},fields=[dict(id='duplicate',label='duplicate',type='url',value='https://example.com/test')])) )
  Agent(db).apply(dict(requestId='fixture',expectedRevision=0,actor='GO',operations=ops));saved=db.load()
  for p in saved['data']['projects']:p['updatedAt']='2020-01-01T00:00:00Z'
  db.save(saved['data'],saved['revision']);db.close();self.api=FutureAPI(self.folder.name);self.before=self.api.store.load()
 def tearDown(self):
  self.assertEqual(self.api.store.load(),self.before);self.api.close();self.folder.cleanup()
 def call(self,**args):
  reply=self.api.call('future_list_projects',args);self.assertTrue(reply['ok'],reply);return reply['data']
 def ids(self,**args):return [p['id'] for p in self.call(**args)['projects']]
 def test_board_counts_use_entire_filtered_set_before_pagination(self):
  result=self.call(limit=1)
  self.assertEqual(result['total'],7);self.assertEqual(result['next_offset'],1)
  self.assertEqual(result['board']['columns'],dict(active=2,testing=0,waiting=2,other=3))
  self.assertEqual(set(self.ids(board_column='other')),{'p-planning','p-paused','p-completed'})
  self.assertEqual(self.ids(board_column='testing'),[])
 def test_quick_filters_compose_and_do_not_invent_next_actions(self):
  self.assertEqual(self.ids(quick_filter='links'),['p-active'])
  self.assertEqual(set(self.ids(quick_filter='stale')),{'p-tracking','p-review'})
  self.assertEqual(self.ids(quick_filter='no-next'),['p-paused'])
  self.assertEqual(self.ids(area='moon',board_column='active',query='develop'),['p-developing'])
  self.assertEqual(self.ids(category='software'),['p-active'])
 def test_legacy_default_and_exact_raw_status_are_both_available(self):
  self.assertEqual(set(self.ids(status='tracking')),{'p-review','p-tracking'})
  self.assertEqual(self.ids(status='tracking',status_match='exact'),['p-tracking'])
  self.assertEqual(self.ids(status='review',status_match='exact'),['p-review'])
 def test_next_work_links_and_age_are_bounded_and_independent_of_task_paging(self):
  row=self.call(quick_filter='links')['projects'][0]
  self.assertEqual(row['next_work'],dict(source='milestone',text='Milestone first',truncated=False,task_id=None))
  self.assertEqual(row['board_column'],'active');self.assertEqual(row['link_count'],1)
  detail=self.api.call('future_get_project',dict(project_id='p-active',task_offset=1))['data']
  self.assertEqual(detail['project']['tasks'],[]);self.assertEqual(detail['board']['links'],[dict(label='ลิงก์ทดสอบ / ใช้งาน',url='https://example.com/test')])
  pending=self.api.call('future_get_project',dict(project_id='p-tracking',task_offset=1))['data']
  self.assertEqual(pending['board']['next_work']['task_id'],'t-tracking');self.assertGreater(row['days_since_update'],7)
 def test_untrusted_link_inputs_and_future_dates_are_not_trusted(self):
  from project_board import links,update_age
  self.assertEqual(links(dict(tracking={'environment':'javascript:alert(1)'},fields=[dict(type='url',value='https://user:password@example.com/'),dict(type='url',label='safe',value='https://example.com/')])),[dict(label='safe',url='https://example.com/')])
  self.assertIsNone(update_age(dict(updatedAt='invalid')));self.assertIsNone(update_age(dict(updatedAt='2999-01-01T00:00:00Z')))
 def test_links_preserve_unicode_domain_identity_and_explicit_port_zero(self):
  from project_board import links
  actual=links(dict(tracking={'environment':'https://faß.de/test'},fields=[dict(type='url',label='zero',value='https://example.com:0/test')]))
  self.assertEqual(actual,[dict(label='ลิงก์ทดสอบ / ใช้งาน',url='https://faß.de/test'),dict(label='zero',url='https://example.com:0/test')])
 def test_unicode_numeric_titles_do_not_break_explicit_sorting(self):
  ops=[dict(type='project.update',projectId='p-active',patch={'title':'①'}),dict(type='project.update',projectId='p-review',patch={'title':'²'})]
  saved=self.api.store.load();self.api.agent.apply(dict(requestId='unicode-titles',expectedRevision=saved['revision'],actor='GO',operations=ops));self.before=self.api.store.load()
  for sort in ('name','status','updated'):
   listed=self.call(sort=sort);self.assertEqual(listed['total'],7);self.assertEqual({p['title'] for p in listed['projects']} & {'①','²'},{'①','²'})
 def test_order_and_invalid_board_arguments(self):
  self.assertEqual(self.ids(sort='name'),['p-active','p-completed','p-developing','p-paused','p-planning','p-review','p-tracking'])
  self.assertFalse(self.api.call('future_list_projects',dict(board_column='approved'))['ok'])
  self.assertFalse(self.api.call('future_list_projects',dict(quick_filter='execute'))['ok'])
  self.assertFalse(self.api.call('future_list_projects',dict(sort='random'))['ok'])

if __name__=='__main__':unittest.main()
