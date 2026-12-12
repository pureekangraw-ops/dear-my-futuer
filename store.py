"""Atomic local documents and portable backups. No network or third-party packages."""
import base64
import hashlib
import json
import math
import os
import re
import sqlite3
import tempfile
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit

MAX_FILE = 10 * 1024 * 1024
MAX_BACKUP = 50 * 1024 * 1024


class ValidationError(ValueError):
    pass


class ConflictError(ValueError):
    pass


def empty_document():
    return dict(version=1, settings=dict(name='BIG', goalHours=1000, hourlyRate=300),
                projects=[], products=[], reports=[], events=[])


def require(condition, message='ข้อมูลไม่ถูกต้อง'):
    if not condition:
        raise ValidationError(message)


def text(value, maximum=10000):
    require(isinstance(value, str) and len(value) <= maximum, 'ข้อความยาวเกินไปหรือไม่ใช่ข้อความ')


def number(value, maximum=1e10, minimum=0):
    require(type(value) in (int, float) and math.isfinite(value) and minimum <= value <= maximum,
            'กรุณาใส่ตัวเลขที่อยู่ในช่วงที่กำหนด')


def identifier(value):
    require(isinstance(value, str) and bool(re.fullmatch(r'[A-Za-z0-9_-]{1,80}', value)), 'รหัสรายการไม่ถูกต้อง')


def url(value):
    text(value, 4000)
    if value:
        parsed = urlsplit(value)
        require(parsed.scheme in ('http', 'https') and bool(parsed.hostname) and not parsed.username
                and not parsed.password and not any(ord(c) < 32 for c in value), 'ลิงก์ต้องเป็น http:// หรือ https://')


def items(value, maximum):
    require(isinstance(value, list) and len(value) <= maximum, 'จำนวนรายการเกินกำหนด')
    ids = set()
    for item in value:
        require(isinstance(item, dict))
        identifier(item.get('id'))
        require(item['id'] not in ids, 'พบรหัสรายการซ้ำ')
        ids.add(item['id'])
    return value


def attachment_meta(value):
    require(isinstance(value, dict))
    identifier(value.get('id'))
    text(value.get('name'), 255)
    require(bool(value['name']) and '/' not in value['name'] and '\\' not in value['name']
            and value['name'] not in ('.', '..'), 'ชื่อไฟล์ไม่ถูกต้อง')
    number(value.get('size'), MAX_FILE)
    require(isinstance(value.get('sha256'), str) and bool(re.fullmatch('[a-f0-9]{64}', value['sha256'])))


