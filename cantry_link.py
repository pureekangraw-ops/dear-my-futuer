"""Local Unix-socket bridge between Dear My Future and CANTRY Worker."""
import http.client
import json
import os
import re
import socket
import stat
import uuid
from collections import OrderedDict
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode, urlsplit

from store import ValidationError, identifier, require, text

CANTRY_ORIGIN = 'http://127.0.0.1:43906'
DEFAULT_UI_URL = CANTRY_ORIGIN + '/cantry'
REPOSITORY_OWNER = 'pureekangraw-ops'
JOB_ID_RE = re.compile(r'^job-[a-f0-9]{32}$')
REPO_RE = re.compile(r'^(?:pureekangraw-ops/)?[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$')
HEX64_RE = re.compile(r'^[a-f0-9]{64}$')
SHA_RE = re.compile(r'[a-fA-F0-9]{40}')
LOOPBACK_AUTHORITY = re.compile(r'(?:localhost|127\.0\.0\.1|\[::1\])(?::[0-9]{1,5})?')
MAX_LINKS = 2000
_last_readings = OrderedDict()


class CantryUnavailableError(RuntimeError):
    pass


def _now():
    return datetime.now(timezone.utc).isoformat()


def default_socket_path():
    env_sock = os.environ.get('YCAS_SOCKET')
    if env_sock:
        return Path(env_sock)
    runtime_dir = os.environ.get('XDG_RUNTIME_DIR') or f'/run/user/{os.getuid()}'
    return Path(runtime_dir) / 'cantry-phase1-acceptance.sock'


class _UnixHTTPConnection(http.client.HTTPConnection):
    def __init__(self, socket_path, timeout=15):
        super().__init__('localhost', timeout=timeout)
        self._socket_path = str(socket_path)

    def connect(self):
        sock = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        sock.settimeout(self.timeout)
        sock.connect(self._socket_path)
        self.sock = sock


def _read_operator_token(socket_path):
    sock_path = Path(socket_path)
    try:
        sock_stat = os.lstat(sock_path)
        if not stat.S_ISSOCK(sock_stat.st_mode) or sock_stat.st_uid != os.getuid():
            raise CantryUnavailableError('CANTRY Worker socket unavailable')
        auth_path = Path(str(sock_path) + '.auth')
        fd = os.open(auth_path, os.O_RDONLY | os.O_NOFOLLOW)
        try:
            st = os.fstat(fd)
            if not stat.S_ISREG(st.st_mode) or st.st_uid != os.getuid() or (st.st_mode & 0o077) != 0 or st.st_size > 66:
                raise CantryUnavailableError('CANTRY operator token permission invalid')
            raw = os.read(fd, 67).decode('utf-8', errors='strict').strip()
        finally:
            os.close(fd)
    except UnicodeError as exc:
        raise CantryUnavailableError('Invalid CANTRY operator token') from exc
    except FileNotFoundError as exc:
        raise CantryUnavailableError('CANTRY Worker offline') from exc
    except OSError as exc:
        raise CantryUnavailableError('ไม่สามารถอ่าน socket หรือ token ของ CANTRY Worker ได้') from exc
    if not HEX64_RE.fullmatch(raw):
        raise CantryUnavailableError('Invalid CANTRY operator token')
    return raw


def _call_worker(socket_path, method, route, body=None, timeout=18):
    token = _read_operator_token(socket_path)
    path = '/api/v1/cantry/' + route.lstrip('/')
    headers = {'Accept': 'application/json', 'X-YCAS-Operator': token}
    payload = None
    if body is not None:
        payload = json.dumps(body, ensure_ascii=False).encode('utf-8')
        headers['Content-Type'] = 'application/json'
        headers['Content-Length'] = str(len(payload))
    conn = _UnixHTTPConnection(socket_path, timeout=timeout)
    try:
        conn.request(method, path, body=payload, headers=headers)
        resp = conn.getresponse()
        raw = resp.read(8 * 1024 * 1024)
    except (OSError, http.client.HTTPException) as exc:
        raise CantryUnavailableError('ไม่สามารถเชื่อมต่อ CANTRY Worker ได้') from exc
    finally:
        conn.close()
    try:
        return resp.status, json.loads(raw.decode('utf-8')) if raw else {}
    except ValueError as exc:
        if resp.status >= 400:
            return resp.status, {}
        raise CantryUnavailableError('CANTRY Worker ตอบกลับด้วย JSON ที่อ่านไม่ได้') from exc


