import base64
import copy
import json
import tempfile
import unittest
from pathlib import Path

from store import Store, ValidationError, ConflictError


def project():
    return dict(id='p-one', title='สตูดิโอของฉัน', description='', icon='sun',
                status='planning', lead='GO', autonomy='copilot_50', hoursSaved=2.5,
                milestone='', note='', tasks=[], fields=[],
                createdAt='2026-11-24T10:00:00Z', updatedAt='2026-11-24T10:00:00Z', moonAt=None)


class PersistenceTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.path = self.root / 'data.sqlite3'
        self.store = Store(self.path)

    def tearDown(self):
        self.store.close()
        self.tmp.cleanup()

    def test_reopen_keeps_thai_project_and_checks_revision(self):
        loaded = self.store.load()
        self.assertEqual(loaded['data']['projects'], [])
        loaded['data']['projects'].append(project())
        saved = self.store.save(loaded['data'], loaded['revision'])
        self.store.close()
        self.store = Store(self.path)
        self.assertEqual(self.store.load()['data']['projects'][0]['title'], 'สตูดิโอของฉัน')
        with self.assertRaises(ConflictError):
            self.store.save(loaded['data'], loaded['revision'])
        self.assertEqual(self.store.load()['revision'], saved['revision'])

    def test_invalid_import_never_overwrites_current_data(self):
        loaded = self.store.load()
        loaded['data']['projects'].append(project())
        self.store.save(loaded['data'], loaded['revision'])
        before = self.store.load()
        backup = self.root / 'invalid.json'
        backup.write_text(json.dumps({'format': 'dear-my-future.backup.v1', 'data': {}, 'attachments': []}))
        with self.assertRaises(ValidationError):
            self.store.import_file(backup, before['revision'])
        self.assertEqual(self.store.load(), before)

    def test_rejects_invalid_numbers_duplicate_ids_and_links(self):
        for value in [float('nan'), float('inf'), -1, True]:
            with self.subTest(value=value):
                loaded = self.store.load()
                p = project()
                p['hoursSaved'] = value
                loaded['data']['projects'] = [p]
                with self.assertRaises(ValidationError):
                    self.store.save(loaded['data'], loaded['revision'])
        loaded = self.store.load()
        loaded['data']['projects'] = [project(), project()]
        with self.assertRaises(ValidationError):
            self.store.save(loaded['data'], loaded['revision'])
        loaded = self.store.load()
        loaded['data']['products'] = [dict(id='x',projectId=None,name='Shop',url='javascript:alert(1)',revenue=0,status='live')]
        with self.assertRaises(ValidationError):
            self.store.save(loaded['data'], loaded['revision'])

    def test_backup_roundtrip_includes_actual_attachment_bytes(self):
        source = self.root / 'brief.txt'
        source.write_bytes('บรีฟจริง'.encode())
        attachment = self.store.attach(source)
        loaded = self.store.load()
        p = project()
        p['fields'] = [dict(id='field1',label='ไฟล์บรีฟ',type='file',value=attachment,options=[])]
        loaded['data']['projects'].append(p)
        self.store.save(loaded['data'], loaded['revision'])
        backup = self.root / 'backup.json'
        self.store.export_file(backup)
        other = Store(self.root / 'other.sqlite3')
        try:
            restored = other.import_file(backup, other.load()['revision'])
            self.assertEqual(restored['data']['projects'][0]['fields'][0]['value']['name'], 'brief.txt')
            extracted = other.attachment_path(attachment['id'], self.root / 'opened')
            self.assertEqual(extracted.read_bytes(), source.read_bytes())
        finally:
            other.close()

    def test_tampered_or_missing_attachment_is_rejected_atomically(self):
        source = self.root / 'brief.txt'
        source.write_bytes(b'original')
        attachment = self.store.attach(source)
        loaded = self.store.load()
        p = project()
        p['fields'] = [dict(id='field1',label='Brief',type='file',value=attachment,options=[])]
        loaded['data']['projects'] = [p]
        self.store.save(loaded['data'], loaded['revision'])
        backup = self.root / 'backup.json'
        self.store.export_file(backup)
        data = json.loads(backup.read_text())
        data['attachments'][0]['content'] = base64.b64encode(b'tampered').decode()
        backup.write_text(json.dumps(data))
        before = self.store.load()
        with self.assertRaises(ValidationError):
            self.store.import_file(backup, before['revision'])
        self.assertEqual(self.store.load(), before)
        loaded = copy.deepcopy(before)
        loaded['data']['projects'][0]['fields'][0]['value']['id'] = 'missing'
        with self.assertRaises(ValidationError):
            self.store.save(loaded['data'], loaded['revision'])


if __name__ == '__main__':
    unittest.main()