def validate(data):
    require(isinstance(data, dict) and type(data.get('version')) is int and data['version'] == 1,
            'ไม่รองรับรูปแบบข้อมูลนี้')
    settings = data.get('settings')
    require(isinstance(settings, dict))
    text(settings.get('futurePurpose',''),2000)
    text(settings.get('name'), 80)
    require(bool(settings['name'].strip()), 'กรุณาใส่ชื่อ')
    number(settings.get('goalHours'), 1000000, 1)
    number(settings.get('hourlyRate'), 1000000)
    project_ids = set()
    attachments = {}
    for p in items(data.get('projects'), 1000):
        project_ids.add(p['id'])
        text(p.get('title'), 180)
        require(bool(p['title'].strip()), 'กรุณาใส่ชื่อโปรเจกต์')
        for key in ['description', 'milestone', 'note', 'lead']:
            text(p.get(key))
        require(p.get('icon') in ('sun', 'moon', 'sparkles', 'leaf', 'rocket', 'heart', 'cloud', 'palette'))
        require(p.get('status') in ('planning', 'active', 'review', 'paused', 'completed', 'tracking', 'developing'))
        require(p.get('category','general') in ('general','digital_product','software'))
        tracking=p.get('tracking',{});require(isinstance(tracking,dict) and set(tracking)<={'deliverable','channel','feedback','version','environment','issues'})
        for value in tracking.values():text(value,4000)
        require(p.get('autonomy') in ('autonomous_90', 'copilot_50', 'manual_lead'))
        number(p.get('hoursSaved'), 1000000)
        for key in ('createdAt', 'updatedAt'):
            text(p.get(key), 60)
        require(p.get('moonAt') is None or isinstance(p['moonAt'], str))
        for step in items(p.get('workflow',[]),100):
            text(step.get('title'),200);require(bool(step['title'].strip()))
            text(step.get('note',''),4000);require(step.get('status') in ('planned','active','done','paused'))
        for task in items(p.get('tasks'), 500):
            text(task.get('title'), 500)
            require(bool(task['title'].strip()))
            require(type(task.get('done')) is bool and task.get('assignedTo') in ('ai', 'founder'))
        for field in items(p.get('fields'), 40):
            text(field.get('label'), 100)
            require(bool(field['label'].strip()))
            if 'assetIndex' in field:require(type(field['assetIndex']) is bool)
            if 'assetVersion' in field:text(field['assetVersion'],80)
            if 'assetStage' in field:require(field['assetStage'] in ('source','working','ready','published'))
            kind, value = field.get('type'), field.get('value')
            require(kind in ('text', 'url', 'number', 'tag', 'date', 'file', 'dropdown'))
            options = field.get('options', [])
            require(isinstance(options, list) and len(options) <= 50)
            for option in options:
                text(option, 200)
            if kind == 'file':
                if value is not None:
                    attachment_meta(value)
                    attachments[value['id']] = value
            elif kind == 'number':
                if value != '':
                    number(value, minimum=-1e10)
            elif kind == 'url':
                url(value)
            elif kind == 'date':
                text(value, 10)
                if value:
                    try:
                        datetime.strptime(value, '%Y-%m-%d')
                    except ValueError as exc:
                        raise ValidationError('วันที่ไม่ถูกต้อง') from exc
            else:
                text(value)
                if kind == 'dropdown':
                    require(not value or value in options, 'ตัวเลือกไม่ตรงกับฟิลด์')
    for p in items(data.get('products'), 1000):
        text(p.get('name'), 180)
        require(bool(p['name'].strip()))
        require(p.get('projectId') is None or p['projectId'] in project_ids)
        url(p.get('url'))
        number(p.get('revenue'))
        require(p.get('status') in ('live', 'draft', 'paused'))
    for report in items(data.get('reports'), 1000):
        identifier(report.get('projectId'))
        text(report.get('title'), 180)
        text(report.get('note'))
        text(report.get('createdAt'), 60)
        number(report.get('hoursSaved'), 1000000)
        number(report.get('progress'), 100)
    for event in items(data.get('events'), 200):
        require(event.get('projectId') is None or isinstance(event['projectId'], str))
        text(event.get('summary'), 1000)
        text(event.get('createdAt'), 60)
        if 'actor' in event:
            text(event['actor'], 80)
        if 'requestId' in event:
            identifier(event['requestId'])
    require(len(json.dumps(data, ensure_ascii=False, allow_nan=False).encode()) <= 5 * 1024 * 1024,
            'ข้อมูลใหญ่เกิน 5 MB')
    return attachments


def atomic_write(path, content):
    path = Path(path)
    fd, name = tempfile.mkstemp(prefix='.dear-my-future-', dir=path.parent)
    try:
        with os.fdopen(fd, 'wb') as stream:
            stream.write(content)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(name, path)
    finally:
        if os.path.exists(name):
            os.unlink(name)


