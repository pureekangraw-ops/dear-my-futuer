import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const MAX_FILE = 10 * 1024 * 1024;
export const MAX_BACKUP = 50 * 1024 * 1024;
export const MAX_BACKUP_FILES_TOTAL = 30 * 1024 * 1024;
const MAX_CARDS = 2000;
const MAX_SUMMARIES = 500;
const CRYSTAL_COLORS = new Set(['sky', 'mint', 'amber', 'rose', 'violet', 'slate']);
const VALID_ICONS = new Set(['sun', 'moon', 'sparkles', 'leaf', 'rocket', 'heart', 'cloud', 'palette']);
const VALID_STATUSES = new Set(['planning', 'active', 'review', 'paused', 'completed', 'tracking', 'developing']);
const VALID_CATEGORIES = new Set(['general', 'digital_product', 'software']);
const VALID_TRACKING_KEYS = new Set(['deliverable', 'channel', 'feedback', 'version', 'environment', 'issues']);
const VALID_AUTONOMY = new Set(['autonomous_90', 'copilot_50', 'manual_lead']);
const VALID_STEP_STATUSES = new Set(['planned', 'active', 'done', 'paused']);
const VALID_FIELD_TYPES = new Set(['text', 'url', 'number', 'tag', 'date', 'file', 'dropdown']);
const VALID_ASSET_STAGES = new Set(['source', 'working', 'ready', 'published']);
const VALID_PRODUCT_STATUSES = new Set(['live', 'draft', 'paused']);

const IDENTIFIER_RE = /^[A-Za-z0-9_-]{1,80}$/;
const SHA256_RE = /^[a-f0-9]{64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class ConflictError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConflictError';
    this.code = 'CONFLICT';
  }
}

function nowIso() {
  return new Date().toISOString();
}

function randomHex(bytes = 16) {
  return crypto.randomBytes(bytes).toString('hex');
}