def init_cantry_tables(db):
    db.executescript('''
      CREATE TABLE IF NOT EXISTS cantry_job_link (
        job_id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        task_id TEXT,
        repo TEXT NOT NULL,
        owner TEXT NOT NULL,
        lane TEXT NOT NULL,
        task_preview TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS cantry_link_project ON cantry_job_link(project_id, created_at DESC);
    ''')


def _row_to_link(row):
    return dict(
        jobId=row[0],
        projectId=row[1],
        taskId=row[2],
        repo=row[3],
        owner=row[4],
        lane=row[5],
        taskPreview=row[6],
        createdAt=row[7],
    )


def list_project_links(db, project_id=None):
    if project_id is not None:
        identifier(project_id)
        rows = db.execute(
            'SELECT job_id,project_id,task_id,repo,owner,lane,task_preview,created_at '
            'FROM cantry_job_link WHERE project_id=? ORDER BY created_at DESC, job_id DESC',
            (project_id,),
        ).fetchall()
    else:
        rows = db.execute(
            'SELECT job_id,project_id,task_id,repo,owner,lane,task_preview,created_at '
            'FROM cantry_job_link ORDER BY created_at DESC, job_id DESC'
        ).fetchall()
    return [_row_to_link(row) for row in rows]


def record_job_link(db, *, job_id, project_id, task_id, repo, owner, lane, task_preview):
    require(bool(JOB_ID_RE.fullmatch(job_id)), 'รหัสใบงาน CANTRY ไม่ถูกต้อง')
    identifier(project_id)
    if task_id is not None:
        identifier(task_id)
    now = _now()
    with db:
        db.execute(
            'INSERT INTO cantry_job_link (job_id,project_id,task_id,repo,owner,lane,task_preview,created_at) '
            'VALUES (?,?,?,?,?,?,?,?) '
            'ON CONFLICT(job_id) DO UPDATE SET '
            'project_id=excluded.project_id, task_id=excluded.task_id, repo=excluded.repo, '
            'owner=excluded.owner, lane=excluded.lane, task_preview=excluded.task_preview',
            (job_id, project_id, task_id, repo, owner, lane, task_preview[:200], now),
        )


def _normalize_repo(value):
    require(isinstance(value, str) and bool(REPO_RE.fullmatch(value.strip())) and not value.strip().lower().endswith('.git'),
            'ชื่อ Repository ไม่ถูกต้อง')
    clean = value.strip()
    return clean if '/' in clean else f'{REPOSITORY_OWNER}/{clean}'


def _object(value):
    return value if isinstance(value, dict) else {}


def _array(value):
    return value if isinstance(value, list) else []


def _field(value, limit=120):
    return (value.strip()[:limit] or None) if isinstance(value, str) else None


def _sha(*values):
    return next((v.lower() for v in values if isinstance(v, str) and SHA_RE.fullmatch(v)), None)


def _safe_url(value):
    if not isinstance(value, str) or len(value) > 2000 or re.search(r'[\x00-\x20\x7f\\]', value):
        return None
    try:
        parsed = urlsplit(value)
        authority = parsed.netloc.lower()
        if parsed.scheme == 'https' and authority == 'github.com':
            return parsed._replace(netloc=authority, path=parsed.path or '/').geturl()
        if parsed.scheme in ('http', 'https') and LOOPBACK_AUTHORITY.fullmatch(authority) and parsed.port != 0:
            origin = parsed.hostname
            if origin == '::1':
                origin = '[::1]'
            default_port = 80 if parsed.scheme == 'http' else 443
            if parsed.port not in (None, default_port):
                origin += f':{parsed.port}'
            return parsed._replace(netloc=origin, path=parsed.path or '/').geturl()
    except ValueError:
        return None
    return None


