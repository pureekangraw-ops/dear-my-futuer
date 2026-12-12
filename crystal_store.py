"""Offline Crystal idea cards, deterministic summaries, and published memory tables."""
import json
import uuid
from datetime import datetime, timezone

from store import ValidationError, identifier, require, text

CRYSTAL_COLORS = ('sky', 'mint', 'amber', 'rose', 'violet', 'slate')
MAX_CARDS = 2000
MAX_SUMMARIES = 500


def _now():
    return datetime.now(timezone.utc).isoformat()


def init_crystal_tables(db):
    db.executescript('''
      CREATE TABLE IF NOT EXISTS crystal_card (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        color TEXT NOT NULL,
        tags TEXT NOT NULL,
        source TEXT NOT NULL,
        project_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS crystal_card_updated ON crystal_card(updated_at DESC);
      CREATE TABLE IF NOT EXISTS crystal_summary (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        card_ids TEXT NOT NULL,
        project_id TEXT,
        published_memory INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS crystal_summary_updated ON crystal_summary(updated_at DESC);
    ''')


def normalize_tags(tags):
    if tags is None:
        return []
    if isinstance(tags, str):
        raw = [part.strip() for part in tags.split(',')]
    else:
        require(isinstance(tags, list), 'แท็กต้องเป็นรายการข้อความ')
        raw = tags
    seen = set()
    cleaned = []
    for entry in raw:
        require(isinstance(entry, str), 'แท็กต้องเป็นข้อความ')
        tag = entry.strip()
        if not tag:
            continue
        require(len(tag) <= 40, 'แท็กยาวเกิน 40 ตัวอักษร')
        if tag not in seen:
            seen.add(tag)
            cleaned.append(tag)
    require(len(cleaned) <= 20, 'ใส่แท็กได้ไม่เกิน 20 แท็ก')
    return cleaned


def _optional_project_id(value):
    if value is None or value == '':
        return None
    identifier(value)
    return value


def validate_card_input(payload):
    require(isinstance(payload, dict), 'ข้อมูลการ์ดไม่ถูกต้อง')
    card_id = payload.get('id')
    if card_id is not None and card_id != '':
        identifier(card_id)
    else:
        card_id = None
    title = payload.get('title', '')
    text(title, 180)
    require(bool(title.strip()), 'กรุณาใส่ชื่อการ์ดไอเดีย')
    content = payload.get('content', '')
    text(content, 20000)
    color = payload.get('color', 'sky')
    require(color in CRYSTAL_COLORS, 'สีของการ์ดไม่ถูกต้อง')
    tags = normalize_tags(payload.get('tags', []))
    source = payload.get('source', '')
    text(source, 300)
    project_id = _optional_project_id(payload.get('projectId'))
    return dict(
        id=card_id,
        title=title.strip(),
        content=content.strip(),
        color=color,
        tags=tags,
        source=source.strip(),
        projectId=project_id,
    )


def validate_summary_input(payload):
    require(isinstance(payload, dict), 'ข้อมูลผลึกสรุปไม่ถูกต้อง')
    summary_id = payload.get('id')
    if summary_id is not None and summary_id != '':
        identifier(summary_id)
    else:
        summary_id = None
    title = payload.get('title', '')
    text(title, 180)
    require(bool(title.strip()), 'กรุณาใส่ชื่อผลึกสรุป')
    content = payload.get('content', '')
    text(content, 40000)
    raw_ids = payload.get('cardIds', [])
    require(isinstance(raw_ids, list) and len(raw_ids) <= 100, 'รายการการ์ดอ้างอิงไม่ถูกต้อง')
    card_ids = []
    seen = set()
    for cid in raw_ids:
        identifier(cid)
        if cid not in seen:
            seen.add(cid)
            card_ids.append(cid)
    project_id = _optional_project_id(payload.get('projectId'))
    published = bool(payload.get('publishedMemory', False))
    return dict(
        id=summary_id,
        title=title.strip(),
        content=content.strip(),
        cardIds=card_ids,
        projectId=project_id,
        publishedMemory=published,
    )


def synthesize_cards(cards):
    sections = []
    for card in cards:
        lines = [f"## {card['title']}"]
        meta = []
        if card.get('tags'):
            meta.append('แท็ก: ' + ', '.join(card['tags']))
        if card.get('source'):
            meta.append('ที่มา: ' + card['source'])
        if meta:
            lines.append('_' + ' · '.join(meta) + '_')
        body = (card.get('content') or '').strip()
        if body:
            lines.append(body)
        sections.append('\n\n'.join(lines))
    return '\n\n---\n\n'.join(sections)


def _row_to_card(row):
    return dict(
        id=row[0],
        title=row[1],
        content=row[2],
        color=row[3],
        tags=json.loads(row[4]),
        source=row[5],
        projectId=row[6],
        createdAt=row[7],
        updatedAt=row[8],
    )