function sha256Hex(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function requireRule(condition, message = 'ข้อมูลไม่ถูกต้อง') {
  if (!condition) {
    throw new ValidationError(message);
  }
}

export function validateText(value, maximum = 10000) {
  requireRule(typeof value === 'string' && value.length <= maximum, 'ข้อความยาวเกินไปหรือไม่ใช่ข้อความ');
}

export function validateNumber(value, maximum = 1e10, minimum = 0) {
  requireRule(
    typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum,
    'กรุณาใส่ตัวเลขที่อยู่ในช่วงที่กำหนด'
  );
}

export function validateIdentifier(value) {
  requireRule(typeof value === 'string' && IDENTIFIER_RE.test(value), 'รหัสรายการไม่ถูกต้อง');
}

export function validateUrl(value) {
  validateText(value, 4000);
  if (!value) return;
  for (let i = 0; i < value.length; i += 1) {
    requireRule(value.charCodeAt(i) >= 32, 'ลิงก์ต้องเป็น http:// หรือ https://');
  }
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new ValidationError('ลิงก์ต้องเป็น http:// หรือ https://');
  }
  requireRule(
    (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      Boolean(parsed.hostname) &&
      !parsed.username &&
      !parsed.password,
    'ลิงก์ต้องเป็น http:// หรือ https://'
  );
}

function validateItems(value, maximum) {
  requireRule(Array.isArray(value) && value.length <= maximum, 'จำนวนรายการเกินกำหนด');
  const ids = new Set();
  for (const item of value) {
    requireRule(isPlainObject(item));
    validateIdentifier(item.id);
    requireRule(!ids.has(item.id), 'พบรหัสรายการซ้ำ');
    ids.add(item.id);
  }
  return value;
}

function validateAttachmentMeta(value) {
  requireRule(isPlainObject(value));
  validateIdentifier(value.id);
  validateText(value.name, 255);
  requireRule(
    Boolean(value.name) &&
      !value.name.includes('/') &&
      !value.name.includes('\\') &&
      value.name !== '.' &&
      value.name !== '..',
    'ชื่อไฟล์ไม่ถูกต้อง'
  );
  validateNumber(value.size, MAX_FILE);
  requireRule(typeof value.sha256 === 'string' && SHA256_RE.test(value.sha256));
}

export function emptyDocument() {
  return {
    version: 1,
    settings: { name: 'BIG', goalHours: 1000, hourlyRate: 300 },
    projects: [],
    products: [],
    reports: [],
    events: [],
  };
}

export function validateDocument(data) {
  requireRule(isPlainObject(data) && Number.isInteger(data.version) && data.version === 1, 'ไม่รองรับรูปแบบข้อมูลนี้');
  const { settings } = data;
  requireRule(isPlainObject(settings));
  validateText(settings.futurePurpose ?? '', 2000);
  validateText(settings.name, 80);
  requireRule(Boolean(settings.name.trim()), 'กรุณาใส่ชื่อ');
  validateNumber(settings.goalHours, 1000000, 1);
  validateNumber(settings.hourlyRate, 1000000, 0);

  const projectIds = new Set();
  const attachments = new Map();

  for (const p of validateItems(data.projects, 1000)) {
    projectIds.add(p.id);
    validateText(p.title, 180);
    requireRule(Boolean(p.title.trim()), 'กรุณาใส่ชื่อโปรเจกต์');
    for (const key of ['description', 'milestone', 'note', 'lead']) {
      validateText(p[key]);
    }
    requireRule(VALID_ICONS.has(p.icon));
    requireRule(VALID_STATUSES.has(p.status));
    requireRule(VALID_CATEGORIES.has(p.category ?? 'general'));
    if (p.projectType !== undefined && p.projectType !== null) {
      validateText(p.projectType, 60);
    }
    if ('pinnedToday' in p && p.pinnedToday !== undefined) {
      requireRule(typeof p.pinnedToday === 'boolean', 'ค่าปักหมุดโฟกัสวันนี้ไม่ถูกต้อง');
    }
    if (p.blocker !== undefined && p.blocker !== null) {
      validateText(p.blocker, 300);
    }
    if (p.handoffOwner !== undefined && p.handoffOwner !== null && p.handoffOwner !== '') {
      requireRule(['founder', 'ai', 'both'].includes(p.handoffOwner), 'ผู้ถือไม้ผลัดไม่ถูกต้อง');
    }
    const tracking = p.tracking ?? {};
    requireRule(isPlainObject(tracking));
    for (const [k, v] of Object.entries(tracking)) {
      requireRule(VALID_TRACKING_KEYS.has(k));
      validateText(v, 4000);
    }
    requireRule(VALID_AUTONOMY.has(p.autonomy));
    validateNumber(p.hoursSaved, 1000000, 0);
    validateText(p.createdAt, 60);
    validateText(p.updatedAt, 60);
    requireRule(p.moonAt === null || p.moonAt === undefined || typeof p.moonAt === 'string');

    for (const step of validateItems(p.workflow ?? [], 100)) {
      validateText(step.title, 200);
      requireRule(Boolean(step.title.trim()));
      validateText(step.note ?? '', 4000);
      requireRule(VALID_STEP_STATUSES.has(step.status));
      if ('owner' in step && step.owner !== undefined && step.owner !== '') {
        requireRule(['founder', 'ai', 'both'].includes(step.owner));
      }
      if ('targetDate' in step && step.targetDate !== undefined && step.targetDate !== '') {
        validateText(step.targetDate, 10);
        requireRule(DATE_RE.test(step.targetDate) && !Number.isNaN(Date.parse(`${step.targetDate}T00:00:00Z`)), 'วันที่ไม่ถูกต้อง');
      }
      if ('evidence' in step && step.evidence !== undefined) {
        validateText(step.evidence, 4000);
      }
      if ('keyValues' in step && step.keyValues !== undefined) {
        validateText(step.keyValues, 2000);
      }
    }

    for (const feat of validateItems(p.features ?? [], 100)) {
      validateText(feat.title, 200);
      requireRule(Boolean(feat.title.trim()), 'กรุณาใส่ชื่อฟีเจอร์');
      requireRule(['must', 'should', 'later'].includes(feat.priority ?? 'must'));
      if ('done' in feat && feat.done !== undefined) requireRule(typeof feat.done === 'boolean');
      validateText(feat.note ?? '', 1000);
    }

    for (const sys of validateItems(p.systems ?? [], 60)) {
      validateText(sys.name, 120);
      requireRule(Boolean(sys.name.trim()), 'กรุณาใส่ชื่อระบบหรือเครื่องมือ');
      validateText(sys.role ?? '', 120);
      validateText(sys.note ?? '', 1000);
    }

    for (const item of validateItems(p.acceptance ?? [], 100)) {
      validateText(item.title, 250);
      requireRule(Boolean(item.title.trim()), 'กรุณาใส่รายการตรวจรับ');
      requireRule(typeof (item.passed ?? false) === 'boolean');
      validateText(item.evidence ?? '', 1000);
      validateText(item.note ?? '', 1000);
    }

    for (const rel of validateItems(p.releases ?? [], 100)) {
      validateText(rel.version, 60);
      requireRule(Boolean(rel.version.trim()), 'กรุณาใส่เลขเวอร์ชัน');
      if ('releasedAt' in rel && rel.releasedAt !== undefined && rel.releasedAt !== '') {
        validateText(rel.releasedAt, 10);
        requireRule(DATE_RE.test(rel.releasedAt) && !Number.isNaN(Date.parse(`${rel.releasedAt}T00:00:00Z`)), 'วันที่ออกเวอร์ชันไม่ถูกต้อง');
      }
      validateText(rel.addedFeatures ?? '', 4000);
      validateText(rel.note ?? '', 2000);
    }

    for (const bug of validateItems(p.bugs ?? [], 200)) {
      validateText(bug.title, 250);
      requireRule(Boolean(bug.title.trim()), 'กรุณาใส่รายละเอียดบั๊ก');
      requireRule(['high', 'medium', 'low'].includes(bug.severity ?? 'medium'));
      requireRule(['open', 'fixing', 'fixed'].includes(bug.status ?? 'open'));
      validateText(bug.foundVersion ?? '', 60);
      validateText(bug.fixNote ?? '', 2000);
      if ('updatedAt' in bug && bug.updatedAt !== undefined) validateText(bug.updatedAt, 60);
    }

    for (const fb of validateItems(p.feedbacks ?? [], 200)) {
      validateText(fb.message, 2000);
      requireRule(Boolean(fb.message.trim()), 'กรุณาใส่ข้อความฟีดแบ็ก');
      validateText(fb.source ?? '', 120);
      requireRule(['new', 'planned', 'done'].includes(fb.status ?? 'new'));
      validateText(fb.note ?? '', 2000);
      if ('createdAt' in fb && fb.createdAt !== undefined) validateText(fb.createdAt, 60);
    }

    for (const task of validateItems(p.tasks, 500)) {
      validateText(task.title, 500);
      requireRule(Boolean(task.title.trim()));
      requireRule(typeof task.done === 'boolean' && (task.assignedTo === 'ai' || task.assignedTo === 'founder'));
    }

    for (const field of validateItems(p.fields, 40)) {
      validateText(field.label, 100);
      requireRule(Boolean(field.label.trim()));
      if ('assetIndex' in field) requireRule(typeof field.assetIndex === 'boolean');
      if ('assetVersion' in field) validateText(field.assetVersion, 80);
      if ('assetStage' in field) requireRule(VALID_ASSET_STAGES.has(field.assetStage));

      const kind = field.type;
      const value = field.value;
      requireRule(VALID_FIELD_TYPES.has(kind));
      const options = field.options ?? [];
      requireRule(Array.isArray(options) && options.length <= 50);
      for (const option of options) {
        validateText(option, 200);
      }

      if (kind === 'file') {
        if (value !== null && value !== undefined) {
          validateAttachmentMeta(value);
          attachments.set(value.id, value);
        }
      } else if (kind === 'number') {
        if (value !== '') {
          validateNumber(value, 1e10, -1e10);
        }
      } else if (kind === 'url') {
        validateUrl(value);
      } else if (kind === 'date') {
        validateText(value, 10);
        if (value) {
          requireRule(DATE_RE.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'วันที่ไม่ถูกต้อง');
        }
      } else {
        validateText(value);
        if (kind === 'dropdown') {
          requireRule(!value || options.includes(value), 'ตัวเลือกไม่ตรงกับฟิลด์');
        }
      }
    }
  }

  for (const prod of validateItems(data.products, 1000)) {
    validateText(prod.name, 180);
    requireRule(Boolean(prod.name.trim()));
    requireRule(prod.projectId === null || prod.projectId === undefined || projectIds.has(prod.projectId));
    validateUrl(prod.url);
    validateNumber(prod.revenue, 1e10, 0);
    requireRule(VALID_PRODUCT_STATUSES.has(prod.status));
  }

  for (const report of validateItems(data.reports, 1000)) {
    validateIdentifier(report.projectId);
    validateText(report.title, 180);
    validateText(report.note);
    validateText(report.createdAt, 60);
    validateNumber(report.hoursSaved, 1000000, 0);
    validateNumber(report.progress, 100, 0);
  }

  for (const event of validateItems(data.events, 200)) {
    requireRule(event.projectId === null || event.projectId === undefined || typeof event.projectId === 'string');
    validateText(event.summary, 1000);
    validateText(event.createdAt, 60);
    if ('actor' in event && event.actor !== undefined) {
      validateText(event.actor, 80);
    }
    if ('requestId' in event && event.requestId !== undefined) {
      validateIdentifier(event.requestId);
    }
  }

  const encoded = Buffer.byteLength(JSON.stringify(data), 'utf8');
  requireRule(encoded <= 5 * 1024 * 1024, 'ข้อมูลใหญ่เกิน 5 MB');
  return attachments;
}

function areaOf(status) {
  return ['completed', 'tracking', 'developing', 'review'].includes(status) ? 'moon' : 'sun';
}

function canonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalJson(value[k])).join(',') + '}';
}

