"""Durable owner command lifecycle. Delivery, execution and reply remain distinct."""
import hashlib
import json
import os
import sqlite3
from pathlib import Path
from datetime import datetime, timezone

from store import ValidationError, require, identifier, text


def now():
    return datetime.now(timezone.utc).isoformat()


class CommandError(ValidationError):
    pass


class CommandStore:
    def __init__(self,data_dir,database_path=None):
        self.data_dir=Path(data_dir)
        self.data_dir.mkdir(parents=True,exist_ok=True,mode=0o700)
        self.database_path=Path(database_path) if database_path else self.data_dir/'future.sqlite3'
        self.db=sqlite3.connect(self.database_path)
        self.db.row_factory=sqlite3.Row
        self.db.executescript('''
          CREATE TABLE IF NOT EXISTS go_command (
            id TEXT PRIMARY KEY, project_id TEXT NOT NULL, project_title TEXT NOT NULL,
            prompt TEXT NOT NULL, thread_id TEXT NOT NULL, digest TEXT NOT NULL,
            state TEXT NOT NULL, response TEXT NOT NULL DEFAULT '', error TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL, updated_at TEXT NOT NULL, dispatch_pid INTEGER,
            transport_receipt TEXT NOT NULL DEFAULT '{}');
          CREATE TABLE IF NOT EXISTS go_command_event (
            sequence INTEGER PRIMARY KEY AUTOINCREMENT, command_id TEXT NOT NULL,
            state TEXT NOT NULL, happened_at TEXT NOT NULL, detail TEXT NOT NULL);
        ''')
        os.chmod(self.database_path,0o600)

    def close(self):
        self.db.close()

    def get(self,key):
        identifier(key)
        row=self.db.execute('SELECT * FROM go_command WHERE id=?',(key,)).fetchone()
        if row is None:
            raise CommandError('ไม่พบคำสั่งนี้')
        result=dict(row)
        result['transport_receipt']=json.loads(result['transport_receipt'])
        return result

    def list(self,project_id=None,limit=30):
        require(type(limit) is int and 1<=limit<=100)
        sql='SELECT id FROM go_command'
        args=[]
        if project_id:
            identifier(project_id);sql+=' WHERE project_id=?';args.append(project_id)
        sql+=' ORDER BY created_at DESC, rowid DESC LIMIT ?';args.append(limit)
        return [self.get(row[0]) for row in self.db.execute(sql,args).fetchall()]

    def _event(self,key,state,detail=''):
        self.db.execute('INSERT INTO go_command_event(command_id,state,happened_at,detail) VALUES (?,?,?,?)',
                        (key,state,now(),detail))

    def create(self,key,project_id,prompt,thread_id):
        identifier(key);identifier(project_id);identifier(thread_id);text(prompt,12000)
        require(bool(prompt.strip()),'พิมพ์สิ่งที่อยากให้โกช่วยก่อนส่ง')
        digest=hashlib.sha256(json.dumps([project_id,prompt,thread_id],ensure_ascii=False).encode()).hexdigest()
        self.db.execute('BEGIN IMMEDIATE')
        try:
            existing=self.db.execute('SELECT digest FROM go_command WHERE id=?',(key,)).fetchone()
            if existing:
                require(existing[0]==digest,'รหัสคำสั่งนี้ใช้กับข้อความอื่นแล้ว')
            else:
                pending=self.db.execute("SELECT id FROM go_command WHERE digest=? AND state IN ('queued','dispatching','sent','running','unknown') ORDER BY created_at LIMIT 1",(digest,)).fetchone()
                if pending:
                    self.db.commit();return self.get(pending[0])
                document=self.db.execute('SELECT body FROM document WHERE id=1').fetchone()
                require(document is not None,'ยังไม่มีข้อมูลโปรเจกต์')
                project=next((p for p in json.loads(document[0])['projects'] if p['id']==project_id),None)
                require(project is not None,'เลือกโปรเจกต์ที่มีอยู่ก่อนส่งคำสั่ง')
                stamp=now()
                self.db.execute('INSERT INTO go_command(id,project_id,project_title,prompt,thread_id,digest,state,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?)',
                    (key,project_id,project['title'],prompt,thread_id,digest,'queued',stamp,stamp))
                self._event(key,'queued','เจ้าของส่งจากตัวแอป')
            self.db.commit()
        except BaseException:
            self.db.rollback();raise
        return self.get(key)

    def claim(self,key):
        with self.db:
            cursor=self.db.execute("UPDATE go_command SET state='dispatching',updated_at=?,dispatch_pid=? WHERE id=? AND state='queued'",(now(),os.getpid(),key))
            if cursor.rowcount!=1:
                raise CommandError('คำสั่งนี้ส่งแล้วหรือยังไม่ทราบผล ห้ามส่งซ้ำโดยอัตโนมัติ')
            self._event(key,'dispatching')
        return self.get(key)

    def delivery(self,key,state,receipt=None,error=''):
        require(state in ('sent','unknown','failed'))
        with self.db:
            cursor=self.db.execute("UPDATE go_command SET state=?,updated_at=?,error=?,transport_receipt=? WHERE id=? AND state IN ('dispatching','unknown')",
                (state,now(),error,json.dumps(receipt or {},ensure_ascii=False),key))
            if cursor.rowcount:self._event(key,state,error)
            elif receipt:
                self.db.execute('UPDATE go_command SET transport_receipt=? WHERE id=?',(json.dumps(receipt,ensure_ascii=False),key))
        return self.get(key)

    def start(self,key):
        with self.db:
            cursor=self.db.execute("UPDATE go_command SET state='running',updated_at=?,error='' WHERE id=? AND state IN ('sent','dispatching','unknown')",(now(),key))
            if not cursor.rowcount:
                row=self.get(key)
                if row['state']=='running':return row
                raise CommandError('สถานะนี้ยังรับทำงานไม่ได้ หรือมีคำตอบแล้ว')
            self._event(key,'running','GO รับคำสั่งจริงผ่าน Codex')
        return self.get(key)

    def finish(self,key,state,response):
        require(state in ('completed','needs_input','failed'))
        text(response,50000);require(bool(response.strip()),'ต้องมีคำตอบจริงก่อนปิดคำสั่ง')
        self.db.execute('BEGIN IMMEDIATE')
        try:
            row=self.get(key)
            if row['state']==state and row['response']==response:
                self.db.commit();return row
            if row['state']!='running':
                raise CommandError('ต้องรับคำสั่งก่อนตอบกลับ และไม่เขียนทับคำตอบที่ปิดแล้ว')
            self.db.execute('UPDATE go_command SET state=?,response=?,updated_at=?,error=? WHERE id=?',
                (state,response,now(),response if state=='failed' else '',key))
            self._event(key,state,'GO ส่งคำตอบจริงกลับเข้าแอป')
            self.db.commit()
        except BaseException:
            self.db.rollback();raise
        return self.get(key)


