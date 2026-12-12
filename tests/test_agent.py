import copy
import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from agent_api import Agent
from store import Store, ConflictError, ValidationError

ROOT = Path(__file__).resolve().parents[1]


def request(key='create-1', revision=0, operations=None):
    return dict(requestId=key, expectedRevision=revision, actor='GO', operations=operations or [
        dict(type='project.create', id='dream', title='พื้นที่ของบิ๊ก', lead='GO')])


class AgentTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.store = Store(self.root / 'future.sqlite3')
        self.agent = Agent(self.store)

    def tearDown(self):
        self.store.close()
        self.tmp.cleanup()

    def test_real_cli_writes_the_same_database_and_identifies_actor(self):
        result = subprocess.run([sys.executable, str(ROOT / 'agent.py'), '--data-dir', str(self.root), 'apply'],
                                input=json.dumps(request()), text=True, capture_output=True, cwd=ROOT)
        self.assertEqual(result.returncode, 0, result.stderr + result.stdout)
        receipt = json.loads(result.stdout)
        self.assertEqual(receipt['revision'], 1)
        data = self.store.load()['data']
        self.assertEqual(data['projects'][0]['title'], 'พื้นที่ของบิ๊ก')
        self.assertEqual(data['projects'][0]['hoursSaved'], 0)
        self.assertEqual(data['events'][0]['actor'], 'GO')
        self.assertEqual(data['events'][0]['requestId'], 'create-1')

    def test_replay_has_one_effect_and_reused_id_with_other_input_is_rejected(self):
        command = request()
        original = self.agent.apply(command)
        before = self.store.load()
        replay = self.agent.apply(command)
        self.assertTrue(replay['replayed'])
        self.assertEqual(replay['revision'], original['revision'])
        self.assertEqual(self.store.load(), before)
        changed = copy.deepcopy(command)
        changed['operations'][0]['title'] = 'different'
        with self.assertRaises(ValidationError):
            self.agent.apply(changed)
        self.assertEqual(self.store.load(), before)

    def test_batch_failure_preserves_document_and_does_not_claim_a_receipt(self):
        command = request(operations=[dict(type='project.create', id='dream', title='งานจริง'),
                                      dict(type='task.create', projectId='missing', id='one', title='ผิดโปรเจกต์')])
        before = self.store.load()
        with self.assertRaises(ValidationError):
            self.agent.apply(command)
        self.assertEqual(self.store.load(), before)
        self.assertIsNone(self.agent.receipt(command['requestId']))

    def test_stale_agent_cannot_overwrite_a_user_save(self):
        self.agent.apply(request())
        data = self.store.load()
        data['data']['projects'][0]['milestone'] = 'เจ้าของแก้แล้ว'
        self.store.save(data['data'], data['revision'])
        with self.assertRaises(ConflictError):
            self.agent.apply(request('stale', 1, [dict(type='project.update', projectId='dream', patch={'status':'active'})]))
        self.assertEqual(self.store.load()['data']['projects'][0]['milestone'], 'เจ้าของแก้แล้ว')
        self.assertIsNone(self.agent.receipt('stale'))

    def test_task_update_and_moon_report_use_actual_values(self):
        self.agent.apply(request())
        result = self.agent.apply(request('tasks', 1, [
            dict(type='task.create', projectId='dream', id='one', title='ทำงานจริง', assignedTo='ai'),
            dict(type='task.create', projectId='dream', id='two', title='เจ้าของตรวจ'),
            dict(type='task.update', projectId='dream', taskId='one', patch={'done':True}),
            dict(type='project.note', projectId='dream', text='ตรวจเฉพาะสิ่งที่ทำจริง'),
            dict(type='project.report', projectId='dream')]))
        data = self.store.load()['data']
        self.assertEqual(data['reports'][0]['progress'], 50)
        self.assertEqual(data['reports'][0]['hoursSaved'], 0)
        self.assertEqual(data['reports'][0]['actor'], 'GO')
        self.assertEqual(len(result['effects']), 5)
        self.assertEqual(data['projects'][0]['tasks'][0]['done'], True)

    def test_backup_preserves_receipts_for_safe_reconciliation_on_another_machine(self):
        self.agent.apply(request())
        backup = self.root / 'backup.json'
        self.store.export_file(backup)
        other = Store(self.root / 'other.sqlite3')
        try:
            other.import_file(backup, 0)
            agent = Agent(other)
            self.assertEqual(agent.receipt('create-1')['status'], 'APPLIED')
            self.assertTrue(agent.apply(request())['replayed'])
            self.assertEqual(len(other.load()['data']['projects']), 1)
        finally:
            other.close()

    def test_two_actual_processes_with_one_revision_cannot_both_write(self):
        command=[sys.executable,str(ROOT/'agent.py'),'--data-dir',str(self.root),'apply']
        one=subprocess.Popen(command,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,cwd=ROOT)
        two=subprocess.Popen(command,stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True,cwd=ROOT)
        one.stdin.write(json.dumps(request('race-one')));one.stdin.close();one.stdin=None
        two.stdin.write(json.dumps(request('race-two',operations=[dict(type='project.create',id='other',title='อีกงาน')])));two.stdin.close();two.stdin=None
        first,first_err=one.communicate(timeout=5)
        second,second_err=two.communicate(timeout=5)
        self.assertEqual(sorted([one.returncode,two.returncode]),[0,3],first+second+first_err+second_err)
        values=[json.loads(first),json.loads(second)]
        self.assertEqual(sum(v.get('status')=='APPLIED' for v in values),1)
        self.assertEqual(sum(v.get('code')=='CONFLICT' for v in values),1)
        self.assertEqual(len(self.store.load()['data']['projects']),1)


if __name__ == '__main__':
    unittest.main()
