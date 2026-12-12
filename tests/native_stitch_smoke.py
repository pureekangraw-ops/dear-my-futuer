"""Bounded GTK/WebKit interaction check; synthetic store and intercepted URL opener."""
import json,sys,tempfile,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];sys.path.insert(0,str(ROOT))
from app import Desktop
from store import Store
from agent_api import Agent
from gi.repository import GLib,Gio,Gdk
out=ROOT/'verification/stitch-refresh-20261128';out.mkdir(exist_ok=True)
folder=tempfile.TemporaryDirectory(prefix='future-stitch-');store=Store(Path(folder.name)/'future.sqlite3')
statuses=['planning','active','review','paused','completed','tracking','developing'];ops=[]
for status in statuses:
 ops.append(dict(type='project.create',id='board-'+status,title='ทดสอบบอร์ด '+status,status=status))
 if status!='paused':ops.append(dict(type='task.create',projectId='board-'+status,id='next-'+status,title='งานถัดไป '+status))
ops.append(dict(type='project.update',projectId='board-active',patch=dict(category='software',tracking={'environment':'https://example.com/future-board-test'})))
Agent(store).apply(dict(requestId='stitch-fixture',expectedRevision=0,actor='GO',operations=ops))
saved=store.load()
for p in saved['data']['projects']:p['updatedAt']='2026-11-01T00:00:00Z'
store.save(saved['data'],saved['revision']);before=store.load();store.close()
app=Desktop(Path(folder.name));start=time.monotonic();busy=False;stage=0;error=None;checks=[];opened=[]
original_open=Gio.AppInfo.launch_default_for_uri;Gio.AppInfo.launch_default_for_uri=lambda uri,context:opened.append(uri) or True
steps=[]
def step(label,code,expect=None,shot=None,width=None):steps.append((label,code,expect,shot,width))
ids="[...document.querySelectorAll('.kanban-card')].map(c=>c.dataset.id).sort()"
listids="[...document.querySelectorAll('.table-project')].map(c=>c.dataset.id).sort()"
click=lambda selector:f"document.querySelector({json.dumps(selector)}).click();"
change=lambda selector,value:f"document.querySelector({json.dumps(selector)}).value={json.dumps(value)};document.querySelector({json.dumps(selector)}).dispatchEvent(new Event('change',{{bubbles:true}}));"
step('dashboard list',click('[data-action=portfolio]')+'return '+listids,sorted('board-'+s for s in statuses),'native-list.png')
step('header live revision',"return document.querySelector('.revision-pill').textContent.trim()",'rev '+str(before['revision']))
step('board columns',click('[data-view=board]')+"return Object.fromEntries([...document.querySelectorAll('[data-board-column]')].map(c=>[c.dataset.boardColumn,c.querySelectorAll('.kanban-card').length]))",dict(active=2,testing=0,waiting=2,other=3),'native-board.png')
step('raw badges',"return [...document.querySelectorAll('.kanban-card .badge code')].map(c=>c.textContent).sort()",sorted(statuses))
step('link filter',click('[data-quick=links]')+'return '+ids,['board-active'])
step('detail',click('.kanban-card')+"return document.querySelector('h1').textContent",'ทดสอบบอร์ด active','native-detail.png')
step('open link',click('.project-links [data-action=openUrl]')+"return true",True)
step('back preserves filter',click('.back-link')+"return {ids:"+ids+",selected:document.querySelector('[data-quick=links]').getAttribute('aria-pressed')}",{'ids':['board-active'],'selected':'true'})
step('stale filter',click('[data-quick=stale]')+"return {ids:"+ids+",note:!document.querySelector('#stale-filter-note').hidden}",{'ids':['board-review','board-tracking'],'note':True})
step('missing next',click('[data-quick=no-next]')+'return '+ids,['board-paused'])
step('clear filters',click('[data-action=clearFilter]')+'return '+ids,sorted('board-'+s for s in statuses))
step('scope filter',change('#scope-filter','moon')+'return '+ids,['board-completed','board-developing','board-review','board-tracking'])
step('legacy raw status',change('#project-filter','review')+'return '+ids,['board-review'])
step('clear scope',click('[data-action=clearFilter]')+'return '+ids,sorted('board-'+s for s in statuses))
step('category',change('#category-filter','software')+'return '+ids,['board-active'])
step('clear category',click('[data-action=clearFilter]')+'return true',True)
step('search',"document.querySelector('#project-search').value='paused';document.querySelector('#project-search').dispatchEvent(new Event('input',{bubbles:true}));return "+ids,['board-paused'])
step('sort with search',change('#project-sort','name')+'return '+ids,['board-paused'])
step('search persists across views',click('[data-view=list]')+'return '+listids,['board-paused'])
step('clear and board',click('[data-action=clearFilter]')+click('[data-view=board]')+'return true',True)
for status in statuses:
 step('open '+status,click('.kanban-card[data-id=board-'+status+']')+"return document.querySelector('h1').textContent",'ทดสอบบอร์ด '+status)
 step('return '+status,click('.back-link')+'return '+ids,sorted('board-'+s for s in statuses))
