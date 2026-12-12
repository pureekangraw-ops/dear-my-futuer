"""Bounded real native tracking flow on disposable data; no owner-window changes."""
import json,sys,tempfile,time,subprocess
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
from app import Desktop
from store import Store
from agent_api import Agent
from journal import read_progress
from gi.repository import GLib,Gtk
folder=tempfile.TemporaryDirectory(prefix='future-flow-');fixture=Path(folder.name)/'ต้นฉบับทดสอบ.txt';fixture.write_text('ไฟล์ต้นฉบับทดสอบ\n');db=Store(Path(folder.name)/'future.sqlite3')
Agent(db).apply(dict(requestId='seed',expectedRevision=0,actor='GO',operations=[dict(type='project.create',id='flow',title='โฟลวติดตามจริง',status='active'),dict(type='task.create',projectId='flow',id='task',title='งานที่ยังไม่เสร็จ')]))
db.close();app=Desktop(Path(folder.name));began=time.monotonic();stage=0;busy=False;failed=False;checks=[]
def go_note():
 reader=Store(Path(folder.name)/'future.sqlite3');revision=reader.load()['revision'];reader.close()
 req=dict(requestId='native-go-note',expectedRevision=revision,actor='GO',operations=[dict(type='progress.add',projectId='flow',taskId='task',text='โกทดสอบความคืบหน้าแล้ว')])
 out=subprocess.run([sys.executable,str(ROOT/'agent.py'),'--data-dir',folder.name,'apply'],input=json.dumps(req),text=True,capture_output=True,timeout=3)
 assert out.returncode==0,out.stdout
def choose_fixture():
 def wait_dialog():
  if not app.dialogs:return True
  dialog=next(iter(app.dialogs));dialog.set_filename(str(fixture))
  GLib.timeout_add(300,lambda:(dialog.emit('response',Gtk.ResponseType.ACCEPT),False)[1]);return False
 GLib.timeout_add(100,wait_dialog)
