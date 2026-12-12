import json
import tempfile
import unittest
from pathlib import Path

from crystal_store import (
    crystal_delete_card,
    crystal_delete_summary,
    crystal_link_project,
    crystal_load,
    crystal_save_card,
    crystal_save_summary,
    crystal_toggle_memory,
    normalize_tags,
    synthesize_cards,
)
from store import Store, ValidationError


class CrystalStoreTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = Path(self.tmp.name)
        self.store = Store(self.dir / 'future.sqlite3')
        self.addCleanup(self.store.close)

    def test_card_crud_and_validation(self):
        self.assertEqual(normalize_tags([' ui ', 'ai', 'ui', '']), ['ui', 'ai'])
        card = crystal_save_card(self.store.db, {
            'title': 'ไอเดียทดสอบ Crystal',
            'content': 'รายละเอียดการ์ดแรก',
            'color': 'mint',
            'tags': ['idea', 'cantry'],
            'source': 'Chat',
            'projectId': 'proj-1',
        })
        self.assertTrue(card['id'].startswith('cc-'))
        self.assertEqual(card['color'], 'mint')
        self.assertEqual(card['tags'], ['idea', 'cantry'])
        self.assertEqual(card['projectId'], 'proj-1')

        updated = crystal_save_card(self.store.db, {
            'id': card['id'],
            'title': 'ไอเดียแก้ไขแล้ว',
            'content': 'อัปเดตเนื้อหา',
            'color': 'amber',
            'tags': ['updated'],
            'source': 'Sun',
            'projectId': None,
        })
        self.assertEqual(updated['id'], card['id'])
        self.assertEqual(updated['createdAt'], card['createdAt'])
        self.assertIsNone(updated['projectId'])

        with self.assertRaises(ValidationError):
            crystal_save_card(self.store.db, {'title': '   ', 'color': 'sky'})
        with self.assertRaises(ValidationError):
            crystal_save_card(self.store.db, {'title': 'bad color', 'color': 'neon'})

        crystal_delete_card(self.store.db, card['id'])
        self.assertEqual(crystal_load(self.store.db)['cards'], [])

    def test_summary_synthesis_memory_and_link(self):
        c1 = crystal_save_card(self.store.db, {'title': 'การ์ด A', 'content': 'เนื้อหา A', 'color': 'sky', 'tags': ['a'], 'source': 'S1'})
        c2 = crystal_save_card(self.store.db, {'title': 'การ์ด B', 'content': 'เนื้อหา B', 'color': 'rose'})

        synth = synthesize_cards([c1, c2])
        self.assertIn('## การ์ด A', synth)
        self.assertIn('แท็ก: a', synth)
        self.assertIn('## การ์ด B', synth)

        summary = crystal_save_summary(self.store.db, {
            'title': 'ผลึกสรุปรวม',
            'content': '',
            'cardIds': [c1['id'], c2['id']],
            'publishedMemory': False,
        })
        self.assertTrue(summary['id'].startswith('cs-'))
        self.assertIn('เนื้อหา A', summary['content'])
        self.assertFalse(summary['publishedMemory'])

        toggled = crystal_toggle_memory(self.store.db, summary['id'], True)
        self.assertTrue(toggled['publishedMemory'])

        crystal_link_project(self.store.db, 'summary', summary['id'], 'proj-sun-1')
        loaded = crystal_load(self.store.db)
        self.assertEqual(loaded['summaries'][0]['projectId'], 'proj-sun-1')

        crystal_delete_summary(self.store.db, summary['id'])
        self.assertEqual(crystal_load(self.store.db)['summaries'], [])

    def test_export_and_import_preserves_crystal_and_supports_legacy_backups(self):
        c = crystal_save_card(self.store.db, {'title': 'Backup Card', 'content': 'Keep me', 'color': 'violet', 'tags': ['keep']})
        s = crystal_save_summary(self.store.db, {'title': 'Backup Sum', 'content': 'Summary body', 'cardIds': [c['id']], 'publishedMemory': True})

        export_path = self.dir / 'backup.json'
        self.store.export_file(export_path)
        exported = json.loads(export_path.read_text('utf-8'))
        self.assertEqual(len(exported['crystal']['cards']), 1)
        self.assertEqual(len(exported['crystal']['summaries']), 1)

        # Fresh store imports full backup including Crystal
        store2 = Store(self.dir / 'restored.sqlite3')
        self.addCleanup(store2.close)
        loaded2 = store2.load()
        store2.import_file(export_path, loaded2['revision'])
        crystal2 = crystal_load(store2.db)
        self.assertEqual(crystal2['cards'][0]['title'], 'Backup Card')
        self.assertTrue(crystal2['summaries'][0]['publishedMemory'])

        # Legacy backup without 'crystal' key still imports cleanly
        legacy = dict(exported)
        del legacy['crystal']
        legacy_path = self.dir / 'legacy.json'
        legacy_path.write_text(json.dumps(legacy, ensure_ascii=False), 'utf-8')
        store3 = Store(self.dir / 'legacy.sqlite3')
        self.addCleanup(store3.close)
        loaded3 = store3.load()
        store3.import_file(legacy_path, loaded3['revision'])
        self.assertEqual(crystal_load(store3.db), {'cards': [], 'summaries': []})


if __name__ == '__main__':
    unittest.main()
