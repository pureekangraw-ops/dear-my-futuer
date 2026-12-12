"""Append-only progress history, separate from the bounded recent-events document."""
import json
import uuid
from datetime import datetime,timezone
from store import require,identifier,text

STATUSES=('planning','active','paused','completed','tracking','developing','review')
def area(status):return 'moon' if status in ('completed','tracking','developing','review') else 'sun'

def validate_entry(entry):
 require(isinstance(entry,dict) and set(entry)=={'id','projectId','taskId','text','status','actor','createdAt','revision','requestId','kind'})
 for k in ('id','projectId'):identifier(entry[k])
 for k in ('taskId','requestId'):
  if entry[k] is not None:identifier(entry[k])
 text(entry['text']);require(bool(entry['text'].strip()));text(entry['actor'],80);require(bool(entry['actor'].strip()))
 require(entry['status'] in STATUSES and entry['kind'] in ('update','change'))
 require(type(entry['revision']) is int and entry['revision']>=1)
 text(entry['createdAt'],60)
 date=datetime.fromisoformat(entry['createdAt']);require(date.tzinfo is not None)
 return date.timestamp()

def insert_entry(db,entry):
 stamp=validate_entry(entry);body=json.dumps(entry,ensure_ascii=False,sort_keys=True,allow_nan=False)
 existing=db.execute('SELECT body FROM progress_log WHERE id=?',(entry['id'],)).fetchone()
 require(existing is None or existing[0]==body,'รหัสประวัติชนกับข้อมูลเดิม')
 db.execute('INSERT OR IGNORE INTO progress_log (id,project_id,task_id,created_at,body) VALUES (?,?,?,?,?)',(entry['id'],entry['projectId'],entry['taskId'],stamp,body))

def append_progress(db,project,text_value,actor,revision,request_id=None,task_id=None,kind='update'):
 entry=dict(id=uuid.uuid4().hex,projectId=project['id'],taskId=task_id,text=text_value,status=project['status'],actor=actor,
  createdAt=datetime.now(timezone.utc).isoformat(),revision=revision,requestId=request_id,kind=kind)
 insert_entry(db,entry);return entry

def read_progress(db,project_id,limit=30,offset=0,task_id=None):
 identifier(project_id);require(type(limit) is int and 1<=limit<=100 and type(offset) is int and 0<=offset<=1000000000)
 where='project_id=?';values=[project_id]
 if task_id is not None:identifier(task_id);where+=' AND task_id=?';values.append(task_id)
 total=db.execute('SELECT count(*) FROM progress_log WHERE '+where,values).fetchone()[0]
 rows=db.execute('SELECT body FROM progress_log WHERE '+where+' ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?',[*values,limit,offset]).fetchall()
 return dict(entries=[json.loads(r[0]) for r in rows],total=total,next_offset=offset+limit if offset+limit<total else None)

def record_changes(db,old,new,revision,actor,request_id=None):
 before={p['id']:p for p in old['projects']}
 labels={'workflow':'เส้นทางการทำงาน','category':'ประเภทงาน','tracking':'ข้อมูลติดตามเฉพาะกลุ่ม','title':'ชื่อ','description':'รายละเอียด','icon':'ไอคอน','status':'สถานะ','lead':'ผู้รับผิดชอบ','autonomy':'รูปแบบร่วมงาน','hoursSaved':'เวลาที่บันทึก','milestone':'ขั้นถัดไป','note':'บันทึก','fields':'ข้อมูลเพิ่มเติม','moonAt':'รายงาน'}
 names={'planning':'วางแผน','active':'กำลังทำ','paused':'พัก','completed':'เสร็จแล้ว','tracking':'ติดตามผล','developing':'กำลังพัฒนา','review':'ติดตามผล'}
 for p in new['projects']:
  previous=before.get(p['id'])
  changed=[k for k in labels if previous and previous.get(k)!=p.get(k)]
  if previous is None or changed:
   summary='สร้างโปรเจกต์ '+p['title'] if previous is None else 'ปรับข้อมูล: '+', '.join(labels[k] for k in changed)
   if 'status' in changed:summary+=' · '+names[previous['status']]+' → '+names[p['status']]+' ('+('Moon' if area(p['status'])=='moon' else 'Sun')+')'
   append_progress(db,p,summary,actor,revision,request_id,None,'change')
  old_tasks={t['id']:t for t in previous['tasks']} if previous else {}
  new_tasks={t['id']:t for t in p['tasks']}
  for task_id in dict.fromkeys([*old_tasks,*new_tasks]):
   old_task=old_tasks.get(task_id);task=new_tasks.get(task_id)
   if old_task==task:continue
   if task is None:summary='ลบงานย่อย: '+old_task['title']
   elif old_task is None:summary='เพิ่มงานย่อย: '+task['title']
   elif old_task['done']!=task['done']:summary=('ทำเสร็จ: ' if task['done'] else 'กลับมาทำต่อ: ')+task['title']
   else:summary='แก้งานย่อย: '+task['title']
   append_progress(db,p,summary,actor,revision,request_id,task_id,'change')

 # Removed project histories remain readable by original project ID.
 for project_id,p in before.items():
  if not any(current['id']==project_id for current in new['projects']):append_progress(db,p,'ลบโปรเจกต์ '+p['title']+' · เก็บประวัติและรายงานเดิมไว้',actor,revision,request_id,None,'change')