step('Sun',click('[data-action=sun]')+'return '+ids,['board-active','board-paused','board-planning'],'native-sun.png')
step('Moon',click('[data-action=moon]')+'return '+ids,['board-completed','board-developing','board-review','board-tracking'],'native-moon.png')
step('settings reachable',click('[data-action=settings]')+"return !!document.querySelector('.modal')",True)
step('close settings',click('[data-action=close]')+'return true',True)
step('purpose reachable',click('[data-action=purposeEdit]')+"return !!document.querySelector('.modal')",True)
step('close purpose',click('[data-action=close]')+click('[data-action=portfolio]')+'return true',True)
step('narrow window',"return true",True,None,740)
step('narrow contained overflow',"return {header:document.querySelector('.stitch-header').getBoundingClientRect().right<=innerWidth+1,body:document.body.scrollWidth<=innerWidth+1,board:document.querySelector('.project-kanban').scrollWidth>document.querySelector('.project-kanban').clientWidth}",{'header':True,'body':True,'board':True},'native-board-740.png')

def stop(message):
 global error
 error=message;print('FAIL: '+message,flush=True);app.quit()
def next_stage(shot,width):
 global stage,busy
 try:
  if shot:
   w,h=app.window.get_size();pix=Gdk.pixbuf_get_from_window(app.window.get_window(),0,0,w,h);assert pix;pix.savev(str(out/shot),'png',[],[])
  if width:app.window.resize(width,840)
  stage+=1;busy=False
  if stage==len(steps):
   assert app.store.load()==before,'Navigation changed stored document'
   assert opened==['https://example.com/future-board-test'],opened
   report={'result':'PASS','checks':checks,'synthetic_projects':len(statuses),'document_unchanged':True,'native_url_opener_intercepted':True,'external_browser_opened':False,'widths':[1240,740],'elapsed_seconds':round(time.monotonic()-start,2)}
   (out/'NATIVE-SYNTHETIC.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps(report,ensure_ascii=False),flush=True);app.quit()
 except Exception as exc:stop(str(exc))
 return False
def evaluated(view,result,*_):
 try:
  value=view.evaluate_javascript_finish(result).to_string()
  if value=='not-ready':
   global busy
   busy=False;return
  label,_,expected,shot,width=steps[stage];actual=json.loads(value)
  assert expected==actual,f'{label}: expected {expected!r}, got {actual!r}'
  checks.append(label);GLib.timeout_add(1000 if shot else 350 if width else 20,lambda:next_stage(shot,width))
 except Exception as exc:stop(str(exc))
def poll():
 global busy
 if time.monotonic()-start>55:stop('55-second bounded check timed out');return False
 if app.window and not busy and stage<len(steps):
  busy=True;code="document.documentElement.dataset.ready==='true'?JSON.stringify((()=>{"+steps[stage][1]+"})()):'not-ready'";app.view.evaluate_javascript(code,-1,None,None,None,evaluated,None)
 return True
GLib.timeout_add(250,poll);app.run(['native-stitch']);Gio.AppInfo.launch_default_for_uri=original_open;folder.cleanup()
if error:raise SystemExit(error)