def _status_url(job_id, **params):
    return CANTRY_ORIGIN + '/api/v1/cantry/status?' + urlencode(dict(jobId=job_id, **params))


def _evidence_links(job, delivery, run, pr_url):
    job_id = job['id']
    links = []
    seen = {pr_url}

    def add(kind, url, label=None):
        if url and url not in seen:
            seen.add(url)
            links.append(dict(kind=kind, url=url, **({'label': label} if label else {})))

    log_url = _safe_url(run.get('logUrl')) or _safe_url(job.get('logUrl'))
    run_id = run.get('id')
    valid_run = isinstance(run_id, str) and bool(re.fullmatch(r'(?:exp|stg)-[a-f0-9]{12}', run_id))
    if not log_url and valid_run and run.get('logFile'):
        log_url = _status_url(job_id, details='experimentLog', experimentId=run_id)
    if not log_url:
        steps = [
            step for step in _array(job.get('steps'))
            if isinstance(step, dict) and step.get('log') and type(step.get('attempt')) is int
            and type(job.get('attempt')) is int and 1 <= step['attempt'] <= job['attempt']
            and isinstance(step.get('id'), str) and re.fullmatch(r'[a-z0-9_-]{1,64}', step['id'])
        ]
        if steps:
            step = max(reversed(steps), key=lambda s: (s['attempt'], _field(s.get('startedAt')) or ''))
            log_url = _status_url(job_id, attempt=step['attempt'], step=step['id'])
    add('Log', log_url)
    report_url = next((url for item in (run, job, delivery) if (url := _safe_url(item.get('reportUrl')))), None)
    add('Report', report_url or _status_url(job_id))
    for artifact in _array(run.get('artifacts'))[:20]:
        item = _object(artifact)
        name = _field(item.get('name'), 200)
        url = _safe_url(item.get('url'))
        if not url and valid_run and name and name == item.get('name') and item.get('file'):
            url = _status_url(job_id, details='artifact', experimentId=run_id, name=name)
        add('Artifact', url, name)
    return links


def _job_evidence(job, delivery, steps, pr_url):
    runs = _array(job.get('experiments'))
    run = _object(runs[-1]) if runs else {}
    runtime = _object(job.get('runtime'))
    targets = ('local', 'colab-cpu', 'colab-gpu')
    runtime_view = {
        key: value for key in ('sessionStatus', 'hardware')
        if (value := _field(runtime.get(key)))
    }
    if runtime.get('target') in targets:
        runtime_view['target'] = runtime['target']
    if run.get('runtimeUsed') in targets:
        runtime_view['lastRunUsed'] = run['runtimeUsed']

    execution = _field(job.get('testExecution'))
    run_status = _field(run.get('status'))
    if not execution and run_status:
        execution = 'Run: ' + run_status
        stages = (_object(stage) for stage in _array(run.get('stages')))
        test_stage = next((stage for stage in stages if stage.get('id') == 'test'), {})
        if test_state := _field(test_stage.get('state')):
            execution += ' · Test: ' + test_state
    if not execution:
        checks = [f"{s['label']}: {s['state']}" for s in steps if s['id'] in ('build', 'chromium', 'test')]
        execution = ' · '.join(checks) or None

    return dict(
        runtime=runtime_view or None,
        sourceSha=_sha(job.get('sourceSha'), delivery.get('sha'), job.get('baseCommit')),
        testedSha=_sha(job.get('testedSha'), run.get('verifiedSha') if run_status == 'completed' else None, delivery.get('verifiedSha')),
        testExecution=execution,
        acceptanceStatus=_field(job.get('acceptanceStatus')),
        evidenceLinks=_evidence_links(job, delivery, run, pr_url),
    )


