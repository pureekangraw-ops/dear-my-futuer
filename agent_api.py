"""Deterministic local agent updates with atomic receipts and revision checks."""
import copy
import hashlib
import json
import uuid
from datetime import datetime, timezone

from store import ConflictError, ValidationError, identifier, number, require, text, validate

PROJECT_FIELDS = {'workflow','category','tracking','title','description','icon','status','lead','autonomy','hoursSaved','milestone','note','fields'}
PRODUCT_FIELDS = {'name','url','projectId','revenue','status'}
TASK_FIELDS = {'title','done','assignedTo'}
OPERATIONS = {
    'settings.update': {'required':['patch']},
    'project.delete': {'required':['projectId']},
    'task.delete': {'required':['projectId','taskId']},
    'product.delete': {'required':['productId']},
    'brief.set': {'required':['projectId','text']},
    'workflow.upsert': {'required':['projectId','id','title'],'optional':['note','status','position']},
    'workflow.delete': {'required':['projectId','stepId']},
    'field.upsert': {'required':['projectId','field']},
    'field.delete': {'required':['projectId','fieldId']},
    'project.create': {'required':['id','title'], 'optional':sorted(PROJECT_FIELDS - {'title'})},
    'project.update': {'required':['projectId','patch'], 'patchFields':sorted(PROJECT_FIELDS)},
    'progress.add': {'required':['projectId','text'], 'optional':['taskId']},
    'project.note': {'required':['projectId','text']},
    'project.report': {'required':['projectId']},
    'task.create': {'required':['projectId','id','title'], 'optional':['assignedTo','done']},
    'task.update': {'required':['projectId','taskId','patch'], 'patchFields':sorted(TASK_FIELDS)},
    'product.create': {'required':['id','name'], 'optional':sorted(PRODUCT_FIELDS - {'name'})},
    'product.update': {'required':['productId','patch'], 'patchFields':sorted(PRODUCT_FIELDS)}
}


def timestamp():
    return datetime.now(timezone.utc).isoformat()


def canonical(value):
    try:
        return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(',', ':'), allow_nan=False)
    except (TypeError, ValueError, RecursionError) as exc:
        raise ValidationError('คำสั่งต้องเป็น JSON ที่มีค่าถูกต้อง') from exc


def find(items, key, label):
    identifier(key)
    result = next((item for item in items if item['id'] == key), None)
    require(result is not None, 'ไม่พบ' + label + ': ' + key)
    return result


def catalog():
    return dict(schema='dear-my-future.agent.v1', transport='local-process-stdio',
                commands=['catalog','read','apply','receipt'], operations=OPERATIONS,
                request=dict(requestId='stable-unique-id',expectedRevision=0,actor='GO',
                             operations=[dict(type='project.create',id='my-project',title='งานที่เจ้าของขอ',lead='GO')]),
                rules=['Read current revision and exact IDs before editing.',
                       'Apply only owner-requested updates; attach actual results, never fabricated progress or hours.',
                       'If output is uncertain, read receipt(requestId) before retrying the same exact request.',
                       'Receipt means this local edit was applied, not that a task ran or the owner approved it.',
                       'Only owner-requested scoped CRUD. No model, credentials, database/history reset or cloud dispatch.'])