function normalizeTags(tags) {
  if (tags === null || tags === undefined) return [];
  let raw;
  if (typeof tags === 'string') {
    raw = tags.split(',').map((part) => part.trim());
  } else {
    requireRule(Array.isArray(tags), 'แท็กต้องเป็นรายการข้อความ');
    raw = tags;
  }
  const seen = new Set();
  const cleaned = [];
  for (const entry of raw) {
    requireRule(typeof entry === 'string', 'แท็กต้องเป็นข้อความ');
    const tag = entry.trim();
    if (!tag) continue;
    requireRule(tag.length <= 40, 'แท็กยาวเกิน 40 ตัวอักษร');
    if (!seen.has(tag)) {
      seen.add(tag);
      cleaned.push(tag);
    }
  }
  requireRule(cleaned.length <= 20, 'ใส่แท็กได้ไม่เกิน 20 แท็ก');
  return cleaned;
}

function optionalProjectId(value) {
  if (value === null || value === undefined || value === '') return null;
  validateIdentifier(value);
  return value;
}

function validateCardInput(payload) {
  requireRule(isPlainObject(payload), 'ข้อมูลการ์ดไม่ถูกต้อง');
  let cardId = payload.id;
  if (cardId !== null && cardId !== undefined && cardId !== '') {
    validateIdentifier(cardId);
  } else {
    cardId = null;
  }
  const title = payload.title ?? '';
  validateText(title, 180);
  requireRule(Boolean(title.trim()), 'กรุณาใส่ชื่อการ์ดไอเดีย');
  const content = payload.content ?? '';
  validateText(content, 20000);
  const color = payload.color ?? 'sky';
  requireRule(CRYSTAL_COLORS.has(color), 'สีของการ์ดไม่ถูกต้อง');
  const tags = normalizeTags(payload.tags ?? []);
  const source = payload.source ?? '';
  validateText(source, 300);
  const projectId = optionalProjectId(payload.projectId);
  return {
    id: cardId,
    title: title.trim(),
    content: content.trim(),
    color,
    tags,
    source: source.trim(),
    projectId,
  };
}