def _row_to_summary(row):
    return dict(
        id=row[0],
        title=row[1],
        content=row[2],
        cardIds=json.loads(row[3]),
        projectId=row[4],
        publishedMemory=bool(row[5]),
        createdAt=row[6],
        updatedAt=row[7],
    )


def crystal_load(db):
    card_rows = db.execute(
        'SELECT id,title,content,color,tags,source,project_id,created_at,updated_at '
        'FROM crystal_card ORDER BY updated_at DESC, id DESC'
    ).fetchall()
    summary_rows = db.execute(
        'SELECT id,title,content,card_ids,project_id,published_memory,created_at,updated_at '
        'FROM crystal_summary ORDER BY updated_at DESC, id DESC'
    ).fetchall()
    return dict(
        cards=[_row_to_card(row) for row in card_rows],
        summaries=[_row_to_summary(row) for row in summary_rows],
    )


def crystal_save_card(db, payload):
    clean = validate_card_input(payload)
    now = _now()
    with db:
        card_id = clean['id']
        if card_id:
            existing = db.execute('SELECT created_at FROM crystal_card WHERE id=?', (card_id,)).fetchone()
            created_at = existing[0] if existing else now
        else:
            count = db.execute('SELECT COUNT(*) FROM crystal_card').fetchone()[0]
            require(count < MAX_CARDS, f'เก็บการ์ดได้สูงสุด {MAX_CARDS} ใบ')
            card_id = 'cc-' + uuid.uuid4().hex[:16]
            created_at = now
        if clean['id']:
            count = db.execute('SELECT COUNT(*) FROM crystal_card WHERE id!=?', (card_id,)).fetchone()[0]
            require(count < MAX_CARDS, f'เก็บการ์ดได้สูงสุด {MAX_CARDS} ใบ')
        db.execute(
            'INSERT INTO crystal_card (id,title,content,color,tags,source,project_id,created_at,updated_at) '
            'VALUES (?,?,?,?,?,?,?,?,?) '
            'ON CONFLICT(id) DO UPDATE SET '
            'title=excluded.title, content=excluded.content, color=excluded.color, '
            'tags=excluded.tags, source=excluded.source, project_id=excluded.project_id, '
            'updated_at=excluded.updated_at',
            (
                card_id,
                clean['title'],
                clean['content'],
                clean['color'],
                json.dumps(clean['tags'], ensure_ascii=False),
                clean['source'],
                clean['projectId'],
                created_at,
                now,
            ),
        )
    row = db.execute(
        'SELECT id,title,content,color,tags,source,project_id,created_at,updated_at FROM crystal_card WHERE id=?',
        (card_id,),
    ).fetchone()
    return _row_to_card(row)


def crystal_delete_card(db, card_id):
    identifier(card_id)
    with db:
        db.execute('DELETE FROM crystal_card WHERE id=?', (card_id,))
    return True


def crystal_save_summary(db, payload):
    clean = validate_summary_input(payload)
    now = _now()
    with db:
        summary_id = clean['id']
        content = clean['content']
        if not content and clean['cardIds']:
            matched = []
            for cid in clean['cardIds']:
                row = db.execute(
                    'SELECT id,title,content,color,tags,source,project_id,created_at,updated_at '
                    'FROM crystal_card WHERE id=?',
                    (cid,),
                ).fetchone()
                if row:
                    matched.append(_row_to_card(row))
            content = synthesize_cards(matched)
        text(content, 40000)
        if summary_id:
            existing = db.execute('SELECT created_at FROM crystal_summary WHERE id=?', (summary_id,)).fetchone()
            created_at = existing[0] if existing else now
            count = db.execute('SELECT COUNT(*) FROM crystal_summary WHERE id!=?', (summary_id,)).fetchone()[0]
        else:
            count = db.execute('SELECT COUNT(*) FROM crystal_summary').fetchone()[0]
            summary_id = 'cs-' + uuid.uuid4().hex[:16]
            created_at = now
        require(count < MAX_SUMMARIES, f'เก็บผลึกสรุปได้สูงสุด {MAX_SUMMARIES} รายการ')
        db.execute(
            'INSERT INTO crystal_summary (id,title,content,card_ids,project_id,published_memory,created_at,updated_at) '
            'VALUES (?,?,?,?,?,?,?,?) '
            'ON CONFLICT(id) DO UPDATE SET '
            'title=excluded.title, content=excluded.content, card_ids=excluded.card_ids, '
            'project_id=excluded.project_id, published_memory=excluded.published_memory, '
            'updated_at=excluded.updated_at',
            (
                summary_id,
                clean['title'],
                content,
                json.dumps(clean['cardIds'], ensure_ascii=False),
                clean['projectId'],
                1 if clean['publishedMemory'] else 0,
                created_at,
                now,
            ),
        )
    row = db.execute(
        'SELECT id,title,content,card_ids,project_id,published_memory,created_at,updated_at '
        'FROM crystal_summary WHERE id=?',
        (summary_id,),
    ).fetchone()
    return _row_to_summary(row)