class Agent:
    def __init__(self, store):
        self.store = store

    def receipt(self, request_id):
        identifier(request_id)
        row = self.store.db.execute('SELECT result FROM agent_receipt WHERE request_id=?', (request_id,)).fetchone()
        return json.loads(row[0]) if row else None

    def read(self, project_id=None):
        loaded = self.store.load()
        if project_id:
            p = find(loaded['data']['projects'], project_id, 'โปรเจกต์')
            return dict(revision=loaded['revision'],project=p,
                        reports=[r for r in loaded['data']['reports'] if r['projectId'] == project_id],
                        events=[e for e in loaded['data']['events'] if e['projectId'] == project_id])
        return loaded

    def apply(self, request):
        require(isinstance(request, dict) and set(request) == {'requestId','expectedRevision','actor','operations'},
                'คำสั่งต้องมี requestId, expectedRevision, actor และ operations เท่านั้น')
        key = request['requestId']
        identifier(key)
        require(type(request['expectedRevision']) is int and request['expectedRevision'] >= 0)
        text(request['actor'], 80)
        require(bool(request['actor'].strip()))
        operations = request['operations']
        require(isinstance(operations, list) and 1 <= len(operations) <= 50, 'หนึ่งคำสั่งต้องมี 1–50 รายการ')
        digest = hashlib.sha256(canonical(request).encode()).hexdigest()
        with self.store.transaction():
            existing = self.store.db.execute('SELECT digest,result FROM agent_receipt WHERE request_id=?', (key,)).fetchone()
            if existing:
                require(existing[0] == digest, 'requestId นี้ใช้กับคำสั่งอื่นแล้ว กรุณาอ่านใบรับเดิม')
                return dict(json.loads(existing[1]), replayed=True)
            loaded = self.store.load()
            if loaded['revision'] != request['expectedRevision']:
                raise ConflictError('revision เปลี่ยนแล้ว อ่านข้อมูลล่าสุดก่อนสร้างคำสั่งใหม่')
            data = copy.deepcopy(loaded['data'])
            effects = []
            identities=dict(projects={p['id'] for p in loaded['data']['projects']},tasks={(p['id'],t['id']) for p in loaded['data']['projects'] for t in p['tasks']})
            for op in operations:
                effect, summary, project_id = self._operation(data, op, request['actor'],key,loaded['revision']+1,identities)
                effects.append(effect)
                data['events'].insert(0, dict(id=uuid.uuid4().hex, projectId=project_id,summary=summary,
                                             actor=request['actor'],requestId=key,createdAt=timestamp()))
                data['events'] = data['events'][:200]
            references = validate(data)
            self.store._check_files(references)
            self.store._write(data, request['expectedRevision'],request['actor'],key)
            receipt = dict(ok=True,schema='dear-my-future.agent-receipt.v1',requestId=key,status='APPLIED',
                           actor=request['actor'],revision=loaded['revision']+1,appliedAt=timestamp(),effects=effects,
                           documentSha256=hashlib.sha256(canonical(data).encode()).hexdigest())
            self.store.db.execute('INSERT INTO agent_receipt VALUES (?,?,?)', (key,digest,canonical(receipt)))
        return dict(receipt,replayed=False)

    def _operation(self, data, op, actor,request_id=None,revision=1,identities=None):
        identities=identities if identities is not None else dict(projects=set(),tasks=set())
        require(isinstance(op, dict) and op.get('type') in OPERATIONS, 'ไม่รองรับคำสั่งอัปเดตนี้')
        kind = op['type']
        schema = OPERATIONS[kind]
        allowed = {'type', *schema['required'], *schema.get('optional', [])}
        require(set(op) <= allowed and all(key in op for key in schema['required']), 'ฟิลด์ของคำสั่งไม่ตรงกับ catalog')
        project_id = op.get('projectId')
        if kind == 'project.create':
            identifier(op['id'])
            require(not any(p['id'] == op['id'] for p in data['projects']), 'มีรหัสโปรเจกต์นี้แล้ว')
            used=self.store.db.execute('SELECT 1 FROM progress_log WHERE project_id=? LIMIT 1',(op['id'],)).fetchone()
            require(op['id'] not in identities['projects'] and used is None and not any(r['projectId']==op['id'] for r in data['reports']),'รหัสโปรเจกต์นี้เคยใช้แล้ว กรุณาใช้รหัสใหม่')
            identities['projects'].add(op['id'])
            p = dict(id=op['id'],title=op['title'],description='',icon='sparkles',status='planning',lead='GO',
                     autonomy='copilot_50',workflow=[],category='general',tracking={},hoursSaved=0,milestone='',note='',tasks=[],fields=[],
                     createdAt=timestamp(),updatedAt=timestamp(),moonAt=None)
            p.update({key:copy.deepcopy(value) for key,value in op.items() if key in PROJECT_FIELDS})
            data['projects'].insert(0,p)
            return dict(type=kind,id=p['id']), 'สร้างโปรเจกต์ '+str(p['title']), p['id']
        if kind=='settings.update':
            self._patch(data['settings'],op['patch'],{'name','goalHours','hourlyRate','futurePurpose'})
            return dict(type=kind,id='settings'), 'อัปเดตเป้าหมายและการตั้งค่าในแอป', None
        if kind=='project.delete':
            removed=find(data['projects'],project_id,'โปรเจกต์')
            data['projects'].remove(removed)
            for product in data['products']:
                if product['projectId']==project_id:product['projectId']=None
            return dict(type=kind,id=project_id,projectId=project_id),'ลบโปรเจกต์ '+removed['title'],project_id
        if kind=='product.delete':
            product=find(data['products'],op['productId'],'ผลงาน');data['products'].remove(product)
            return dict(type=kind,id=product['id']),'ลบผลงาน '+product['name'],product['projectId']
        if kind.startswith('product.'):
            if kind == 'product.create':
                identifier(op['id'])
                require(not any(p['id'] == op['id'] for p in data['products']), 'มีรหัสผลงานนี้แล้ว')
                p = dict(id=op['id'],name=op['name'],url='',projectId=None,revenue=0,status='draft')
                p.update({k:copy.deepcopy(v) for k,v in op.items() if k in PRODUCT_FIELDS})
                data['products'].append(p)
            else:
                p = find(data['products'],op['productId'],'ผลงาน')
                self._patch(p,op['patch'],PRODUCT_FIELDS)
            return dict(type=kind,id=p['id']), 'อัปเดตผลงาน '+str(p['name']), p['projectId']
        p = find(data['projects'],project_id,'โปรเจกต์')
        p['updatedAt'] = timestamp()
        if kind=='brief.set':
            text(op['text']);p['note']=op['text'];summary,entity_id='แก้ไขบรีฟ '+p['title'],p['id']
        elif kind=='task.delete':
            task=find(p['tasks'],op['taskId'],'งานย่อย');p['tasks'].remove(task)
            summary,entity_id='ลบงานย่อย '+task['title'],task['id']
        elif kind=='field.upsert':
            field=copy.deepcopy(op['field']);require(isinstance(field,dict) and set(field)<={'id','label','type','value','options','assetIndex','assetVersion','assetStage'},'ชื่อฟิลด์ไม่ตรงกับ schema');identifier(field.get('id'))
            existing=next((i for i,f in enumerate(p['fields']) if f['id']==field['id']),None)
            if existing is None:p['fields'].append(field)
            else:p['fields'][existing]={**p['fields'][existing],**field}
            summary,entity_id='อัปเดตข้อมูลประกอบ '+str(field.get('label','')),field['id']
        elif kind=='field.delete':
            field=find(p['fields'],op['fieldId'],'ข้อมูลประกอบ');p['fields'].remove(field)
            summary,entity_id='ลบข้อมูลประกอบ '+field['label'],field['id']
        elif kind=='workflow.upsert':
            identifier(op['id']);steps=p.setdefault('workflow',[])
            existing=next((i for i,step in enumerate(steps) if step['id']==op['id']),None)
            step=steps.pop(existing) if existing is not None else dict(id=op['id'],title='',note='',status='planned')
            for key in ('title','note','status'):
                if key in op:step[key]=copy.deepcopy(op[key])
            position=op.get('position',existing if existing is not None else len(steps))
            require(type(position) is int and 0<=position<=len(steps),'ลำดับขั้นตอนไม่ถูกต้อง')
            steps.insert(position,step);summary,entity_id='อัปเดตเส้นทางงาน '+str(step['title']),step['id']
        elif kind=='workflow.delete':
            step=find(p.get('workflow',[]),op['stepId'],'ขั้นตอน');p['workflow'].remove(step)
            summary,entity_id='ลบขั้นตอน '+step['title'],step['id']
        elif kind == 'progress.add':
            if op.get('taskId') is not None:find(p['tasks'],op['taskId'],'งานย่อย')
            from journal import append_progress
            entry=append_progress(self.store.db,p,op['text'],actor,revision,request_id,op.get('taskId'))
            summary,entity_id='บันทึกความคืบหน้า '+p['title'],entry['id']
        elif kind == 'project.update':
            patch=copy.deepcopy(op['patch'])
            if isinstance(patch,dict) and 'tracking' in patch:
                require(isinstance(patch['tracking'],dict),'ข้อมูลติดตามต้องเป็นช่องข้อมูล')
                patch['tracking']={**p.get('tracking',{}),**patch['tracking']}
            self._patch(p,patch,PROJECT_FIELDS)
            summary, entity_id = 'อัปเดตโปรเจกต์ '+str(p['title']), p['id']
        elif kind == 'project.note':
            text(op['text'])
            require(bool(op['text'].strip()))
            p['note'] = (p['note']+'\n\n' if p['note'] else '') + op['text']
            summary, entity_id = 'เพิ่มบันทึกใน '+str(p['title']), p['id']
        elif kind == 'project.report':
            done = sum(t['done'] for t in p['tasks'])
            percent = int(done / len(p['tasks']) * 100 + .5) if p['tasks'] else 0
            report = dict(id=uuid.uuid4().hex,projectId=p['id'],title=p['title'],hoursSaved=p['hoursSaved'],
                          progress=percent,note=p['note'],createdAt=timestamp(),actor=actor)
            data['reports'].append(report)
            p['moonAt'] = report['createdAt']
            summary, entity_id = 'ส่งรายงาน '+str(p['title'])+' ไป Moon', report['id']
        elif kind == 'task.create':
            identifier(op['id'])
            require(not any(t['id'] == op['id'] for t in p['tasks']), 'มีรหัสงานย่อยนี้แล้ว')
            used=self.store.db.execute('SELECT 1 FROM progress_log WHERE project_id=? AND task_id=? LIMIT 1',(p['id'],op['id'])).fetchone()
            require((p['id'],op['id']) not in identities['tasks'] and used is None,'รหัสงานย่อยนี้เคยใช้แล้ว กรุณาใช้รหัสใหม่')
            identities['tasks'].add((p['id'],op['id']))
            task = dict(id=op['id'],title=op['title'],done=op.get('done',False),assignedTo=op.get('assignedTo','founder'))
            p['tasks'].append(task)
            summary, entity_id = 'เพิ่มงานย่อย: '+str(task['title']), task['id']
        else:
            task = find(p['tasks'],op['taskId'],'งานย่อย')
            self._patch(task,op['patch'],TASK_FIELDS)
            summary, entity_id = ('ทำสำเร็จ: ' if task['done'] else 'อัปเดตงานย่อย: ')+str(task['title']), task['id']
        return dict(type=kind,id=entity_id,projectId=p['id']), summary, p['id']

    @staticmethod
    def _patch(target, patch, allowed):
        require(isinstance(patch, dict) and 1 <= len(patch) and set(patch) <= allowed, 'ฟิลด์ patch ไม่ตรงกับ catalog')
        target.update(copy.deepcopy(patch))
