"""Read-only board projections over existing projects; never persist inferred states."""
from datetime import datetime,timezone
import re,time
from urllib.parse import urlsplit,urlunsplit,quote
from journal import area

COLUMNS=('active','testing','waiting','other')
def column(project):
 status=project.get('status')
 return 'active' if status in ('active','developing') else 'waiting' if status in ('tracking','review') else 'other'

def next_work(project):
 text=project.get('milestone','').strip();task=None;source='milestone'
 if not text:
  task=next((t for t in project.get('tasks',[]) if not t['done']),None)
  text=task['title'] if task else 'ยังไม่ได้กำหนดงานถัดไป';source='task' if task else 'unset'
 return dict(source=source,text=text[:300],truncated=len(text)>300,task_id=task['id'] if task else None)

def links(project):
 candidates=[dict(label='ลิงก์ทดสอบ / ใช้งาน',value=project.get('tracking',{}).get('environment'))]
 candidates.extend(f for f in project.get('fields',[]) if f.get('type')=='url')
 result=[];seen=set()
 for item in candidates:
  value=item.get('value')
  if not isinstance(value,str):continue
  value=value.strip()
  try:
   parsed=urlsplit(value);host=parsed.hostname
   if parsed.scheme not in ('http','https') or not host or '@' in parsed.netloc or any(ord(c)<32 or ord(c)==127 for c in value) or any(c.isspace() for c in host):continue
   port=parsed.port;host=host.lower() # Keep Unicode host identity; Python IDNA 2003 can change ß to ss.
   if ':' in host:host='['+host+']'
   netloc=host+(':'+str(port) if port is not None and (parsed.scheme,port) not in [('http',80),('https',443)] else '')
   url=urlunsplit((parsed.scheme,netloc,quote(parsed.path or '/',safe="/%:@!$&'()*+,;=-._~"),quote(parsed.query,safe="%/?@:!$&'()*+,;=-._~"),quote(parsed.fragment,safe="%/?@:!$&'()*+,;=-._~")))
  except (ValueError,UnicodeError):continue
  if url in seen:continue
  seen.add(url);result.append(dict(label=item.get('label') or 'ลิงก์โปรเจกต์',url=url))
 return result

def updated_seconds(project):
 try:
  value=datetime.fromisoformat(project.get('updatedAt','').replace('Z','+00:00'))
  return value.replace(tzinfo=timezone.utc).timestamp() if value.tzinfo is None else value.timestamp()
 except (ValueError,TypeError,OverflowError):return None

def update_age(project,now=None):
 stamp=updated_seconds(project);now=time.time() if now is None else now
 return int((now-stamp)//86400) if stamp is not None and stamp<=now else None

def metadata(project,include_links=False,now=None):
 urls=links(project);result=dict(board_column=column(project),next_work=next_work(project),has_links=bool(urls),link_count=len(urls),days_since_update=update_age(project,now))
 if include_links:result['links']=urls
 return result

def name_key(project):
 # Portable natural Unicode order; does not depend on the bridge host locale.
 return [(1,int(part)) if part.isdecimal() else (0,part) for part in re.split(r'(\d+)',project['title'].casefold())]

def select_projects(projects,args,now=None):
 now=time.time() if now is None else now;term=args.get('query','').strip().casefold();result=[]
 for p in projects:
  status=args.get('status')
  if status and p['status']!=status and not (args.get('status_match','compatible')=='compatible' and status=='tracking' and p['status']=='review'):continue
  if args.get('area','all')!='all' and area(p['status'])!=args['area']:continue
  if args.get('category') and p.get('category','general')!=args['category']:continue
  if term and not any(term in str(p.get(k,'')).casefold() for k in ('title','description','lead','milestone')):continue
  if args.get('board_column','all')!='all' and column(p)!=args['board_column']:continue
  quick=args.get('quick_filter','all')
  if quick=='links' and not links(p):continue
  if quick=='no-next' and next_work(p)['source']!='unset':continue
  age=update_age(p,now)
  if quick=='stale' and not (p['status'] in ('tracking','review') and age is not None and age>7):continue
  result.append(p)
 sort=args.get('sort','stored')
 if sort=='name':result.sort(key=name_key)
 elif sort=='status':result.sort(key=lambda p:(p['status'],name_key(p)))
 elif sort=='updated':result.sort(key=lambda p:(-(updated_seconds(p) or 0),name_key(p)))
 return result
