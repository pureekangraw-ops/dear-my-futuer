"""One bounded local native preview check. Disposable data, no external navigation."""
import hashlib,json,sys,tempfile,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
from app import Desktop
from store import Store
from agent_api import Agent
from gi.repository import GLib,WebKit2,Gio,Gdk
out=ROOT/'verification/local-project-board-20261127';out.mkdir(exist_ok=True)
folder=tempfile.TemporaryDirectory(prefix='future-board-');store=Store(Path(folder.name)/'future.sqlite3');statuses=['planning','active','review','paused','completed','tracking','developing'];ops=[]
for i,status in enumerate(statuses):
 ops.append(dict(type='project.create',id='board-'+status,title='ทดสอบบอร์ด '+status,status=status))
 ops.append(dict(type='task.create',projectId='board-'+status,id='next-'+status,title='งานถัดไป '+status))
ops.append(dict(type='project.update',projectId='board-active',patch=dict(category='software',tracking={'environment':'https://example.com/future-board-test'})))
Agent(store).apply(dict(requestId='board-fixture',expectedRevision=0,actor='GO',operations=ops));before=store.load();store.close();app=Desktop(Path(folder.name));start=time.monotonic();busy=False;stage=0;checks=[];error=None;opened=[]
original_open=Gio.AppInfo.launch_default_for_uri
Gio.AppInfo.launch_default_for_uri=lambda uri,context:opened.append(uri) or True
scripts=[
"document.querySelector('[data-action=portfolio]').click();'dashboard'",
"document.querySelector('[data-action=projectView][data-view=board]').click();'board'",
"JSON.stringify({ids:[...document.querySelectorAll('.kanban-card')].map(c=>c.dataset.id).sort(),columns:[...document.querySelectorAll('[data-board-column]')].map(c=>[c.dataset.boardColumn,c.querySelectorAll('.kanban-card').length]),pressed:document.querySelector('[data-view=board]').getAttribute('aria-pressed')})",
"document.querySelector('[data-action=projectView][data-view=list]').click();JSON.stringify([...document.querySelectorAll('.table-project')].map(c=>c.dataset.id).sort())",
"document.querySelector('[data-action=projectView][data-view=board]').click();document.querySelector('.kanban-card[data-id=board-active]').click();document.querySelector('h1').textContent",
"document.querySelector('.project-links [data-action=openUrl]').click();'link clicked'",
"document.querySelector('.back-link').click();JSON.stringify({ids:[...document.querySelectorAll('.kanban-card')].map(c=>c.dataset.id).sort(),pressed:document.querySelector('[data-view=board]').getAttribute('aria-pressed')})",
]
for status in statuses:
 scripts.extend([f"document.querySelector('.kanban-card[data-id=board-{status}]').click();document.querySelector('h1').textContent","document.querySelector('.back-link').click();'back'"])
scripts += ["document.querySelector('[data-action=sun]').click();JSON.stringify([...document.querySelectorAll('.kanban-card')].map(c=>c.dataset.id).sort())","document.querySelector('[data-action=moon]').click();JSON.stringify([...document.querySelectorAll('.kanban-card')].map(c=>c.dataset.id).sort())","document.querySelector('[data-action=portfolio]').click();'all'"]
def stop(message):
 global error
 error=message;print('FAIL:',message,flush=True);app.quit()
def evaluated(view,result,*_):
 global busy,stage
 try:
  value=view.evaluate_javascript_finish(result).to_string()
  if value=='not-ready':busy=False;return
  checks.append(value);stage+=1
  if stage==len(scripts):
   current=app.store.load();assert current==before,'Navigation changed stored data';assert opened==['https://example.com/future-board-test'];expected=sorted('board-'+s for s in statuses);board=json.loads(checks[2]);assert board['ids']==expected and dict(board['columns'])=={'active':2,'testing':0,'waiting':2,'other':3};assert board['pressed']=='true';assert json.loads(checks[3])==expected;back=json.loads(checks[6]);assert back['ids']==expected and back['pressed']=='true'
   for i,status in enumerate(statuses):assert checks[7+i*2]=='ทดสอบบอร์ด '+status
   assert len(json.loads(checks[-3]))==3 and len(json.loads(checks[-2]))==4
   report=dict(result='PASS',synthetic_projects=7,statuses=statuses,columns=dict(board['columns']),list_board_ids_match=True,all_cards_opened=True,back_returns_to_board=True,sun_count=3,moon_count=4,document_unchanged=True,link_forwarded_to_native_opener=opened[0],external_browser_opened=False,elapsed_seconds=round(time.monotonic()-start,2));(out/'NATIVE-SYNTHETIC.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps(report,ensure_ascii=False),flush=True);GLib.timeout_add(350,capture_window);return
 except Exception as exc:stop(str(exc))
 busy=False
def capture_window():
 try:
  width,height=app.window.get_size();image=Gdk.pixbuf_get_from_window(app.window.get_window(),0,0,width,height);assert image is not None;image.savev(str(out/'native-board.png'),'png',[],[]);app.quit()
 except Exception as exc:stop(str(exc))
 return False
def poll():
 global busy
 if time.monotonic()-start>50:stop('50-second bounded check timed out');return False
 if app.window and not busy:
  busy=True;prefix,_,last=scripts[stage].rpartition(';');code="document.documentElement.dataset.ready==='true'?(()=>{"+prefix+";return "+last+"})():'not-ready'";app.view.evaluate_javascript(code,-1,None,None,None,evaluated,None)
 return True
GLib.timeout_add(300,poll);app.run(['native-board']);Gio.AppInfo.launch_default_for_uri=original_open;folder.cleanup()
if error:raise SystemExit(error)
