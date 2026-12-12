"""Produce real temporary-store API responses for the paired Octord integration check."""
import json,sys,tempfile
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from store import Store
from agent_api import Agent
from future_api import FutureAPI
requests=json.load(sys.stdin)
with tempfile.TemporaryDirectory(prefix='future-octord-contract-') as d:
 db=Store(Path(d)/'future.sqlite3');ops=[]
 for status in ['planning','active','review','paused','completed','tracking','developing']:
  ops.append(dict(type='project.create',id='p-'+status,title='ทดสอบ '+status,status=status))
  if status!='paused':
   ops.extend([dict(type='task.create',projectId='p-'+status,id='done-'+status,title='เสร็จแล้ว',done=True),dict(type='task.create',projectId='p-'+status,id='next-'+status,title='🌱' * 310)])
 ops.append(dict(type='project.update',projectId='p-active',patch={'tracking':{'environment':'https://faß.de/test'},'fields':[dict(id='zero-port',label='zero',type='url',value='https://example.com:0/test')]}))
 Agent(db).apply(dict(requestId='fixture',expectedRevision=0,actor='GO',operations=ops));saved=db.load()
 for p in saved['data']['projects']:p['updatedAt']='2020-01-01T00:00:00Z'
 db.save(saved['data'],saved['revision']);db.close();api=FutureAPI(d);before=api.store.load()
 try:
  responses=[api.call(r['tool'],r['arguments']) for r in requests]
  print(json.dumps(dict(responses=responses,projects=before["data"]["projects"],unchanged=before==api.store.load()),ensure_ascii=False))
 finally:api.close()
