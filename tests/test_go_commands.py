import tempfile
import unittest
from pathlib import Path

from go_commands import CommandStore, CommandError
from store import Store, ValidationError
from agent_api import Agent

THREAD='01a20c4b-5e6a-7bb3-a2b2-a9be6946aeb2'


class CommandTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.directory=Path(self.tmp.name)
        db=Store(self.directory/'future.sqlite3')
        Agent(db).apply(dict(requestId='seed',expectedRevision=0,actor='GO',operations=[dict(type='project.create',id='p',title='งานจริง')]))
        db.close()
        self.jobs=CommandStore(self.directory)

    def tearDown(self):
        self.jobs.close()
        self.tmp.cleanup()

    def create(self):
        return self.jobs.create('cmd-one','p','เพิ่มงานตรวจต้นแบบ',THREAD)

    def test_same_request_is_one_queued_command_and_changed_input_is_rejected(self):
        first=self.create()
        self.assertEqual(first['state'],'queued')
        self.assertEqual(self.create()['id'],first['id'])
        self.assertEqual(len(self.jobs.list()),1)
        with self.assertRaises(ValidationError):
            self.jobs.create('cmd-one','p','อีกคำสั่ง',THREAD)

    def test_unknown_delivery_cannot_be_dispatched_again(self):
        self.create()
        self.jobs.claim('cmd-one')
        self.jobs.delivery('cmd-one','unknown',error='response was lost')
        with self.assertRaises(CommandError):
            self.jobs.claim('cmd-one')
        self.assertEqual(self.jobs.get('cmd-one')['state'],'unknown')

    def test_second_dispatch_does_not_change_the_first_dispatch_state(self):
        from codex_link import dispatch
        self.create();self.jobs.claim('cmd-one')
        result=dispatch(self.directory,'cmd-one')
        self.assertEqual(result['state'],'dispatching')

    def test_same_pending_text_does_not_create_another_request_after_uncertain_send(self):
        self.create();self.jobs.claim('cmd-one');self.jobs.delivery('cmd-one','unknown')
        second=self.jobs.create('second-id','p','เพิ่มงานตรวจต้นแบบ',THREAD)
        self.assertEqual(second['id'],'cmd-one')
        self.assertEqual(len(self.jobs.list()),1)

    def test_actual_go_ack_and_reply_are_distinct_from_sent(self):
        self.create();self.jobs.claim('cmd-one')
        self.jobs.delivery('cmd-one','sent',receipt={'accepted':True})
        row=self.jobs.get('cmd-one')
        self.assertEqual(row['state'],'sent')
        self.assertEqual(row['response'],'')
        self.jobs.start('cmd-one')
        self.jobs.finish('cmd-one','completed','เพิ่มงานตรวจต้นแบบแล้ว')
        self.assertEqual(self.jobs.get('cmd-one')['response'],'เพิ่มงานตรวจต้นแบบแล้ว')
        self.assertEqual(self.jobs.get('cmd-one')['state'],'completed')
        with self.assertRaises(CommandError):
            self.jobs.finish('cmd-one','completed','คำตอบอื่นที่พยายามเขียนทับ')

    def test_late_transport_response_never_downgrades_go_result(self):
        self.create();self.jobs.claim('cmd-one')
        self.jobs.start('cmd-one')
        self.jobs.finish('cmd-one','completed','โกตอบจริงแล้ว')
        self.jobs.delivery('cmd-one','sent',receipt={'accepted':True})
        self.assertEqual(self.jobs.get('cmd-one')['state'],'completed')
        self.assertEqual(self.jobs.get('cmd-one')['response'],'โกตอบจริงแล้ว')

    def test_command_requires_existing_project_and_response_requires_ack(self):
        with self.assertRaises(ValidationError):
            self.jobs.create('missing','no-such-project','ทำงาน',THREAD)
        self.create()
        with self.assertRaises(CommandError):
            self.jobs.finish('cmd-one','completed','ยังไม่ได้รับคำสั่งจริง')

    def test_project_backup_preserves_command_and_actual_reply(self):
        self.create();self.jobs.claim('cmd-one');self.jobs.start('cmd-one')
        self.jobs.finish('cmd-one','completed','คำตอบจริงที่เก็บไว้')
        source=Store(self.directory/'future.sqlite3')
        backup=self.directory/'backup.json';source.export_file(backup);source.close()
        other=Store(self.directory/'restored.sqlite3')
        other.import_file(backup,0);other.close()
        restored=CommandStore(self.directory,database_path=self.directory/'restored.sqlite3')
        try:
            self.assertEqual(restored.get('cmd-one')['state'],'completed')
            self.assertEqual(restored.get('cmd-one')['response'],'คำตอบจริงที่เก็บไว้')
        finally:restored.close()

    def test_importing_newer_history_upgrades_pending_to_actual_completed_response(self):
        self.create()
        source=Store(self.directory/'future.sqlite3')
        older=self.directory/'older.json';source.export_file(older)
        self.jobs.claim('cmd-one');self.jobs.start('cmd-one');self.jobs.finish('cmd-one','completed','คำตอบหลังทำจริง')
        newer=self.directory/'newer.json';source.export_file(newer);source.close()
        target=Store(self.directory/'restore.sqlite3')
        target.import_file(older,0)
        restored=CommandStore(self.directory,database_path=target.path)
        try:
            self.assertEqual(restored.get('cmd-one')['state'],'unknown')
            target.import_file(newer,target.load()['revision'])
            self.assertEqual(restored.get('cmd-one')['state'],'completed')
            self.assertEqual(restored.get('cmd-one')['response'],'คำตอบหลังทำจริง')
            with self.assertRaises(CommandError):restored.claim('cmd-one')
            target.import_file(older,target.load()['revision'])
            self.assertEqual(restored.get('cmd-one')['response'],'คำตอบหลังทำจริง')
        finally:restored.close();target.close()