def crystal_delete_summary(db, summary_id):
    identifier(summary_id)
    with db:
        db.execute('DELETE FROM crystal_summary WHERE id=?', (summary_id,))
    return True


def crystal_toggle_memory(db, summary_id, published):
    identifier(summary_id)
    require(type(published) is bool, 'ค่าความจำต้องเป็นจริงหรือเท็จ')
    now = _now()
    with db:
        cur = db.execute(
            'UPDATE crystal_summary SET published_memory=?, updated_at=? WHERE id=?',
            (1 if published else 0, now, summary_id),
        )
        if cur.rowcount == 0:
            raise ValidationError('ไม่พบผลึกสรุปนี้')
    row = db.execute(
        'SELECT id,title,content,card_ids,project_id,published_memory,created_at,updated_at '
        'FROM crystal_summary WHERE id=?',
        (summary_id,),
    ).fetchone()
    return _row_to_summary(row)


def crystal_link_project(db, kind, item_id, project_id):
    require(kind in ('card', 'summary'), 'ประเภทรายการ Crystal ไม่ถูกต้อง')
    identifier(item_id)
    target_project = _optional_project_id(project_id)
    table = 'crystal_card' if kind == 'card' else 'crystal_summary'
    now = _now()
    with db:
        cur = db.execute(f'UPDATE {table} SET project_id=?, updated_at=? WHERE id=?', (target_project, now, item_id))
        if cur.rowcount == 0:
            raise ValidationError('ไม่พบรายการ Crystal ที่ต้องการเชื่อมโปรเจกต์')
    return True


def crystal_export(db):
    return crystal_load(db)


def crystal_validate_backup(payload):
    if payload is None:
        return dict(cards=[], summaries=[])
    require(isinstance(payload, dict), 'ข้อมูล Crystal ในไฟล์สำรองไม่ถูกต้อง')
    raw_cards = payload.get('cards', [])
    raw_summaries = payload.get('summaries', [])
    require(isinstance(raw_cards, list) and len(raw_cards) <= MAX_CARDS, 'จำนวนการ์ด Crystal ในไฟล์สำรองเกินกำหนด')
    require(isinstance(raw_summaries, list) and len(raw_summaries) <= MAX_SUMMARIES, 'จำนวนสรุป Crystal ในไฟล์สำรองเกินกำหนด')

    cards = []
    card_ids = set()
    for item in raw_cards:
        require(isinstance(item, dict))
        identifier(item.get('id'))
        require(item['id'] not in card_ids, 'พบรหัสการ์ด Crystal ซ้ำในไฟล์สำรอง')
        card_ids.add(item['id'])
        clean = validate_card_input(item)
        created = item.get('createdAt', '')
        updated = item.get('updatedAt', '')
        text(created, 60)
        text(updated, 60)
        now = _now()
        cards.append(dict(clean, createdAt=created or now, updatedAt=updated or created or now))

    summaries = []
    summary_ids = set()
    for item in raw_summaries:
        require(isinstance(item, dict))
        identifier(item.get('id'))
        require(item['id'] not in summary_ids, 'พบรหัสผลึกสรุปซ้ำในไฟล์สำรอง')
        summary_ids.add(item['id'])
        clean = validate_summary_input(item)
        created = item.get('createdAt', '')
        updated = item.get('updatedAt', '')
        text(created, 60)
        text(updated, 60)
        now = _now()
        summaries.append(dict(clean, createdAt=created or now, updatedAt=updated or created or now))

    return dict(cards=cards, summaries=summaries)


def crystal_import(db, payload):
    db.execute('DELETE FROM crystal_card')
    db.execute('DELETE FROM crystal_summary')
    for card in payload.get('cards', []):
        db.execute(
            'INSERT INTO crystal_card (id,title,content,color,tags,source,project_id,created_at,updated_at) '
            'VALUES (?,?,?,?,?,?,?,?,?)',
            (
                card['id'],
                card['title'],
                card['content'],
                card['color'],
                json.dumps(card['tags'], ensure_ascii=False),
                card['source'],
                card['projectId'],
                card['createdAt'],
                card['updatedAt'],
            ),
        )
    for summary in payload.get('summaries', []):
        db.execute(
            'INSERT INTO crystal_summary (id,title,content,card_ids,project_id,published_memory,created_at,updated_at) '
            'VALUES (?,?,?,?,?,?,?,?)',
            (
                summary['id'],
                summary['title'],
                summary['content'],
                json.dumps(summary['cardIds'], ensure_ascii=False),
                summary['projectId'],
                1 if summary['publishedMemory'] else 0,
                summary['createdAt'],
                summary['updatedAt'],
            ),
        )