def _project_job(job, link=None):
    if not isinstance(job, dict) or not isinstance(job.get('id'), str) or not JOB_ID_RE.fullmatch(job['id']):
        return None
    delivery = _object(job.get('delivery'))
    repo = delivery.get('repository') or job.get('projectId') or (link and link['repo']) or ''
    pr_url = _safe_url(delivery.get('prUrl'))
    diag = _object(job.get('diagnostic'))
    archived = bool(job.get('archivedAt')) or job.get('state') == 'archived'
    steps = []
    for s in _array(job.get('steps'))[:12]:
        if isinstance(s, dict) and isinstance(s.get('id'), str):
            steps.append(dict(id=s['id'], label=str(s.get('label') or s['id'])[:120], state=str(s.get('state') or 'pending')))
    lane = job.get('lane') if job.get('lane') in ('code', 'test') else (link['lane'] if link else 'code')
    preview = (link['taskPreview'] if link and link.get('taskPreview') else str(job.get('task') or '')[:200])
    return dict(
        id=job['id'],
        repository=repo,
        state='archived' if archived else str(job.get('state') or 'unknown'),
        owner=job.get('agentOwner') or (link and link['owner']) or 'codex',
        lane=lane,
        revision=job.get('revision'),
        attempt=job.get('attempt'),
        canContinue=not archived and bool(job.get('canContinue', False)),
        updatedAt=job.get('updatedAt'),
        steps=steps,
        prUrl=pr_url,
        diagnostic=dict(kind=_field(diag.get('kind'), 64), message=_field(diag.get('message'), 1000),
                        retryAt=_field(diag.get('retryAt'), 60)) if diag else None,
        taskId=link['taskId'] if link else None,
        taskPreview=preview,
        workOrderId=job.get('workOrderId'),
        **_job_evidence(job, delivery, steps, pr_url),
    )


def _reading_key(sock, link):
    return (str(sock), link['projectId'], link['jobId'], link['createdAt'])


def _unavailable_job(sock, link, state):
    previous = _last_readings.get(_reading_key(sock, link), {})
    return previous | dict(
        id=link['jobId'], repository=link['repo'], owner=link['owner'], lane=link['lane'],
        workOrderId=f"dmf:{link['projectId']}",
        state=state, revision=None, attempt=None, canContinue=False, steps=[],
        updatedAt=previous.get('updatedAt', link['createdAt']),
        prUrl=previous.get('prUrl'), diagnostic=previous.get('diagnostic'),
        taskId=link['taskId'], taskPreview=link['taskPreview'], lastKnownState=previous.get('state'),
    )


def cantry_status(db, project_id=None, socket_path=None):
    sock = socket_path or default_socket_path()
    links = list_project_links(db, project_id)
    links_by_id = {item['jobId']: item for item in links}
    try:
        code, data = _call_worker(sock, 'GET', 'status')
        if code != 200:
            raise CantryUnavailableError(f'CANTRY Worker ตอบ HTTP {code}')
        if not isinstance(data, dict) or not isinstance(data.get('jobs'), list):
            raise CantryUnavailableError('คำตอบสถานะจาก CANTRY Worker ไม่สมบูรณ์')
    except CantryUnavailableError as exc:
        return dict(online=False, projectId=project_id, uiUrl=DEFAULT_UI_URL, repositories=[], owners=[],
                    diagnostic=str(exc), jobs=[_unavailable_job(sock, item, 'offline_unknown') for item in links])

    live = _object(data.get('live'))
    repos = [
        r['repository']
        for r in _array(live.get('repositories'))
        if isinstance(r, dict) and isinstance(r.get('repository'), str)
    ]
    owners = [o for o in _array(live.get('owners')) if isinstance(o, str)]
    target_wo = f'dmf:{project_id}' if project_id else None

    jobs = []
    seen = set()
    observed_at = _now()
    for raw_job in data['jobs']:
        if not isinstance(raw_job, dict) or not isinstance(raw_job.get('id'), str):
            continue
        jid = raw_job.get('id')
        if jid in seen:
            continue
        link = links_by_id.get(jid)
        if project_id and not link and raw_job.get('workOrderId') != target_wo:
            continue
        projected = _project_job(raw_job, link)
        if projected:
            projected['observedAt'] = observed_at
            jobs.append(projected)
            seen.add(projected['id'])
            if link:
                key = _reading_key(sock, link)
                _last_readings[key] = projected
                _last_readings.move_to_end(key)
                if len(_last_readings) > MAX_LINKS:
                    _last_readings.popitem(last=False)

    for item in links:
        if item['jobId'] not in seen:
            jobs.append(_unavailable_job(sock, item, 'archived'))

    return dict(online=True, projectId=project_id, uiUrl=DEFAULT_UI_URL, repositories=repos, owners=owners, jobs=jobs)