def export_history(db):
    if not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='go_command'").fetchone():
        return dict(commands=[],events=[])
    def rows(sql):
        cursor=db.execute(sql);keys=[d[0] for d in cursor.description]
        return [dict(zip(keys,row)) for row in cursor.fetchall()]
    return dict(commands=rows('SELECT * FROM go_command ORDER BY created_at'),
                events=rows('SELECT command_id,state,happened_at,detail FROM go_command_event ORDER BY sequence'))


def validate_history(payload):
    require(isinstance(payload,dict) and set(payload)=={'commands','events'},'ประวัติคำสั่งในไฟล์สำรองไม่ถูกต้อง')
    require(isinstance(payload['commands'],list) and isinstance(payload['events'],list))
    keys=set()
    for row in payload['commands']:
        require(isinstance(row,dict))
        expected={'id','project_id','project_title','prompt','thread_id','digest','state','response','error','created_at','updated_at','dispatch_pid','transport_receipt'}
        require(set(row)==expected)
        for key in ('id','project_id','thread_id'):identifier(row[key])
        require(row['id'] not in keys,'รหัสคำสั่งในไฟล์สำรองซ้ำ');keys.add(row['id'])
        for key,limit in [('project_title',180),('prompt',12000),('response',50000),('error',200000),('created_at',60),('updated_at',60),('transport_receipt',1000000)]:text(row[key],limit)
        digest=hashlib.sha256(json.dumps([row['project_id'],row['prompt'],row['thread_id']],ensure_ascii=False).encode()).hexdigest()
        require(row['digest']==digest,'คำสั่งในไฟล์สำรองไม่ตรงกับ hash')
        require(row['state'] in ('queued','dispatching','sent','running','completed','needs_input','failed','unknown'))
        require(isinstance(json.loads(row['transport_receipt']),dict))
    for event in payload['events']:
        require(isinstance(event,dict) and set(event)=={'command_id','state','happened_at','detail'})
        require(event['command_id'] in keys)
        for key,limit in [('state',30),('happened_at',60),('detail',200000)]:text(event[key],limit)
    return payload


def restore_history(db,payload):
    terminal={'completed','needs_input','failed'}
    for row in payload['commands']:
        cursor=db.execute('SELECT * FROM go_command WHERE id=?',(row['id'],))
        found=cursor.fetchone()
        existing=dict(zip([d[0] for d in cursor.description],found)) if found else None
        require(existing is None or existing['digest']==row['digest'],'รหัสคำสั่งชนกับประวัติเดิม')
        if existing and existing['state'] in terminal:
            if row['state'] in terminal:
                require((existing['state'],existing['response'],existing['error'])==
                        (row['state'],row['response'],row['error']),'คำตอบที่ปิดแล้วในไฟล์สำรองขัดกับคำตอบเดิม')
            continue
        if existing and row['state'] in terminal:
            db.execute('UPDATE go_command SET state=?,response=?,error=?,updated_at=?,transport_receipt=?,dispatch_pid=NULL WHERE id=?',
                (row['state'],row['response'],row['error'],row['updated_at'],row['transport_receipt'],row['id']))
        elif existing:
            if existing['state'] not in ('sent','running'):
                db.execute("UPDATE go_command SET state='unknown',error=?,dispatch_pid=NULL WHERE id=?",
                    ('นำเข้าประวัติคำสั่งที่ยังไม่ยืนยันผล ตรวจผลก่อนส่งซ้ำ',row['id']))
        else:
            restored=dict(row)
            restored['dispatch_pid']=None
            if restored['state'] not in terminal:
                restored['state']='unknown';restored['error']='นำเข้าคำสั่งที่ยังไม่ยืนยันผล ตรวจผลก่อนส่งซ้ำ'
            fields=list(restored)
            db.execute('INSERT INTO go_command('+','.join(fields)+') VALUES ('+','.join('?' for _ in fields)+')',tuple(restored[k] for k in fields))
    for event in payload['events']:
        values=tuple(event[k] for k in ('command_id','state','happened_at','detail'))
        if not db.execute('SELECT 1 FROM go_command_event WHERE command_id=? AND state=? AND happened_at=? AND detail=?',values).fetchone():
            db.execute('INSERT INTO go_command_event(command_id,state,happened_at,detail) VALUES (?,?,?,?)',values)