function validateSummaryInput(payload) {
  requireRule(isPlainObject(payload), 'ข้อมูลผลึกสรุปไม่ถูกต้อง');
  let summaryId = payload.id;
  if (summaryId !== null && summaryId !== undefined && summaryId !== '') {
    validateIdentifier(summaryId);
  } else {
    summaryId = null;
  }
  const title = payload.title ?? '';
  validateText(title, 180);
  requireRule(Boolean(title.trim()), 'กรุณาใส่ชื่อผลึกสรุป');
  const content = payload.content ?? '';
  validateText(content, 40000);
  const rawIds = payload.cardIds ?? [];
  requireRule(Array.isArray(rawIds) && rawIds.length <= 100, 'รายการการ์ดอ้างอิงไม่ถูกต้อง');
  const cardIds = [];
  const seen = new Set();
  for (const cid of rawIds) {
    validateIdentifier(cid);
    if (!seen.has(cid)) {
      seen.add(cid);
      cardIds.push(cid);
    }
  }
  const projectId = optionalProjectId(payload.projectId);
  const publishedMemory = Boolean(payload.publishedMemory);
  return {
    id: summaryId,
    title: title.trim(),
    content: content.trim(),
    cardIds,
    projectId,
    publishedMemory,
  };
}

function synthesizeCards(cards) {
  return cards
    .map((card) => {
      const lines = [`## ${card.title}`];
      const meta = [];
      if (card.tags?.length) meta.push('แท็ก: ' + card.tags.join(', '));
      if (card.source) meta.push('ที่มา: ' + card.source);
      if (meta.length) lines.push('_' + meta.join(' · ') + '_');
      const body = String(card.content || '').trim();
      if (body) lines.push(body);
      return lines.join('\n\n');
    })
    .join('\n\n---\n\n');
}

function validateProgressEntry(entry) {
  const expectedKeys = new Set([
    'id',
    'projectId',
    'taskId',
    'text',
    'status',
    'actor',
    'createdAt',
    'revision',
    'requestId',
    'kind',
  ]);
  requireRule(
    isPlainObject(entry) &&
      Object.keys(entry).length === expectedKeys.size &&
      Object.keys(entry).every((k) => expectedKeys.has(k))
  );
  validateIdentifier(entry.id);
  validateIdentifier(entry.projectId);
  if (entry.taskId !== null) validateIdentifier(entry.taskId);
  if (entry.requestId !== null) validateIdentifier(entry.requestId);
  validateText(entry.text);
  requireRule(Boolean(entry.text.trim()));
  validateText(entry.actor, 80);
  requireRule(Boolean(entry.actor.trim()));
  requireRule(VALID_STATUSES.has(entry.status) && (entry.kind === 'update' || entry.kind === 'change'));
  requireRule(Number.isInteger(entry.revision) && entry.revision >= 1);
  validateText(entry.createdAt, 60);
  const stamp = Date.parse(entry.createdAt);
  requireRule(Number.isFinite(stamp));
  return stamp;
}

export class WebStore {
  constructor(dataDir) {
    this.dataDir = dataDir;
    this.stateFile = path.join(dataDir, 'dear-my-future.json');
    this.attachmentsDir = path.join(dataDir, 'attachments');
    this.state = {
      revision: 0,
      data: emptyDocument(),
      history: [],
      attachments: {}, // id -> { id, name, size, sha256 }
      progressLogs: [], // entry[]
      agentReceipts: {}, // requestId -> { requestId, digest, result }
      crystal: { cards: [], summaries: [] },
      goHistory: { commands: [], events: [] },
      cantryLinks: [],
    };
    this._loadFromDisk();
  }

  _ensureDirs() {
    fs.mkdirSync(this.dataDir, { recursive: true });
    fs.mkdirSync(this.attachmentsDir, { recursive: true });
  }

  _loadFromDisk() {
    try {
      if (fs.existsSync(this.stateFile)) {
        const parsed = JSON.parse(fs.readFileSync(this.stateFile, 'utf8'));
        if (parsed && typeof parsed === 'object' && parsed.data) {
          validateDocument(parsed.data);
          this.state = {
            revision: Number.isInteger(parsed.revision) ? parsed.revision : 0,
            data: parsed.data,
            history: Array.isArray(parsed.history) ? parsed.history.slice(-20) : [],
            attachments: isPlainObject(parsed.attachments) ? parsed.attachments : {},
            progressLogs: Array.isArray(parsed.progressLogs) ? parsed.progressLogs : [],
            agentReceipts: isPlainObject(parsed.agentReceipts) ? parsed.agentReceipts : {},
            crystal: isPlainObject(parsed.crystal)
              ? {
                  cards: Array.isArray(parsed.crystal.cards) ? parsed.crystal.cards : [],
                  summaries: Array.isArray(parsed.crystal.summaries) ? parsed.crystal.summaries : [],
                }
              : { cards: [], summaries: [] },
            goHistory: isPlainObject(parsed.goHistory) ? parsed.goHistory : { commands: [], events: [] },
            cantryLinks: Array.isArray(parsed.cantryLinks) ? parsed.cantryLinks : [],
          };
        }
      }
    } catch {
      // Keep clean default document if persisted file is unreadable.
    }
  }