def cantry_send_job(db, payload, socket_path=None):
    require(isinstance(payload, dict), 'ข้อมูลส่งงาน CANTRY ไม่ถูกต้อง')
    project_id = payload.get('projectId')
    identifier(project_id)
    task_id = payload.get('taskId')
    if task_id is not None and task_id != '':
        identifier(task_id)
    else:
        task_id = None
    repo = _normalize_repo(payload.get('repo', f'{REPOSITORY_OWNER}/myoffice'))
    owner = payload.get('owner', 'codex')
    require(owner in ('codex', 'agy'), 'Agent ต้องเป็น codex หรือ agy')
    lane = payload.get('lane', 'code')
    require(lane in ('code', 'test'), 'โหมด lane ต้องเป็น code หรือ test')
    task = payload.get('task', '')
    text(task, 10000)
    require(bool(task.strip()), 'กรุณาระบุโจทย์ที่จะส่งเข้า CANTRY')

    sock = socket_path or default_socket_path()
    req_body = dict(
        repo=repo,
        owner=owner,
        lane=lane,
        task=task.strip(),
        requestId='dmf-' + uuid.uuid4().hex[:24],
        workOrderId=f'dmf:{project_id}',
    )
    if task_id:
        req_body['sourceConversationId'] = f'task:{task_id}'

    try:
        code, data = _call_worker(sock, 'POST', 'send', req_body, timeout=25)
    except CantryUnavailableError as exc:
        raise ValidationError(str(exc)) from exc
    if code < 200 or code >= 300:
        raise ValidationError(data.get('error') or f'CANTRY ปฏิเสธคำสั่ง (HTTP {code})')

    projected = _project_job(data)
    require(projected is not None, 'คำตอบจาก CANTRY Worker ไม่สมบูรณ์')
    record_job_link(
        db,
        job_id=projected['id'],
        project_id=project_id,
        task_id=task_id,
        repo=projected['repository'] or repo,
        owner=owner,
        lane=lane,
        task_preview=task.strip()[:200],
    )
    return dict(job=projected, status=cantry_status(db, project_id, socket_path=sock))


def cantry_job_result(job_id, socket_path=None):
    require(isinstance(job_id, str) and bool(JOB_ID_RE.fullmatch(job_id)), 'รหัสใบงาน CANTRY ไม่ถูกต้อง')
    sock = socket_path or default_socket_path()
    try:
        code, status_data = _call_worker(sock, 'GET', f'status?jobId={job_id}')
    except CantryUnavailableError as exc:
        raise ValidationError(str(exc)) from exc
    if code < 200 or code >= 300 or not isinstance(status_data, dict) or not isinstance(status_data.get('job'), dict):
        raise ValidationError(status_data.get('error') if isinstance(status_data, dict) else 'ไม่พบใบงาน CANTRY')
    job = _project_job(status_data['job'])
    require(job is not None, 'ข้อมูลใบงาน CANTRY ไม่ถูกต้อง')
    job['observedAt'] = _now()

    changes = None
    try:
        c_code, c_data = _call_worker(sock, 'GET', f'status?jobId={job_id}&details=changes')
        if c_code == 200 and isinstance(c_data, dict) and isinstance(c_data.get('files'), list):
            raw_files = c_data['files']
            files = [
                dict(status=str(item.get('status', ''))[:4], path=str(item.get('path', ''))[:260])
                for item in raw_files[:60]
                if isinstance(item, dict) and isinstance(item.get('path'), str)
            ]
            raw_diff = c_data.get('diff') if isinstance(c_data.get('diff'), str) else ''
            changes = dict(
                files=files,
                totalFiles=len(raw_files),
                filesTruncated=len(raw_files) > 60,
                diffExcerpt=raw_diff[:8000],
                diffTruncated=len(raw_diff) > 8000,
            )
    except CantryUnavailableError:
        changes = None
    return dict(job=job, changes=changes)