steps=[
 ('Sun shows active project without global activity feed',"document.documentElement.dataset.ready==='true'&&!!document.querySelector('.project-card')","if(document.body.innerText.includes('ก้าวเล็ก ๆ ล่าสุด'))throw Error('old feed visible');document.querySelector('.project-card').click()"),
 ('task opens its own progress form',"!!document.querySelector('[data-action=progressTask]')","document.querySelector('[data-action=progressTask]').click()"),
 ('owner draft remains while GO writes externally',"!!document.querySelector('#progress-form')","document.querySelector('#progress-form [name=text]').value='บิ๊กลงบันทึกความคืบหน้า';",go_note),
 ('external GO journal appears without discarding owner text',"Number(document.documentElement.dataset.revision)>=2&&document.querySelector('#progress-history')?.textContent.includes('โกทดสอบความคืบหน้าแล้ว')","if(document.querySelector('#progress-form [name=text]').value!=='บิ๊กลงบันทึกความคืบหน้า')throw Error('draft lost');document.querySelector('#progress-form').requestSubmit()"),
 ('owner and GO entries are visible with task association',"!document.querySelector('.modal')&&document.querySelector('#progress-history')?.textContent.includes('บิ๊กลงบันทึกความคืบหน้า')","const h=document.querySelector('#progress-history');if(!h.textContent.includes('โกทดสอบความคืบหน้าแล้ว')||!h.textContent.includes('งานที่ยังไม่เสร็จ'))throw Error('journal incomplete');document.querySelector('[data-action=moveMoon]').click()"),
 ('Moon movement asks for tracking phase',"!!document.querySelector('#move-form')","document.querySelector('#move-form [name=status]').value='developing';document.querySelector('#move-form').requestSubmit()"),
 ('movement reveals project in Moon as developing',"!document.querySelector('.modal')&&!!document.querySelector('.nav-item.selected[data-action=moon]')&&!!document.querySelector('.project-card')&&!document.body.classList.contains('saving')","if(!document.querySelector('.project-card').textContent.includes('กำลังพัฒนา'))throw Error('wrong state');document.querySelector('.project-card').click()"),
 ('unfinished task remains unfinished after moving',"!!document.querySelector('[data-task=task]')","if(document.querySelector('[data-task=task]').checked)throw Error('move completed task');document.querySelector('[data-action=moveSun]').click()"),
 ('return to Sun actually shows the project there',"!!document.querySelector('.nav-item.selected[data-action=sun]')&&!!document.querySelector('.project-card')&&!document.body.classList.contains('saving')","document.querySelector('[data-action=portfolio]').click()"),
 ('Dashboard includes all projects and pending work',"!!document.querySelector('.dashboard-table')","if(!document.body.innerText.includes('Dashboard')||!document.body.innerText.includes('งานย่อยคงค้าง'))throw Error('dashboard missing');returnValue=true;"),
 ('Dashboard opens project to set its type',"!!document.querySelector('.dashboard-table')","document.querySelector('[data-action=project][data-id=flow]').click()"),
 ('project editor opens type-specific tracking fields',"!!document.querySelector('[data-action=editProject]')","document.querySelector('[data-action=editProject]').click();const c=document.querySelector('#project-category');c.value='digital_product';c.dispatchEvent(new Event('change',{bubbles:true}));"),
 ('switching type preserves each type tracking draft',"!!document.querySelector('[name=track_deliverable]')","const d=document.querySelector('[name=track_deliverable]');d.value='ชุดพร้อมส่ง v2';d.dispatchEvent(new Event('input',{bubbles:true}));const c=document.querySelector('#project-category');c.value='software';c.dispatchEvent(new Event('change',{bubbles:true}));const v=document.querySelector('[name=track_version]');v.value='1.4';v.dispatchEvent(new Event('input',{bubbles:true}));c.value='digital_product';c.dispatchEvent(new Event('change',{bubbles:true}));if(document.querySelector('[name=track_deliverable]').value!=='ชุดพร้อมส่ง v2')throw Error('type draft lost');document.querySelector('#project-form').requestSubmit()"),
 ('digital project exposes its asset index',"!document.querySelector('.modal')&&!!document.querySelector('.asset-panel')&&!document.body.classList.contains('saving')","if(!document.querySelector('.type-tracking').textContent.includes('ชุดพร้อมส่ง v2'))throw Error('tracking lost');document.querySelector('[data-action=resourceNew]').click()"),
 ('local-file index captures version and asset stage',"!!document.querySelector('#resource-form')","const f=document.querySelector('#resource-form');f.querySelector('[name=label]').value='ดัชนีชุดส่งมอบ';f.querySelector('[name=assetVersion]').value='v2';f.querySelector('[name=assetStage]').value='ready';const k=document.querySelector('#resource-kind');k.value='path';k.dispatchEvent(new Event('change',{bubbles:true}));f.querySelector('[name=resourceValue]').value='/ไฟล์จริง/ชุดพร้อมส่ง.zip';f.requestSubmit()"),
 ('index is visible without moving the original file',"!document.querySelector('.modal')&&document.querySelector('.asset-panel')?.textContent.includes('/ไฟล์จริง/ชุดพร้อมส่ง.zip')","document.querySelector('[data-action=resourceNew]').click();document.querySelector('[data-action=resourceChoose]').click();",choose_fixture),
 ('real native file chooser attaches bytes',"document.querySelector('#resource-filename')?.textContent.includes('ต้นฉบับทดสอบ.txt')","const f=document.querySelector('#resource-form');f.querySelector('[name=assetVersion]').value='master-v1';f.requestSubmit()"),
 ('attached file and index retain metadata',"!document.querySelector('.modal')&&document.querySelector('.asset-panel')?.textContent.includes('ต้นฉบับทดสอบ.txt')","if(!document.querySelector('.asset-panel').textContent.includes('master-v1')||!document.querySelector('.asset-panel').textContent.includes('พร้อมส่ง'))throw Error('index metadata lost');const edits=document.querySelectorAll('[data-action=resourceEdit]');edits[edits.length-1].click()"),
 ('existing file version and stage can change without replacing its identity',"!!document.querySelector('#resource-form')&&document.querySelector('#resource-filename')?.textContent.includes('ต้นฉบับทดสอบ.txt')","const f=document.querySelector('#resource-form');f.querySelector('[name=assetVersion]').value='master-v2';f.querySelector('[name=assetStage]').value='ready';f.requestSubmit()"),
 ('edited asset keeps original attached file',"!document.querySelector('.modal')&&document.querySelector('.asset-panel')?.textContent.includes('master-v2')","document.querySelector('[data-action=portfolio]').click()"),
 ('Dashboard category filter separates software and digital projects',"!!document.querySelector('#category-filter')&&!!document.querySelector('.dashboard-table')","const c=document.querySelector('#category-filter');c.value='software';c.dispatchEvent(new Event('change',{bubbles:true}));if(document.querySelector('.dashboard-table'))throw Error('wrong category shown');document.querySelector('[data-action=clearFilter]').click();const cleared=document.querySelector('#category-filter');if(cleared.value!=='all'||!document.querySelector('.dashboard-table'))throw Error('category not cleared');cleared.value='digital_product';cleared.dispatchEvent(new Event('change',{bubbles:true}));if(!document.querySelector('.dashboard-table'))throw Error('digital project missing');"),
]
def finish():
 reader=Store(Path(folder.name)/'future.sqlite3');data=reader.load();p=data['data']['projects'][0]
 assert p['status']=='active' and p['tasks'][0]['done'] is False
 notes=read_progress(reader.db,'flow')['entries'];assert any(e['actor']=='คุณ' and e['taskId']=='task' and e['text']=='บิ๊กลงบันทึกความคืบหน้า' for e in notes)
 assert p['category']=='digital_product' and p['tracking']['version']=='1.4' and p['tracking']['deliverable']=='ชุดพร้อมส่ง v2'
 assert len(p['fields'])==2
 attached=next(f for f in p['fields'] if f['type']=='file');assert attached['assetVersion']=='master-v2' and attached['assetStage']=='ready';blob=reader.db.execute('SELECT content FROM attachment WHERE id=?',(attached['value']['id'],)).fetchone()[0];assert blob==fixture.read_bytes()
 backup=Path(folder.name)/'backup.json';reader.export_file(backup);assert json.loads(backup.read_text())['attachments'][0]['size']==len(blob)
 reader.close();(ROOT/'verification/native-flow-smoke.json').write_text(json.dumps(dict(checks=checks,revision=data['revision']),ensure_ascii=False,indent=2));print('PASS',len(checks),'tracking flow checks',flush=True);app.window.destroy();app.quit()
def poll():
 global stage,busy,failed
 if failed or stage>=len(steps):return False
 if time.monotonic()-began>75:print('FAIL timeout stage',stage,flush=True);failed=True;app.quit();return False
 if busy or app.window is None:return True
 busy=True
 label,condition,action=steps[stage][:3]
 def done(view,result,*_):
  global stage,busy,failed
  try:
   value=json.loads(view.evaluate_javascript_finish(result).to_string())
   if value.get('error'):raise AssertionError(value['error'])
   if value.get('ready'):
    if len(steps[stage])>3:steps[stage][3]()
    checks.append(label);print('PASS',stage,label,flush=True);stage+=1
    if stage==len(steps):GLib.timeout_add(300,lambda:(finish(),False)[1]);return
  except Exception as e:print('FAIL',str(e),flush=True);failed=True;app.quit()
  finally:busy=False
 script='JSON.stringify((()=>{try{let returnValue;if(!('+condition+'))return {ready:false};'+action+';return {ready:true};}catch(e){return {error:e.message};}})())'
 app.view.evaluate_javascript(script,-1,None,None,None,done,None);return True
GLib.timeout_add(300,poll)
app.run([sys.argv[0]]);folder.cleanup();sys.exit(1 if failed else 0)
