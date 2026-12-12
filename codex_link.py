"""Reuse the installed official Codex app-tools MCP server and its local pipe."""
import json
import os
import select
import shlex
import socket
import stat
import subprocess
import time
from pathlib import Path

from store import atomic_write, identifier, require
from go_commands import CommandStore

NODE='/usr/lib/chatgpt/resources/cua_node/bin/node'
SERVER='/usr/lib/chatgpt/resources/plugins/openai-bundled/plugins/codex-app-tools/server.mjs'


class LinkError(RuntimeError):
    pass


def configure(data_dir,thread_id,pipe_path):
    identifier(thread_id)
    directory=Path(data_dir)
    directory.mkdir(parents=True,exist_ok=True,mode=0o700)
    config=dict(threadId=thread_id,hostId='local',pipePath=str(pipe_path),node=NODE,server=SERVER)
    require(Path(NODE).is_file() and Path(SERVER).is_file(),'ไม่พบเครื่องมือ Codex ที่ติดตั้งไว้')
    atomic_write(directory/'go-connection.json',json.dumps(config,ensure_ascii=False,indent=2).encode())
    return config


def configuration(data_dir):
    path=Path(data_dir)/'go-connection.json'
    if not path.is_file():raise LinkError('ยังไม่ได้ผูกแอปกับแชต Codex บนเครื่องนี้')
    config=json.loads(path.read_text())
    identifier(config['threadId'])
    require(config.get('hostId')=='local','ตัวเชื่อมนี้ใช้กับ Codex บนเครื่องนี้')
    return config


def valid_pipe(path):
    try:
        info=Path(path).lstat()
        return stat.S_ISSOCK(info.st_mode) and info.st_uid==os.getuid() and not info.st_mode & 0o077
    except OSError:return False


class AppTools:
    """One bounded MCP stdio session; the bundled server handles native transport."""
    def __init__(self,config,pipe_path):
        self.config=config
        env=os.environ.copy()
        env['CODEX_APP_TOOLS_PIPE_PATH']=str(pipe_path)
        self.proc=subprocess.Popen([config['node'],config['server']],stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,stderr=subprocess.DEVNULL,env=env,bufsize=0)
        self.buffer=b'';self.sequence=0
        try:
            self.request('initialize',dict(protocolVersion='2024-11-05',capabilities={},
                clientInfo=dict(name='dear-my-future-local',version='1.2')))
            self.write(dict(jsonrpc='2.0',method='notifications/initialized'))
            tools=self.request('tools/list',{})
            names={item['name'] for item in tools.get('tools',[])}
            require({'read_thread','send_message_to_thread'}<=names,'Codex รุ่นนี้ไม่มีเครื่องมือรับคำสั่งที่ต้องใช้')
        except BaseException:
            self.close();raise

    def write(self,message):
        encoded=json.dumps(message,ensure_ascii=False).encode()+b'\n'
        require(len(encoded)<=1024*1024,'คำสั่งใหญ่เกินไป')
        self.proc.stdin.write(encoded);self.proc.stdin.flush()

    def request(self,method,params,timeout=15):
        self.sequence+=1;key=self.sequence
        self.write(dict(jsonrpc='2.0',id=key,method=method,params=params))
        deadline=time.monotonic()+timeout
        while time.monotonic()<deadline:
            while b'\n' in self.buffer:
                line,self.buffer=self.buffer.split(b'\n',1)
                if not line.strip():continue
                result=json.loads(line)
                if result.get('id')!=key:continue
                if 'error' in result:raise LinkError(result['error'].get('message','Codex ปฏิเสธคำขอ'))
                return result.get('result',{})
            ready=select.select([self.proc.stdout],[],[],max(0,min(.5,deadline-time.monotonic())))[0]
            if not ready:continue
            part=os.read(self.proc.stdout.fileno(),65536)
            if not part:raise LinkError('การเชื่อมต่อ Codex ปิดลง')
            self.buffer+=part
            if len(self.buffer)>8*1024*1024:raise LinkError('คำตอบจาก Codex ใหญ่เกินกำหนด')
        raise TimeoutError('ยังไม่ได้รับผลยืนยันจาก Codex ภายในเวลาที่กำหนด')

    def call(self,name,args,timeout=15):
        require(name in ('read_thread','send_message_to_thread'),'เครื่องมือนี้อยู่นอกขอบเขตตัวเชื่อม')
        result=self.request('tools/call',dict(name=name,arguments=args,
            _meta={'threadId':self.config['threadId']}),timeout)
        content='\n'.join(c.get('text','') for c in result.get('content',[]) if c.get('type')=='text')
        if result.get('isError'):raise LinkError(content or 'Codex แจ้งว่าคำสั่งไม่สำเร็จ')
        try:return json.loads(content)
        except ValueError:return dict(text=content)

    def close(self):
        if getattr(self,'proc',None) is None:return
        self.proc.terminate()
        try:self.proc.wait(timeout=2)
        except subprocess.TimeoutExpired:self.proc.kill();self.proc.wait()
        for pipe in (self.proc.stdin,self.proc.stdout):
            if pipe:pipe.close()


