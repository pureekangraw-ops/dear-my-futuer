import assert from 'node:assert/strict';
import test from 'node:test';
import '../ui/cantry_panel.js';

const P = globalThis.CantryPanel;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = (n) => `<i data-icon="${n}"></i>`;
const button = (action, label, kind = 'primary', extra = '') => `<button data-action="${action}" class="${kind}" ${extra}>${label}</button>`;
const date = (v) => String(v || '—');

test('buildProjectPrompt composes project, task, and optional Crystal Memory', () => {
  const project = { id: 'p1', title: 'Rider Map', description: 'แผนที่', milestone: 'เทสต์เส้นทาง', note: 'บรีฟหลัก' };
  const task = { id: 't1', title: 'แก้หมุด' };
  const crystal = {
    summaries: [{ id: 's1', projectId: 'p1', publishedMemory: true, title: 'ความจำ 1', content: 'ใช้ Leaflet offline' }],
    cards: [{ id: 'c1', projectId: 'p1', title: 'การ์ด 1', content: 'เช็กปุ่มซูม' }],
  };
  const withMem = P.buildProjectPrompt({ project, task, crystal, includeMemory: true });
  assert.match(withMem, /แก้หมุด/);
  assert.match(withMem, /ความจำ 1/);
  assert.match(withMem, /การ์ด 1/);

  const withoutMem = P.buildProjectPrompt({ project, task, crystal, includeMemory: false });
  assert.doesNotMatch(withoutMem, /Crystal Memory/);
});

test('formatResultForJournal and formatResultForCrystal produce safe structured outputs', () => {
  const result = {
    job: {
      id: 'job-00112233445566778899aabbccddeeff',
      repository: 'pureekangraw-ops/myoffice',
      state: 'ready_for_review',
      owner: 'codex',
      lane: 'test',
      prUrl: 'https://github.com/pureekangraw-ops/myoffice/pull/9',
    },
    changes: {
      totalFiles: 1,
      filesTruncated: false,
      files: [{ status: 'M', path: 'src/App.tsx' }],
      diffExcerpt: '+console.log(1)',
      diffTruncated: false,
    },
  };
  const journalText = P.formatResultForJournal(result);
  assert.match(journalText, /Test Lane/);
  assert.match(journalText, /src\/App\.tsx/);
  assert.match(journalText, /pull\/9/);

  const cardPrefill = P.formatResultForCrystal(result, { title: 'MyOffice' });
  assert.match(cardPrefill.title, /MyOffice/);
  assert.deepEqual(cardPrefill.tags, ['cantry', 'test-lane']);
  assert.match(cardPrefill.content, /\+console\.log\(1\)/);
});

test('renderProjectPanel and renderResultModalBody escape XSS and omit inline handlers', () => {
  const project = { id: 'p1', title: 'P1' };
  const cantry = {
    online: true,
    uiUrl: 'http://127.0.0.1:43906/cantry',
    jobs: [{
      id: 'job-00112233445566778899aabbccddeeff',
      repository: 'pureekangraw-ops/myoffice',
      state: 'ready_for_review',
      owner: 'agy',
      lane: 'test',
      canContinue: true,
      taskPreview: '<img src=x onerror=alert(1)>',
      updatedAt: '2026-12-04T08:00:00Z',
    }],
  };
  const panel = P.renderProjectPanel({ project, cantry, esc, icon, button, date });
  assert.ok(!panel.includes('<img'));
  assert.ok(!panel.includes('onclick='));
  assert.ok(panel.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(panel.includes('data-action="cantryInspectResult"'));
  assert.ok(panel.includes('data-action="cantryFollowupModal"'));

  const modalHtml = P.renderResultModalBody({
    result: {
      job: cantry.jobs[0],
      changes: { totalFiles: 1, filesTruncated: false, files: [{ status: 'M', path: 'a.js' }], diffExcerpt: '<script>1</script>', diffTruncated: false },
    },
    esc,
    icon,
    button,
  });
  assert.ok(!modalHtml.includes('<script>'));
  assert.ok(modalHtml.includes('data-action="cantrySaveResultToProgress"'));
  assert.ok(modalHtml.includes('data-action="cantrySaveResultToCrystal"'));
});

test('evidence shows the last observation, execution and acceptance with safe unique links', () => {
  const github = 'https://github.com/pureekangraw-ops/myoffice/actions/runs/10';
  const job = {
    id: 'job-00112233445566778899aabbccddeeff',
    state: 'offline_unknown', lastKnownState: 'ready_for_review', canContinue: true,
    observedAt: '2026-12-04T08:21:00Z', updatedAt: '2026-12-04T08:13:00Z',
    runtime: { target: 'colab-gpu', sessionStatus: 'disconnected' },
    diagnostic: { kind: 'colab_quota', message: '<quota>', retryAt: '2026-12-04T09:00:00Z' },
    sourceSha: 'a'.repeat(40), testedSha: 'b'.repeat(40),
    testExecution: 'Build: passed', acceptanceStatus: null,
    prUrl: 'https://github.com.evil.example/pull/12',
    evidenceLinks: [
      { kind: 'Report', url: github }, { kind: 'Artifact', url: github },
      { kind: 'Log', url: 'http://127.0.0.1:43906/api/v1/cantry/status?step=build' },
      { kind: 'Artifact', url: 'http://127.0.0.1@evil.example/archive' },
      { kind: 'Artifact', url: 'file:///tmp/unsafe-artifact' },
    ],
  };
  const ui = { esc, icon, button, date };
  const cantry = { projectId: 'p1', online: false, diagnostic: 'HTTP 403', jobs: [job] };
  const panel = P.renderProjectPanel({ project: { id: 'p1' }, cantry, ...ui });
  const modal = P.renderResultModalBody({ result: { job }, ...ui });
  for (const html of [panel, modal]) {
    assert.match(html, /ข้อมูลล่าสุดที่เคยอ่าน/);
    assert.match(html, /08:21|15:21/);
    assert.match(html, /colab-gpu.*disconnected/);
    assert.match(html, /colab_quota.*&lt;quota&gt;/);
    assert.match(html, /Source SHA.*a{40}/);
    assert.match(html, /Tested SHA.*b{40}/);
    assert.match(html, /Build: passed/);
    assert.match(html, /การตรวจรับ.*ยังไม่มีข้อมูล/);
    assert.equal(html.split(github).length - 1, 1);
    assert.match(html, /127\.0\.0\.1:43906\/api\/v1\/cantry\/status/);
    assert.doesNotMatch(html, /evil\.example|file:\/\/\/|<quota>/);
  }
  assert.match(panel, /HTTP 403/);
  assert.doesNotMatch(panel, /cantryFollowupModal|cantryInspectResult/);
  assert.doesNotMatch(P.renderProjectPanel({ project: { id: 'p2' }, cantry, ...ui }), /colab_quota/);
});