def cantry_followup_job(db, payload, socket_path=None):
    require(isinstance(payload, dict), 'ข้อมูลสั่งต่อ CANTRY ไม่ถูกต้อง')
    job_id = payload.get('jobId')
    require(isinstance(job_id, str) and bool(JOB_ID_RE.fullmatch(job_id)), 'รหัสใบงาน CANTRY ไม่ถูกต้อง')
    task = payload.get('task', '')
    text(task, 10000)
    require(bool(task.strip()), 'กรุณาพิมพ์คำสั่งที่จะสั่งต่อ')
    project_id = payload.get('projectId')
    if project_id is not None and project_id != '':
        identifier(project_id)
    else:
        project_id = None

    sock = socket_path or default_socket_path()
    revision = payload.get('revision')
    if revision is None:
        try:
            s_code, s_data = _call_worker(sock, 'GET', f'status?jobId={job_id}')
        except CantryUnavailableError as exc:
            raise ValidationError(str(exc)) from exc
        if s_code < 200 or s_code >= 300 or not isinstance(s_data, dict) or not isinstance(s_data.get('job'), dict):
            raise ValidationError('ไม่พบใบงาน CANTRY ที่ต้องการสั่งต่อ')
        revision = s_data['job'].get('revision')
    require(type(revision) is int and revision >= 1, 'revision ของใบงานไม่ถูกต้อง')

    try:
        code, data = _call_worker(
            sock,
            'POST',
            'send',
            dict(jobId=job_id, revision=revision, task=task.strip(), requestId='dmf-fu-' + uuid.uuid4().hex[:20]),
            timeout=25,
        )
    except CantryUnavailableError as exc:
        raise ValidationError(str(exc)) from exc
    if code < 200 or code >= 300:
        raise ValidationError(data.get('error') or f'CANTRY ปฏิเสธคำสั่งต่อ (HTTP {code})')
    projected = _project_job(data)
    require(projected is not None, 'คำตอบจาก CANTRY Worker ไม่สมบูรณ์')
    return dict(job=projected, status=cantry_status(db, project_id, socket_path=sock))


def cantry_export(db):
    return list_project_links(db)


def cantry_validate_backup(payload):
    if payload is None:
        return []
    require(isinstance(payload, list) and len(payload) <= MAX_LINKS, 'ข้อมูล cantryLinks ในไฟล์สำรองไม่ถูกต้อง')
    seen = set()
    cleaned = []
    for item in payload:
        require(isinstance(item, dict))
        jid = item.get('jobId')
        require(isinstance(jid, str) and bool(JOB_ID_RE.fullmatch(jid)) and jid not in seen, 'รหัสใบงาน CANTRY ในไฟล์สำรองไม่ถูกต้อง')
        seen.add(jid)
        identifier(item.get('projectId'))
        task_id = item.get('taskId')
        if task_id is not None:
            identifier(task_id)
        repo = _normalize_repo(item.get('repo', ''))
        owner = item.get('owner', 'codex')
        require(owner in ('codex', 'agy'))
        lane = item.get('lane', 'code')
        require(lane in ('code', 'test'))
        preview = item.get('taskPreview', '')
        text(preview, 200)
        created = item.get('createdAt', '')
        text(created, 60)
        cleaned.append(
            dict(
                jobId=jid,
                projectId=item['projectId'],
                taskId=task_id,
                repo=repo,
                owner=owner,
                lane=lane,
                taskPreview=preview,
                createdAt=created or _now(),
            )
        )
    return cleaned


def cantry_import(db, payload):
    db.execute('DELETE FROM cantry_job_link')
    for item in payload:
        db.execute(
            'INSERT INTO cantry_job_link (job_id,project_id,task_id,repo,owner,lane,task_preview,created_at) '
            'VALUES (?,?,?,?,?,?,?,?)',
            (
                item['jobId'],
                item['projectId'],
                item['taskId'],
                item['repo'],
                item['owner'],
                item['lane'],
                item['taskPreview'],
                item['createdAt'],
            ),
        )