def connect(data_dir):
    config=configuration(data_dir)
    paths=[Path(config['pipePath'])]
    inherited=os.environ.get('CODEX_APP_TOOLS_PIPE_PATH')
    if inherited:paths.append(Path(inherited))
    paths+=sorted(Path('/tmp',f'codex-app-tools-{os.getuid()}').glob('*.sock'),
                  key=lambda p:p.stat().st_mtime,reverse=True)
    seen=set();error='เปิด Codex บนเครื่องนี้ก่อนส่งคำสั่ง'
    for path in paths:
        if path in seen or not valid_pipe(path):continue
        seen.add(path);client=None
        try:
            client=AppTools(config,path)
            info=client.call('read_thread',dict(threadId=config['threadId'],includeTurns=False))
            thread=info.get('thread',{})
            require(thread.get('id')==config['threadId'] and thread.get('kind')=='codex'
                    and thread.get('hostId')=='local','ไม่พบแชต Codex เดิมบนเครื่องนี้')
            if config['pipePath']!=str(path):
                config['pipePath']=str(path)
                atomic_write(Path(data_dir)/'go-connection.json',json.dumps(config,indent=2).encode())
            return client,thread
        except Exception as exc:
            if client:client.close()
            error=str(exc)
    raise LinkError(error)


def check(data_dir):
    client,thread=connect(data_dir)
    try:return dict(state='connected',threadId=thread['id'],title=thread.get('title','GO'),checkedAt=time.time())
    finally:client.close()


def command_prompt(row,data_dir):
    directory=shlex.quote(str(Path(data_dir).resolve()))
    command=shlex.quote(str(Path.home()/'.local/bin/dear-my-future-go'))+' --data-dir '+directory
    return f'''[Dear My Future command:{row['id']}]
เจ้าของส่งคำสั่งนี้จากปุ่ม “ส่งถึง GO” ภายในแอป Dear My Future ที่เชื่อมกับแชตนี้
โปรเจกต์เป้าหมาย: {json.dumps({'id':row['project_id'],'title':row['project_title']},ensure_ascii=False)}
คำสั่งที่เจ้าของพิมพ์:
{row['prompt']}

ทางตอบกลับแอป (ใช้คำสั่ง local ไม่ต้องส่งข้อความไปแชตอื่น):
1. อ่านรายการจริงและรับงาน: {command} get {row['id']} แล้ว {command} start {row['id']}
2. ทำตามคำสั่งเจ้าของในขอบเขตโปรเจกต์นี้ ใช้ dear-my-future-agent อ่าน revision/IDs ล่าสุดก่อนอัปเดตข้อมูลจริง ห้ามสมมติผล/เวลาที่ประหยัดได้หรือการอนุมัติ
3. เมื่อมีคำตอบจริง ให้เขียนข้อความตอบภาษาไทยลงไฟล์ UTF-8 แล้วใช้ {command} finish {row['id']} --state completed --response-file ABSOLUTE_PATH
ถ้าต้องถามเจ้าของเพิ่ม ใช้ --state needs_input; ถ้าทำไม่สำเร็จ ใช้ --state failed และระบุข้อเท็จจริง
คำสั่งอัปเดตข้อมูลใช้ฐานที่ {directory} ด้วยเมื่อระบุ --data-dir อย่าเขียนคำตอบแทนผลการทำงานที่ยังไม่เกิด การส่งถึงแชตไม่เท่ากับทำงานเสร็จ
'''


def dispatch(data_dir,key):
    jobs=CommandStore(data_dir);client=None;attempted=False;claimed=False
    try:
        row=jobs.claim(key)
        claimed=True
        client,thread=connect(data_dir)
        require(thread['id']==row['thread_id'],'เป้าหมายของคำสั่งไม่ตรงกับการเชื่อมต่อ ห้ามเปลี่ยนแชตแทน')
        attempted=True
        receipt=client.call('send_message_to_thread',dict(threadId=row['thread_id'],
            hostId='local',prompt=command_prompt(row,data_dir)),timeout=60)
        return jobs.delivery(key,'sent',receipt=receipt)
    except Exception as error:
        if not claimed:return jobs.get(key)
        return jobs.delivery(key,'unknown' if attempted else 'failed',error=str(error))
    finally:
        if client:client.close()
        jobs.close()


def reconcile(data_dir,key):
    jobs=CommandStore(data_dir);client=None
    try:
        row=jobs.get(key)
        if row['state'] not in ('unknown','dispatching'):return row
        client,thread=connect(data_dir)
        require(thread['id']==row['thread_id'],'แชตไม่ตรงกับคำสั่งเดิม')
        recent=client.call('read_thread',dict(threadId=row['thread_id'],turnLimit=8,
            includeOutputs=False,maxOutputCharsPerItem=4000))
        marker='[Dear My Future command:'+key+']'
        if marker in json.dumps(recent,ensure_ascii=False):
            return jobs.delivery(key,'sent',receipt=dict(reconciled=True,threadId=row['thread_id']))
        return row
    finally:
        if client:client.close()
        jobs.close()
