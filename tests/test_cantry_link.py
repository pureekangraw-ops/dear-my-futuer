import http.server
import json
import os
import socket
import socketserver
import tempfile
import threading
import unittest
from pathlib import Path

from cantry_link import (
    cantry_followup_job,
    cantry_job_result,
    cantry_send_job,
    cantry_status,
    record_job_link,
)
from store import Store, ValidationError


class _UnixHTTPServer(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    daemon_threads = True


class CantryLinkTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = Path(self.tmp.name)
        self.store = Store(self.dir / 'future.sqlite3')
        self.addCleanup(self.store.close)
        self.sock_path = self.dir / 'cantry.sock'
        self.auth_token = 'ab' * 32
        self.calls = []
        self.status_code = 200
        self.job_id = 'job-00112233445566778899aabbccddeeff'
        self.jobs = [
            {
                'id': self.job_id,
                'state': 'ready_for_review',
                'agentOwner': 'codex',
                'lane': 'test',
                'revision': 2,
                'attempt': 1,
                'canContinue': True,
                'updatedAt': '2026-12-04T08:00:00Z',
                'workOrderId': 'dmf:proj-1',
                'steps': [{'id': 'agent', 'label': 'Agent', 'state': 'passed'}],
                'delivery': {
                    'repository': 'pureekangraw-ops/myoffice',
                    'prUrl': 'https://github.com/pureekangraw-ops/myoffice/pull/12',
                },
            }
        ]

    def _start_mock_worker(self):
        auth_file = Path(str(self.sock_path) + '.auth')
        auth_file.write_text(self.auth_token + '\n', encoding='utf-8')
        os.chmod(auth_file, 0o600)
        parent = self

        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self, *args):
                pass

            def do_GET(self):
                if self.headers.get('X-YCAS-Operator') != parent.auth_token:
                    self.send_response(403)
                    self.end_headers()
                    self.wfile.write(b'{"error":"denied"}')
                    return
                parent.calls.append(('GET', self.path, None))
                if self.path == '/api/v1/cantry/status':
                    payload = {
                        'cursor': 1,
                        'jobs': parent.jobs,
                        'live': {
                            'enabled': True,
                            'repositories': [
                                {'repository': 'pureekangraw-ops/myoffice', 'base': 'main'},
                                {'repository': 'pureekangraw-ops/ygg-rider-map', 'base': 'main'},
                            ],
                            'owners': ['codex', 'agy'],
                        },
                    }
                elif 'details=changes' in self.path:
                    payload = {
                        'files': [{'status': 'M', 'path': 'src/App.tsx'}],
                        'diff': 'diff --git a/src/App.tsx b/src/App.tsx\n+ok\n',
                    }
                elif f'jobId={parent.job_id}' in self.path:
                    payload = {'job': parent.jobs[0], 'slot': {'id': 'room-one'}}
                else:
                    self.send_response(404)
                    self.end_headers()
                    self.wfile.write(b'{"error":"not found"}')
                    return
                raw = json.dumps(payload).encode('utf-8')
                self.send_response(parent.status_code)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(raw)

            def do_POST(self):
                if self.headers.get('X-YCAS-Operator') != parent.auth_token:
                    self.send_response(403)
                    self.end_headers()
                    self.wfile.write(b'{"error":"denied"}')
                    return
                length = int(self.headers.get('Content-Length') or 0)
                body = json.loads(self.rfile.read(length).decode('utf-8'))
                parent.calls.append(('POST', self.path, body))
                if body.get('jobId'):
                    updated = dict(parent.jobs[0], revision=body['revision'] + 1, canContinue=False)
                    parent.jobs[0] = updated
                    raw = json.dumps(updated).encode('utf-8')
                else:
                    new_job = {
                        'id': parent.job_id,
                        'state': 'queued',
                        'agentOwner': body['owner'],
                        'lane': body['lane'],
                        'revision': 1,
                        'attempt': 0,
                        'canContinue': False,
                        'updatedAt': '2026-12-04T08:05:00Z',
                        'workOrderId': body['workOrderId'],
                        'steps': [],
                        'delivery': {'repository': body['repo']},
                    }
                    parent.jobs = [new_job]
                    raw = json.dumps(new_job).encode('utf-8')
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(raw)

        server = _UnixHTTPServer(str(self.sock_path), Handler)
        # Ensure UnixRequestHandler doesn't crash accessing client_address[0]
        server.RequestHandlerClass.address_string = lambda self: 'unix'
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        self.addCleanup(lambda: (server.shutdown(), server.server_close()))

    def test_offline_status_returns_gracefully(self):
        res = cantry_status(self.store.db, 'proj-1', socket_path=self.sock_path)
        self.assertFalse(res['online'])
        self.assertEqual(res['jobs'], [])
        with self.assertRaises(ValidationError):
            cantry_send_job(
                self.store.db,
                {'projectId': 'proj-1', 'repo': 'myoffice', 'task': 'Test'},
                socket_path=self.sock_path,
            )

    def test_status_projects_evidence_and_preserves_linked_reading_on_failure(self):
        source_sha, tested_sha = 'a' * 40, 'b' * 40
        report = 'https://github.com/pureekangraw-ops/myoffice/actions/runs/99'
        raw = self.jobs[0]
        raw.update(
            baseCommit='c' * 40,
            runtime={'target': 'colab-cpu', 'sessionStatus': 'disconnected'},
            diagnostic={'kind': 'colab_quota', 'message': 'Session quota reached', 'retryAt': '2026-12-04T09:00:00Z'},
            experiments=[{
                'id': 'stg-0123456789ab', 'status': 'failed', 'logFile': 'logs/private.log',
                'stages': [{'id': 'test', 'state': 'pending'}], 'reportUrl': report,
                'artifacts': [
                    {'name': 'build file.zip', 'file': 'artifacts/private.zip'},
                    {'name': 'build file.zip', 'file': 'artifacts/private.zip'},
                ],
            }],
        )
        raw['delivery'].update(sha=source_sha, verifiedSha=tested_sha)
        self._start_mock_worker()
        record_job_link(
            self.store.db, job_id=self.job_id, project_id='proj-1', task_id=None,
            repo='pureekangraw-ops/myoffice', owner='codex', lane='test', task_preview='QA',
        )
        changes = self.store.db.total_changes
        live = cantry_status(self.store.db, 'proj-1', socket_path=self.sock_path)['jobs'][0]
        self.assertEqual(live['runtime']['target'], 'colab-cpu')
        self.assertEqual(live['diagnostic']['retryAt'], '2026-12-04T09:00:00Z')
        self.assertEqual((live['sourceSha'], live['testedSha']), (source_sha, tested_sha))
        self.assertEqual(live['testExecution'], 'Run: failed · Test: pending')
        self.assertIsNone(live['acceptanceStatus'])
        self.assertEqual([link['kind'] for link in live['evidenceLinks']], ['Log', 'Report', 'Artifact'])
        self.assertEqual(live['evidenceLinks'][1]['url'], report)
        self.assertIn('name=build+file.zip', live['evidenceLinks'][2]['url'])
        self.assertNotIn('private.', json.dumps(live))
        self.assertEqual(self.calls, [('GET', '/api/v1/cantry/status', None)])

        self.status_code = 403
        offline = cantry_status(self.store.db, 'proj-1', socket_path=self.sock_path)
        self.assertFalse(offline['online'])
        self.assertIn('403', offline['diagnostic'])
        stale = offline['jobs'][0]
        self.assertEqual(stale['state'], 'offline_unknown')
        self.assertFalse(stale['canContinue'])
        self.assertEqual(stale['lastKnownState'], 'ready_for_review')
        self.assertEqual(stale['observedAt'], live['observedAt'])
        self.assertEqual(stale['testedSha'], tested_sha)
        self.assertEqual(cantry_status(self.store.db, 'proj-2', socket_path=self.sock_path)['jobs'], [])

        self.status_code = 200
        self.jobs = []
        archived = cantry_status(self.store.db, 'proj-1', socket_path=self.sock_path)['jobs'][0]
        self.assertEqual(archived['state'], 'archived')
        self.assertFalse(archived['canContinue'])
        self.assertEqual(archived['observedAt'], live['observedAt'])
        self.assertEqual(self.store.db.total_changes, changes)

    def test_result_rejects_unsafe_links_and_keeps_explicit_acceptance(self):
        raw = self.jobs[0]
        raw.update(
            acceptanceStatus='pending_owner_review',
            reportUrl='https://github.com@elsewhere.example/report',
            logUrl='file:///tmp/cantry.log',
        )
        raw['delivery']['prUrl'] = 'https://github.com.evil.example/pr'
        self._start_mock_worker()
        job = cantry_job_result(self.job_id, socket_path=self.sock_path)['job']
        self.assertIsNone(job['prUrl'])
        self.assertEqual(job['acceptanceStatus'], 'pending_owner_review')
        self.assertIsNone(job['testExecution'])
        self.assertIsNone(job['testedSha'])
        self.assertEqual(job['evidenceLinks'], [{
            'kind': 'Report', 'url': f'http://127.0.0.1:43906/api/v1/cantry/status?jobId={self.job_id}',
        }])

    def test_send_status_result_followup_and_backup_roundtrip(self):
        self._start_mock_worker()
        sent = cantry_send_job(
            self.store.db,
            {
                'projectId': 'proj-1',
                'taskId': 'task-99',
                'repo': 'ygg-rider-map',
                'owner': 'agy',
                'lane': 'test',
                'task': 'ทดสอบเส้นทางแผนที่',
            },
            socket_path=self.sock_path,
        )
        self.assertEqual(sent['job']['id'], self.job_id)
        self.assertEqual(sent['job']['lane'], 'test')
        self.assertTrue(sent['status']['online'])
        self.assertIn('pureekangraw-ops/ygg-rider-map', sent['status']['repositories'])

        post_call = [c for c in self.calls if c[0] == 'POST'][0]
        self.assertEqual(post_call[2]['workOrderId'], 'dmf:proj-1')
        self.assertEqual(post_call[2]['sourceConversationId'], 'task:task-99')
        self.assertEqual(post_call[2]['repo'], 'pureekangraw-ops/ygg-rider-map')

        res = cantry_job_result(self.job_id, socket_path=self.sock_path)
        self.assertEqual(res['job']['id'], self.job_id)
        self.assertEqual(res['changes']['files'][0]['path'], 'src/App.tsx')
        self.assertIn('+ok', res['changes']['diffExcerpt'])

        fu = cantry_followup_job(
            self.store.db,
            {'jobId': self.job_id, 'projectId': 'proj-1', 'task': 'รันเทสต์อีกรอบ'},
            socket_path=self.sock_path,
        )
        self.assertEqual(fu['job']['revision'], 2)

        # Backup & restore roundtrip preserves cantryLinks
        backup_path = self.dir / 'backup.json'
        self.store.export_file(backup_path)
        exported = json.loads(backup_path.read_text('utf-8'))
        self.assertEqual(len(exported['cantryLinks']), 1)

        store2 = Store(self.dir / 'restored.sqlite3')
        self.addCleanup(store2.close)
        store2.import_file(backup_path, store2.load()['revision'])
        st2 = cantry_status(store2.db, 'proj-1', socket_path=self.sock_path)
        self.assertEqual(st2['jobs'][0]['taskId'], 'task-99')

        # Legacy backup without cantryLinks still imports cleanly
        del exported['cantryLinks']
        legacy_path = self.dir / 'legacy.json'
        legacy_path.write_text(json.dumps(exported), 'utf-8')
        store3 = Store(self.dir / 'legacy.sqlite3')
        self.addCleanup(store3.close)
        store3.import_file(legacy_path, store3.load()['revision'])


if __name__ == '__main__':
    unittest.main()