  _persist() {
    try {
      this._ensureDirs();
      const tmp = `${this.stateFile}.${process.pid}.${Date.now()}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
      fs.renameSync(tmp, this.stateFile);
    } catch {
      // Ephemeral filesystem write errors are non-fatal; in-memory state stays authoritative.
    }
  }

  bridgeStatus() {
    return { configured: false };
  }

  load() {
    validateDocument(this.state.data);
    return {
      revision: this.state.revision,
      data: structuredClone(this.state.data),
      bridge: this.bridgeStatus(),
    };
  }

  _checkFiles(references) {
    for (const [key, meta] of references.entries()) {
      const existing = this.state.attachments[key];
      const filePath = path.join(this.attachmentsDir, key);
      requireRule(
        existing &&
          existing.name === meta.name &&
          existing.size === meta.size &&
          existing.sha256 === meta.sha256 &&
          fs.existsSync(filePath),
        'ไม่พบไฟล์แนบหรือไฟล์ไม่ตรงกับข้อมูล'
      );
    }
  }

  _appendProgress(project, textValue, actor, revision, requestId = null, taskId = null, kind = 'update') {
    const entry = {
      id: randomHex(16),
      projectId: project.id,
      taskId,
      text: textValue,
      status: project.status,
      actor,
      createdAt: nowIso(),
      revision,
      requestId,
      kind,
    };
    validateProgressEntry(entry);
    this.state.progressLogs.push(entry);
    return entry;
  }

  _recordChanges(oldData, newData, revision, actor, requestId = null) {
    const before = new Map(oldData.projects.map((p) => [p.id, p]));
    const labels = {
      workflow: 'เส้นทางการทำงาน',
      category: 'ประเภทงาน',
      tracking: 'ข้อมูลติดตามเฉพาะกลุ่ม',
      title: 'ชื่อ',
      description: 'รายละเอียด',
      icon: 'ไอคอน',
      status: 'สถานะ',
      lead: 'ผู้รับผิดชอบ',
      autonomy: 'รูปแบบร่วมงาน',
      hoursSaved: 'เวลาที่บันทึก',
      milestone: 'ขั้นถัดไป',
      note: 'บันทึก',
      fields: 'ข้อมูลเพิ่มเติม',
      moonAt: 'รายงาน',
      pinnedToday: 'โฟกัสวันนี้',
      blocker: 'จุดติดขัด / สิ่งที่รอ',
      handoffOwner: 'ผู้ถือไม้ผลัด',
    };
    const names = {
      planning: 'วางแผน',
      active: 'กำลังทำ',
      paused: 'พัก',
      completed: 'เสร็จแล้ว',
      tracking: 'ติดตามผล',
      developing: 'กำลังพัฒนา',
      review: 'ติดตามผล',
    };

    for (const p of newData.projects) {
      const previous = before.get(p.id);
      const changed = previous
        ? Object.keys(labels).filter((k) => canonicalJson(previous[k]) !== canonicalJson(p[k]))
        : [];
      if (!previous || changed.length) {
        let summary = !previous
          ? `สร้างโปรเจกต์ ${p.title}`
          : `ปรับข้อมูล: ${changed.map((k) => labels[k]).join(', ')}`;
        if (previous && changed.includes('status')) {
          summary += ` · ${names[previous.status]} → ${names[p.status]} (${areaOf(p.status) === 'moon' ? 'Moon' : 'Sun'})`;
        }
        this._appendProgress(p, summary, actor, revision, requestId, null, 'change');
      }

      const oldTasks = new Map((previous?.tasks || []).map((t) => [t.id, t]));
      const newTasks = new Map((p.tasks || []).map((t) => [t.id, t]));
      const allTaskIds = new Set([...oldTasks.keys(), ...newTasks.keys()]);
      for (const taskId of allTaskIds) {
        const oldTask = oldTasks.get(taskId);
        const task = newTasks.get(taskId);
        if (canonicalJson(oldTask) === canonicalJson(task)) continue;
        let summary;
        if (!task) summary = `ลบงานย่อย: ${oldTask.title}`;
        else if (!oldTask) summary = `เพิ่มงานย่อย: ${task.title}`;
        else if (oldTask.done !== task.done) summary = `${task.done ? 'ทำเสร็จ: ' : 'กลับมาทำต่อ: '}${task.title}`;
        else summary = `แก้งานย่อย: ${task.title}`;
        this._appendProgress(p, summary, actor, revision, requestId, taskId, 'change');
      }
    }

    const newIds = new Set(newData.projects.map((p) => p.id));
    for (const [projectId, p] of before.entries()) {
      if (!newIds.has(projectId)) {
        this._appendProgress(
          p,
          `ลบโปรเจกต์ ${p.title} · เก็บประวัติและรายงานเดิมไว้`,
          actor,
          revision,
          requestId,
          null,
          'change'
        );
      }
    }
  }

  _write(data, expectedRevision, { actor = 'คุณ', requestId = null, journalChanges = true } = {}) {
    if (!Number.isInteger(expectedRevision) || this.state.revision !== expectedRevision) {
      throw new ConflictError('ข้อมูลมีการอัปเดตแล้ว กรุณาอ่านข้อมูลล่าสุดก่อนบันทึก');
    }
    const oldData = structuredClone(this.state.data);
    const nextRevision = this.state.revision + 1;
    if (journalChanges) {
      this._recordChanges(oldData, data, nextRevision, actor, requestId);
    }
    this.state.history.push({ revision: this.state.revision, body: oldData, savedAt: nowIso() });
    if (this.state.history.length > 20) {
      this.state.history = this.state.history.slice(-20);
    }
    this.state.revision = nextRevision;
    this.state.data = structuredClone(data);
    this._persist();
  }

  save(data, expectedRevision) {
    const references = validateDocument(data);
    this._checkFiles(references);
    this._write(data, expectedRevision);
    return {
      revision: this.state.revision,
      data: structuredClone(this.state.data),
    };
  }

  progressRead(projectId, limit = 20, offset = 0, taskId = null) {
    validateIdentifier(projectId);
    requireRule(Number.isInteger(limit) && limit >= 1 && limit <= 100);
    requireRule(Number.isInteger(offset) && offset >= 0 && offset <= 1000000000);
    const project = this.state.data.projects.find((p) => p.id === projectId);
    requireRule(Boolean(project), `ไม่พบโปรเจกต์: ${projectId}`);
    if (taskId !== null && taskId !== undefined) {
      validateIdentifier(taskId);
    }
    const filtered = this.state.progressLogs
      .filter((entry) => entry.projectId === projectId && (taskId == null || entry.taskId === taskId))
      .sort((a, b) => {
        const diff = Date.parse(b.createdAt) - Date.parse(a.createdAt);
        return diff !== 0 ? diff : b.id.localeCompare(a.id);
      });
    const page = filtered.slice(offset, offset + limit).map((e) => structuredClone(e));
    return {
      entries: page,
      total: filtered.length,
      next_offset: offset + limit < filtered.length ? offset + limit : null,
    };
  }

  progressAdd({ requestId, revision, projectId, text: textValue, taskId = null }) {
    validateIdentifier(requestId);
    requireRule(Number.isInteger(revision) && revision >= 0);
    validateIdentifier(projectId);
    validateText(textValue);
    requireRule(Boolean(textValue.trim()), 'ข้อความว่าง');
    if (taskId !== null && taskId !== undefined) {
      validateIdentifier(taskId);
    }

    const request = {
      requestId,
      expectedRevision: revision,
      actor: 'คุณ',
      operations: [{ type: 'progress.add', projectId, text: textValue, ...(taskId ? { taskId } : {}) }],
    };
    const digest = sha256Hex(canonicalJson(request));

    const existing = this.state.agentReceipts[requestId];
    if (existing) {
      requireRule(existing.digest === digest, 'requestId นี้ใช้กับคำสั่งอื่นแล้ว กรุณาอ่านใบรับเดิม');
      return {
        receipt: { ...structuredClone(existing.result), replayed: true },
        loaded: this.load(),
      };
    }

    if (this.state.revision !== revision) {
      throw new ConflictError('revision เปลี่ยนแล้ว อ่านข้อมูลล่าสุดก่อนสร้างคำสั่งใหม่');
    }

    const nextData = structuredClone(this.state.data);
    const project = nextData.projects.find((p) => p.id === projectId);
    requireRule(Boolean(project), `ไม่พบโปรเจกต์: ${projectId}`);
    if (taskId) {
      requireRule(project.tasks.some((t) => t.id === taskId), `ไม่พบงานย่อย: ${taskId}`);
    }
    project.updatedAt = nowIso();

    const nextRevision = this.state.revision + 1;
    const entry = this._appendProgress(project, textValue, 'คุณ', nextRevision, requestId, taskId || null, 'update');

    nextData.events.unshift({
      id: randomHex(16),
      projectId: project.id,
      summary: `บันทึกความคืบหน้า ${project.title}`,
      actor: 'คุณ',
      requestId,
      createdAt: nowIso(),
    });
    nextData.events = nextData.events.slice(0, 200);

    const references = validateDocument(nextData);
    this._checkFiles(references);
    this._write(nextData, revision, { actor: 'คุณ', requestId, journalChanges: true });

    const receipt = {
      ok: true,
      schema: 'dear-my-future.agent-receipt.v1',
      requestId,
      status: 'APPLIED',
      actor: 'คุณ',
      revision: this.state.revision,
      appliedAt: nowIso(),
      effects: [{ type: 'progress.add', id: entry.id, projectId: project.id }],
      documentSha256: sha256Hex(canonicalJson(this.state.data)),
    };
    this.state.agentReceipts[requestId] = { requestId, digest, result: receipt };
    this._persist();

    return {
      receipt: { ...receipt, replayed: false },
      loaded: this.load(),
    };
  }

  crystalLoad() {
    const sortDesc = (a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id);
    return {
      cards: structuredClone(this.state.crystal.cards).sort(sortDesc),
      summaries: structuredClone(this.state.crystal.summaries).sort(sortDesc),
    };
  }

  crystalSaveCard(payload) {
    const clean = validateCardInput(payload);
    const now = nowIso();
    let cardId = clean.id;
    const idx = cardId ? this.state.crystal.cards.findIndex((c) => c.id === cardId) : -1;
    const othersCount = idx >= 0 ? this.state.crystal.cards.length - 1 : this.state.crystal.cards.length;
    requireRule(othersCount < MAX_CARDS, `เก็บการ์ดได้สูงสุด ${MAX_CARDS} ใบ`);
    if (!cardId) cardId = 'cc-' + randomHex(8);
    const createdAt = idx >= 0 ? this.state.crystal.cards[idx].createdAt : now;
    const record = {
      id: cardId,
      title: clean.title,
      content: clean.content,
      color: clean.color,
      tags: clean.tags,
      source: clean.source,
      projectId: clean.projectId,
      createdAt,
      updatedAt: now,
    };
    if (idx >= 0) this.state.crystal.cards.splice(idx, 1, record);
    else this.state.crystal.cards.unshift(record);
    this._persist();
    return { card: structuredClone(record), crystal: this.crystalLoad() };
  }

  crystalDeleteCard(cardId) {
    validateIdentifier(cardId);
    this.state.crystal.cards = this.state.crystal.cards.filter((c) => c.id !== cardId);
    this._persist();
    return { crystal: this.crystalLoad() };
  }

  crystalSaveSummary(payload) {
    const clean = validateSummaryInput(payload);
    const now = nowIso();
    let content = clean.content;
    if (!content && clean.cardIds.length) {
      const byId = new Map(this.state.crystal.cards.map((c) => [c.id, c]));
      const matched = clean.cardIds.map((cid) => byId.get(cid)).filter(Boolean);
      content = synthesizeCards(matched);
    }
    validateText(content, 40000);
    let summaryId = clean.id;
    const idx = summaryId ? this.state.crystal.summaries.findIndex((s) => s.id === summaryId) : -1;
    const othersCount = idx >= 0 ? this.state.crystal.summaries.length - 1 : this.state.crystal.summaries.length;
    requireRule(othersCount < MAX_SUMMARIES, `เก็บผลึกสรุปได้สูงสุด ${MAX_SUMMARIES} รายการ`);
    if (!summaryId) summaryId = 'cs-' + randomHex(8);
    const createdAt = idx >= 0 ? this.state.crystal.summaries[idx].createdAt : now;
    const record = {
      id: summaryId,
      title: clean.title,
      content,
      cardIds: clean.cardIds,
      projectId: clean.projectId,
      publishedMemory: clean.publishedMemory,
      createdAt,
      updatedAt: now,
    };
    if (idx >= 0) this.state.crystal.summaries.splice(idx, 1, record);
    else this.state.crystal.summaries.unshift(record);
    this._persist();
    return { summary: structuredClone(record), crystal: this.crystalLoad() };
  }

  crystalDeleteSummary(summaryId) {
    validateIdentifier(summaryId);
    this.state.crystal.summaries = this.state.crystal.summaries.filter((s) => s.id !== summaryId);
    this._persist();
    return { crystal: this.crystalLoad() };
  }

  crystalToggleMemory(summaryId, published) {
    validateIdentifier(summaryId);
    requireRule(typeof published === 'boolean', 'ค่าความจำต้องเป็นจริงหรือเท็จ');
    const summary = this.state.crystal.summaries.find((s) => s.id === summaryId);
    requireRule(Boolean(summary), 'ไม่พบผลึกสรุปนี้');
    summary.publishedMemory = published;
    summary.updatedAt = nowIso();
    this._persist();
    return { summary: structuredClone(summary), crystal: this.crystalLoad() };
  }

  crystalLinkProject(kind, itemId, projectId) {
    requireRule(kind === 'card' || kind === 'summary', 'ประเภทรายการ Crystal ไม่ถูกต้อง');
    validateIdentifier(itemId);
    const target = optionalProjectId(projectId);
    const list = kind === 'card' ? this.state.crystal.cards : this.state.crystal.summaries;
    const item = list.find((entry) => entry.id === itemId);
    requireRule(Boolean(item), 'ไม่พบรายการ Crystal ที่ต้องการเชื่อมโปรเจกต์');
    item.projectId = target;
    item.updatedAt = nowIso();
    this._persist();
    return { crystal: this.crystalLoad() };
  }

  attachBuffer(name, buffer) {
    const cleanName = path.basename(String(name || '').replace(/\\/g, '/'));
    requireRule(Buffer.isBuffer(buffer) && buffer.length <= MAX_FILE, 'เลือกไฟล์ขนาดไม่เกิน 10 MB');
    const meta = {
      id: randomHex(16),
      name: cleanName,
      size: buffer.length,
      sha256: sha256Hex(buffer),
    };
    validateAttachmentMeta(meta);
    this._ensureDirs();
    fs.writeFileSync(path.join(this.attachmentsDir, meta.id), buffer);
    this.state.attachments[meta.id] = meta;
    this._persist();
    return meta;
  }

  getAttachment(id) {
    validateIdentifier(id);
    const meta = this.state.attachments[id];
    requireRule(Boolean(meta), 'ไม่พบไฟล์แนบ');
    const filePath = path.join(this.attachmentsDir, id);
    requireRule(fs.existsSync(filePath), 'ไม่พบไฟล์แนบ');
    return {
      ...meta,
      content: fs.readFileSync(filePath),
    };
  }

  exportBackup() {
    const references = validateDocument(this.state.data);
    this._checkFiles(references);
    const files = [];
    let total = 0;
    for (const [key, meta] of references.entries()) {
      const content = fs.readFileSync(path.join(this.attachmentsDir, key));
      total += content.length;
      requireRule(total <= MAX_BACKUP_FILES_TOTAL, 'ไฟล์แนบรวมเกิน 30 MB สำหรับไฟล์สำรองหนึ่งชุด');
      files.push({ ...meta, content: content.toString('base64') });
    }
    const backup = {
      format: 'dear-my-future.backup.v1',
      exportedAt: nowIso(),
      data: structuredClone(this.state.data),
      attachments: files,
      agentReceipts: Object.values(this.state.agentReceipts),
      goHistory: structuredClone(this.state.goHistory),
      progressLogs: structuredClone(this.state.progressLogs).sort(
        (a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.id.localeCompare(b.id)
      ),
      crystal: this.crystalLoad(),
      cantryLinks: structuredClone(this.state.cantryLinks),
    };
    const encoded = Buffer.byteLength(JSON.stringify(backup, null, 2), 'utf8');
    requireRule(encoded <= MAX_BACKUP, 'ไฟล์สำรองใหญ่เกิน 50 MB');
    return backup;
  }

  importBackup(backup, expectedRevision) {
    requireRule(
      isPlainObject(backup) && backup.format === 'dear-my-future.backup.v1',
      'ไม่ใช่ไฟล์สำรอง Dear My Future'
    );
    const references = validateDocument(backup.data);
    const files = validateItems(backup.attachments, 1000);
    const decoded = [];
    for (const file of files) {
      validateAttachmentMeta(file);
      requireRule(typeof file.content === 'string', 'ไฟล์แนบในไฟล์สำรองเสียหาย');
      const content = Buffer.from(file.content, 'base64');
      requireRule(
        content.length === file.size && sha256Hex(content) === file.sha256,
        'ไฟล์แนบในไฟล์สำรองเสียหาย'
      );
      decoded.push({ meta: { id: file.id, name: file.name, size: file.size, sha256: file.sha256 }, content });
    }
    const refKeys = new Set(references.keys());
    const fileKeys = new Set(files.map((f) => f.id));
    requireRule(
      refKeys.size === fileKeys.size && [...refKeys].every((k) => fileKeys.has(k)),
      'ไฟล์สำรองมีไฟล์แนบไม่ครบหรือเกินรายการ'
    );

    const receipts = backup.agentReceipts ?? [];
    requireRule(Array.isArray(receipts));
    const receiptKeys = new Set();
    for (const receipt of receipts) {
      requireRule(isPlainObject(receipt));
      validateIdentifier(receipt.requestId);
      requireRule(!receiptKeys.has(receipt.requestId), 'พบใบรับซ้ำในไฟล์สำรอง');
      receiptKeys.add(receipt.requestId);
      requireRule(typeof receipt.digest === 'string' && SHA256_RE.test(receipt.digest));
      const res = receipt.result;
      requireRule(
        isPlainObject(res) &&
          res.requestId === receipt.requestId &&
          res.status === 'APPLIED' &&
          Number.isInteger(res.revision) &&
          res.revision >= 1,
        'ใบรับในไฟล์สำรองไม่ถูกต้อง'
      );
    }

    const progressLogs = backup.progressLogs ?? [];
    requireRule(Array.isArray(progressLogs));
    const progressIds = new Set();
    for (const entry of progressLogs) {
      validateProgressEntry(entry);
      requireRule(!progressIds.has(entry.id), 'พบประวัติซ้ำในไฟล์สำรอง');
      progressIds.add(entry.id);
    }

    let crystalImport = null;
    if ('crystal' in backup) {
      const rawCrystal = backup.crystal ?? { cards: [], summaries: [] };
      requireRule(isPlainObject(rawCrystal), 'ข้อมูล Crystal ในไฟล์สำรองไม่ถูกต้อง');
      const rawCards = rawCrystal.cards ?? [];
      const rawSummaries = rawCrystal.summaries ?? [];
      requireRule(Array.isArray(rawCards) && rawCards.length <= MAX_CARDS);
      requireRule(Array.isArray(rawSummaries) && rawSummaries.length <= MAX_SUMMARIES);
      const cards = [];
      const cardIds = new Set();
      for (const item of rawCards) {
        requireRule(isPlainObject(item));
        validateIdentifier(item.id);
        requireRule(!cardIds.has(item.id), 'พบรหัสการ์ด Crystal ซ้ำในไฟล์สำรอง');
        cardIds.add(item.id);
        const clean = validateCardInput(item);
        const now = nowIso();
        cards.push({
          ...clean,
          createdAt: typeof item.createdAt === 'string' && item.createdAt ? item.createdAt : now,
          updatedAt: typeof item.updatedAt === 'string' && item.updatedAt ? item.updatedAt : now,
        });
      }
      const summaries = [];
      const summaryIds = new Set();
      for (const item of rawSummaries) {
        requireRule(isPlainObject(item));
        validateIdentifier(item.id);
        requireRule(!summaryIds.has(item.id), 'พบรหัสผลึกสรุปซ้ำในไฟล์สำรอง');
        summaryIds.add(item.id);
        const clean = validateSummaryInput(item);
        const now = nowIso();
        summaries.push({
          ...clean,
          createdAt: typeof item.createdAt === 'string' && item.createdAt ? item.createdAt : now,
          updatedAt: typeof item.updatedAt === 'string' && item.updatedAt ? item.updatedAt : now,
        });
      }
      crystalImport = { cards, summaries };
    }

    if (!Number.isInteger(expectedRevision) || this.state.revision !== expectedRevision) {
      throw new ConflictError('ข้อมูลมีการอัปเดตแล้ว กรุณาอ่านข้อมูลล่าสุดก่อนบันทึก');
    }

    this._ensureDirs();
    for (const { meta, content } of decoded) {
      const existing = this.state.attachments[meta.id];
      requireRule(!existing || existing.sha256 === meta.sha256, 'รหัสไฟล์แนบชนกับไฟล์เดิม');
      fs.writeFileSync(path.join(this.attachmentsDir, meta.id), content);
      this.state.attachments[meta.id] = meta;
    }

    for (const receipt of receipts) {
      const existing = this.state.agentReceipts[receipt.requestId];
      requireRule(!existing || existing.digest === receipt.digest, 'รหัสใบรับชนกับข้อมูลเดิม');
      this.state.agentReceipts[receipt.requestId] = structuredClone(receipt);
    }

    const existingLogsById = new Map(this.state.progressLogs.map((e) => [e.id, canonicalJson(e)]));
    for (const entry of progressLogs) {
      const serialized = canonicalJson(entry);
      const prev = existingLogsById.get(entry.id);
      requireRule(!prev || prev === serialized, 'รหัสประวัติชนกับข้อมูลเดิม');
      if (!prev) {
        this.state.progressLogs.push(structuredClone(entry));
        existingLogsById.set(entry.id, serialized);
      }
    }

    if (crystalImport) {
      this.state.crystal = crystalImport;
    }
    if (Array.isArray(backup.cantryLinks)) {
      this.state.cantryLinks = structuredClone(backup.cantryLinks);
    }

    this._write(backup.data, expectedRevision, { journalChanges: false });
    return this.load();
  }
}
