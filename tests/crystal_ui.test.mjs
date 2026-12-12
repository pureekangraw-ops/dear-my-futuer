import assert from 'node:assert/strict';
import test from 'node:test';
import '../ui/crystal.js';

const C = globalThis.CrystalUI;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (n) => `<i data-icon="${n}"></i>`;
const button = (action, label, kind = 'primary', extra = '') => `<button data-action="${action}" class="${kind}" ${extra}>${label}</button>`;
const date = (v) => String(v || '—');

test('filterCards filters by search term, color, and linked project', () => {
  const cards = [
    { id: 'c1', title: 'สติกเกอร์แมว', content: 'ชุด 16 ท่า', color: 'mint', tags: ['line'], source: 'Chat', projectId: 'p1' },
    { id: 'c2', title: 'CANTRY lane', content: 'เส้นทดสอบ', color: 'sky', tags: ['cli'], source: 'Acer', projectId: null },
  ];
  assert.deepEqual(C.filterCards(cards, { query: 'line' }).map((c) => c.id), ['c1']);
  assert.deepEqual(C.filterCards(cards, { color: 'sky' }).map((c) => c.id), ['c2']);
  assert.deepEqual(C.filterCards(cards, { projectId: 'unlinked' }).map((c) => c.id), ['c2']);
  assert.deepEqual(C.filterCards(cards, { projectId: 'p1' }).map((c) => c.id), ['c1']);
});

test('synthesizeDraft and summaryProvenance track present, missing, and stale cards', () => {
  const cards = [
    { id: 'c1', title: 'Card <One>', content: 'Body 1', tags: ['a'], source: 'Note', updatedAt: '2026-12-04T12:00:00Z' },
    { id: 'c2', title: 'Card Two', content: 'Body 2', tags: [], source: '', updatedAt: '2026-12-04T10:00:00Z' },
  ];
  const draft = C.synthesizeDraft(cards);
  assert.match(draft, /## Card <One>/);
  assert.match(draft, /แท็ก: a · ที่มา: Note/);
  assert.match(draft, /Body 2/);

  const prov = C.summaryProvenance({
    id: 's1',
    cardIds: ['c1', 'c2', 'missing-card'],
    updatedAt: '2026-12-04T11:00:00Z',
  }, cards);
  assert.equal(prov.presentCards.length, 2);
  assert.equal(prov.missingCount, 1);
  assert.equal(prov.staleCount, 1);
});

test('renderPage and renderProjectPanel escape user text and avoid inline handlers', () => {
  const crystal = {
    cards: [{ id: 'c1', title: '<script>alert(1)</script>', content: 'hello', color: 'sky', tags: ['x'], source: 'y', projectId: 'p1', updatedAt: '2026-12-04T10:00:00Z' }],
    summaries: [{ id: 's1', title: 'สรุป <b>A</b>', content: 'เนื้อหา', cardIds: ['c1'], projectId: 'p1', publishedMemory: true, updatedAt: '2026-12-04T11:00:00Z' }],
  };
  const projects = [{ id: 'p1', title: 'โปรเจกต์หลัก' }];
  const pageHtml = C.renderPage({ crystal, projects, selectedIds: new Set(['c1']), esc, icon, button, date });
  assert.ok(!pageHtml.includes('<script>'));
  assert.ok(!pageHtml.includes('onclick='));
  assert.ok(pageHtml.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(pageHtml.includes('ความจำโปรเจกต์'));
  assert.ok(pageHtml.includes('ตกผลึกสรุป (1)'));

  const panelHtml = C.renderProjectPanel({ project: projects[0], crystal, esc, icon, button, date });
  assert.ok(panelHtml.includes('Crystal Memory'));
  assert.ok(panelHtml.includes('data-action="projectLessonToCrystal"'));
  assert.ok(panelHtml.includes('data-action="crystalCopyProjectMemory"'));
});