class Store:
    def __init__(self, path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        self.db = sqlite3.connect(self.path)
        os.chmod(self.path, 0o600)
        self.db.executescript('''
          CREATE TABLE IF NOT EXISTS document (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER, body TEXT);
          CREATE TABLE IF NOT EXISTS history (revision INTEGER PRIMARY KEY, body TEXT, saved_at TEXT DEFAULT CURRENT_TIMESTAMP);
          CREATE TABLE IF NOT EXISTS attachment (id TEXT PRIMARY KEY, name TEXT, size INTEGER, sha256 TEXT, content BLOB);
          CREATE TABLE IF NOT EXISTS progress_log (id TEXT PRIMARY KEY, project_id TEXT NOT NULL, task_id TEXT, created_at REAL NOT NULL, body TEXT NOT NULL);
          CREATE INDEX IF NOT EXISTS progress_project_date ON progress_log(project_id,created_at DESC);
          CREATE TABLE IF NOT EXISTS agent_receipt (request_id TEXT PRIMARY KEY, digest TEXT NOT NULL, result TEXT NOT NULL);
        ''')
        with self.db:
            self.db.execute('INSERT OR IGNORE INTO document VALUES (1,0,?)', (json.dumps(empty_document()),))
        from crystal_store import init_crystal_tables
        init_crystal_tables(self.db)
        from cantry_link import init_cantry_tables
        init_cantry_tables(self.db)

    def close(self):
        self.db.close()

    @contextmanager
    def transaction(self):
        """Lock before reading the revision, so independent agent/UI writers serialize."""
        self.db.execute('BEGIN IMMEDIATE')
        try:
            yield
            self.db.commit()
        except BaseException:
            self.db.rollback()
            raise

    def load(self):
        revision, body = self.db.execute('SELECT revision,body FROM document WHERE id=1').fetchone()
        data = json.loads(body)
        validate(data)
        return dict(revision=revision, data=data)

    def _write(self, data, expected_revision, actor="คุณ", request_id=None, journal_changes=True):
        old = self.load()
        if type(expected_revision) is not int or old['revision'] != expected_revision:
            raise ConflictError('ข้อมูลมีการอัปเดตแล้ว กรุณาอ่านข้อมูลล่าสุดก่อนบันทึก')
        from journal import record_changes
        if journal_changes:record_changes(self.db,old['data'],data,old['revision']+1,actor,request_id)
        self.db.execute('INSERT INTO history (revision,body) VALUES (?,?)',
                        (old['revision'], json.dumps(old['data'], ensure_ascii=False)))
        self.db.execute('DELETE FROM history WHERE revision NOT IN (SELECT revision FROM history ORDER BY revision DESC LIMIT 20)')
        self.db.execute('UPDATE document SET revision=?,body=? WHERE id=1',
                        (old['revision'] + 1, json.dumps(data, ensure_ascii=False, allow_nan=False)))

    def _check_files(self, references):
        for key, meta in references.items():
            row = self.db.execute('SELECT name,size,sha256 FROM attachment WHERE id=?', (key,)).fetchone()
            require(row == (meta['name'], meta['size'], meta['sha256']), 'ไม่พบไฟล์แนบหรือไฟล์ไม่ตรงกับข้อมูล')

    def save(self, data, expected_revision):
        references = validate(data)
        with self.transaction():
            self._check_files(references)
            self._write(data, expected_revision)
        return self.load()

    def attach(self, path):
        path = Path(path)
        require(path.is_file() and path.stat().st_size <= MAX_FILE, 'เลือกไฟล์ขนาดไม่เกิน 10 MB')
        with path.open('rb') as stream:
            content = stream.read(MAX_FILE + 1)
        require(len(content) <= MAX_FILE, 'ไฟล์ใหญ่เกิน 10 MB')
        meta = dict(id=uuid.uuid4().hex, name=path.name, size=len(content), sha256=hashlib.sha256(content).hexdigest())
        attachment_meta(meta)
        with self.db:
            self.db.execute('INSERT INTO attachment VALUES (?,?,?,?,?)',
                            (meta['id'], meta['name'], meta['size'], meta['sha256'], content))
        return meta

    def attachment_path(self, key, directory):
        identifier(key)
        row = self.db.execute('SELECT name,content FROM attachment WHERE id=?', (key,)).fetchone()
        require(row is not None, 'ไม่พบไฟล์แนบ')
        directory = Path(directory) / key
        directory.mkdir(parents=True, exist_ok=True, mode=0o700)
        target = directory / row[0]
        atomic_write(target, row[1])
        return target

    def export_file(self, path):
        with self.transaction():
            return self._export_file(path)

    def _export_file(self, path):
        loaded = self.load()
        references = validate(loaded['data'])
        self._check_files(references)
        files = []
        total = 0
        for key, meta in references.items():
            content = self.db.execute('SELECT content FROM attachment WHERE id=?', (key,)).fetchone()[0]
            total += len(content)
            require(total <= 30 * 1024 * 1024, 'ไฟล์แนบรวมเกิน 30 MB สำหรับไฟล์สำรองหนึ่งชุด')
            files.append(dict(**meta, content=base64.b64encode(content).decode('ascii')))
        receipts = [dict(requestId=key, digest=digest, result=json.loads(result))
                    for key, digest, result in self.db.execute('SELECT request_id,digest,result FROM agent_receipt')]
        from go_commands import export_history
        from crystal_store import crystal_export
        from cantry_link import cantry_export
        backup = dict(format='dear-my-future.backup.v1', exportedAt=datetime.now(timezone.utc).isoformat(),
                      data=loaded['data'], attachments=files, agentReceipts=receipts,goHistory=export_history(self.db),progressLogs=[json.loads(r[0]) for r in self.db.execute('SELECT body FROM progress_log ORDER BY created_at,id')],crystal=crystal_export(self.db),cantryLinks=cantry_export(self.db))
        content = json.dumps(backup, ensure_ascii=False, allow_nan=False, indent=2).encode()
        require(len(content) <= MAX_BACKUP, 'ไฟล์สำรองใหญ่เกิน 50 MB')
        atomic_write(path, content)
        return str(path)

    def import_file(self, path, expected_revision):
        path = Path(path)
        require(path.is_file() and path.stat().st_size <= MAX_BACKUP, 'ไฟล์สำรองต้องไม่เกิน 50 MB')
        try:
            with path.open('rb') as stream:
                raw = stream.read(MAX_BACKUP + 1)
            require(len(raw) <= MAX_BACKUP)
            backup = json.loads(raw)
            require(isinstance(backup, dict) and backup.get('format') == 'dear-my-future.backup.v1', 'ไม่ใช่ไฟล์สำรอง Dear My Future')
            references = validate(backup.get('data'))
            files = items(backup.get('attachments'), 1000)
            decoded = []
            for file in files:
                attachment_meta(file)
                require(isinstance(file.get('content'), str))
                content = base64.b64decode(file['content'], validate=True)
                require(len(content) == file['size'] and hashlib.sha256(content).hexdigest() == file['sha256'], 'ไฟล์แนบในไฟล์สำรองเสียหาย')
                decoded.append((file['id'], file['name'], len(content), file['sha256'], content))
            require(set(references) == {file['id'] for file in files}, 'ไฟล์สำรองมีไฟล์แนบไม่ครบหรือเกินรายการ')
            receipts = backup.get('agentReceipts', [])
            require(isinstance(receipts, list))
            keys = set()
            for receipt in receipts:
                require(isinstance(receipt, dict))
                identifier(receipt.get('requestId'))
                require(receipt['requestId'] not in keys, 'พบใบรับซ้ำในไฟล์สำรอง')
                keys.add(receipt['requestId'])
                require(isinstance(receipt.get('digest'), str) and bool(re.fullmatch('[a-f0-9]{64}', receipt['digest'])))
                result = receipt.get('result')
                require(isinstance(result, dict) and result.get('requestId') == receipt['requestId']
                        and result.get('status') == 'APPLIED' and type(result.get('revision')) is int
                        and result['revision'] >= 1, 'ใบรับในไฟล์สำรองไม่ถูกต้อง')
            from journal import validate_entry
            progress_logs=backup.get('progressLogs',[]);require(isinstance(progress_logs,list))
            progress_ids=set()
            for entry in progress_logs:
                validate_entry(entry);require(entry['id'] not in progress_ids,'พบประวัติซ้ำในไฟล์สำรอง');progress_ids.add(entry['id'])
            from go_commands import validate_history
            go_history=validate_history(backup.get('goHistory',dict(commands=[],events=[])))
            from crystal_store import crystal_import, crystal_validate_backup
            has_crystal = 'crystal' in backup
            crystal_backup = crystal_validate_backup(backup.get('crystal')) if has_crystal else None
            from cantry_link import cantry_import, cantry_validate_backup
            has_cantry = 'cantryLinks' in backup
            cantry_backup = cantry_validate_backup(backup.get('cantryLinks')) if has_cantry else None
        except (ValueError, TypeError, KeyError, RecursionError) as exc:
            if isinstance(exc, ValidationError):
                raise
            raise ValidationError('อ่านไฟล์สำรองไม่ได้ ข้อมูลเดิมยังอยู่') from exc
        if go_history['commands']:
            from go_commands import CommandStore
            CommandStore(self.path.parent,database_path=self.path).close()
        with self.transaction():
            for file in decoded:
                existing = self.db.execute('SELECT sha256 FROM attachment WHERE id=?', (file[0],)).fetchone()
                require(existing is None or existing[0] == file[3], 'รหัสไฟล์แนบชนกับไฟล์เดิม')
                self.db.execute('INSERT OR IGNORE INTO attachment VALUES (?,?,?,?,?)', file)
            self._check_files(references)
            for receipt in receipts:
                existing = self.db.execute('SELECT digest FROM agent_receipt WHERE request_id=?', (receipt['requestId'],)).fetchone()
                require(existing is None or existing[0] == receipt['digest'], 'รหัสใบรับชนกับข้อมูลเดิม')
                self.db.execute('INSERT OR IGNORE INTO agent_receipt VALUES (?,?,?)',
                                (receipt['requestId'], receipt['digest'], json.dumps(receipt['result'], ensure_ascii=False)))
            if go_history['commands']:
                from go_commands import restore_history
                restore_history(self.db,go_history)
            from journal import insert_entry
            for entry in progress_logs:insert_entry(self.db,entry)
            if has_crystal:
                crystal_import(self.db, crystal_backup)
            if has_cantry:
                cantry_import(self.db, cantry_backup)
            self._write(backup['data'], expected_revision,journal_changes=False)
        return self.load()
