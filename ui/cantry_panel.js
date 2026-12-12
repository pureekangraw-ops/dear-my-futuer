(() => {
const CANTRY_URL = 'http://127.0.0.1:43906/cantry';
const STATE_LABELS = Object.freeze({
  queued: 'รอคิว',
  blocked_resources: 'รอทรัพยากรเครื่อง',
  preparing: 'เตรียม Worktree',
  running: 'กำลังทำงาน',
  paused_quota: 'พักโควตา',
  handoff_pending: 'กำลังโอนโต๊ะ',
  ready_for_review: 'พร้อมตรวจรับ',
  verifying: 'กำลังตรวจ Build',
  verified: 'ผ่านการตรวจแล้ว',
  completed: 'เสร็จสิ้น',
  draft_pr: 'เปิด Draft PR แล้ว',
  failed: 'ล้มเหลว',
  cancelled: 'ยกเลิก',
  interrupted: 'สะดุด/หยุดค้าง',
  archived: 'เก็บในประวัติ',
  offline_unknown: 'อ่านสถานะ CANTRY ไม่ได้',
});

function safeUrl(value) {
  if (typeof value !== 'string' || value.length > 2000 || /[\x00-\x20\x7f\\]/.test(value)) return null;
  const authority = value.match(/^https?:\/\/([^/?#]+)/i)?.[1].toLowerCase();
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && authority === 'github.com') return url.href;
    if (/^(localhost|127\.0\.0\.1|\[::1\])(:[0-9]{1,5})?$/.test(authority || '') && url.port !== '0') return url.href;
  } catch {
    return null;
  }
  return null;
}

function renderEvidenceLinks(job, { esc, icon, button }) {
  const links = [{ kind: 'Draft PR', url: job.prUrl }, ...(job.evidenceLinks || [])];
  const seen = new Set();
  return links.map(({ kind, url, label }) => {
    const href = safeUrl(url);
    if (!href || seen.has(href)) return '';
    seen.add(href);
    return button('openUrl', icon('link') + esc(label ? `${kind} · ${label}` : kind), 'secondary', `data-url="${esc(href)}"`);
  }).join('');
}

function timestamp(value) {
  const dt = value ? new Date(value) : null;
  return dt && !Number.isNaN(dt.valueOf())
    ? dt.toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })
    : '—';
}

function renderEvidence(job, esc) {
  const stale = Boolean(job.lastKnownState);
  const reading = stale
    ? `ข้อมูลล่าสุดที่เคยอ่าน ${timestamp(job.observedAt)} · ${STATE_LABELS[job.lastKnownState] || job.lastKnownState}`
    : job.observedAt ? `อ่านสถานะเมื่อ ${timestamp(job.observedAt)}` : '';
  const runtime = job.runtime;
  const runtimeDetails = runtime && [
    runtime.target && `เป้าหมาย ${runtime.target}`, runtime.sessionStatus, runtime.hardware,
    runtime.lastRunUsed && `รอบล่าสุดใช้ ${runtime.lastRunUsed}`,
  ].filter(Boolean).join(' · ');
  const diagnostic = job.diagnostic;
  return `
    ${reading ? `<div class="muted"><small>${esc(reading)}</small></div>` : ''}
    ${job.updatedAt ? `<div class="muted"><small>${job.observedAt ? 'CANTRY อัปเดต' : 'เชื่อมใบงานเมื่อ'} ${esc(timestamp(job.updatedAt))}</small></div>` : ''}
    ${runtimeDetails ? `<div><small>Runtime · ${esc(runtimeDetails)}</small></div>` : ''}
    ${diagnostic ? `<div class="cantry-job-diag"><small>${esc([diagnostic.kind, diagnostic.message, diagnostic.retryAt && `ลองใหม่ได้ ${timestamp(diagnostic.retryAt)}`].filter(Boolean).join(' · '))}</small></div>` : ''}
    ${job.sourceSha ? `<div><small>Source SHA <code style="overflow-wrap:anywhere">${esc(job.sourceSha)}</code></small></div>` : ''}
    ${job.testedSha ? `<div><small>Tested SHA <code style="overflow-wrap:anywhere">${esc(job.testedSha)}</code></small></div>` : ''}
    ${job.observedAt ? `<div><small>การรันเทสต์ / Build · ${esc(job.testExecution || 'ยังไม่มีข้อมูล')}</small></div>
    <div><small>การตรวจรับ · ${esc(job.acceptanceStatus || 'ยังไม่มีข้อมูล')}</small></div>` : ''}
  `;
}

function buildProjectPrompt({ project, task = null, crystal = { cards: [], summaries: [] }, includeMemory = true } = {}) {
  const sections = [];
  if (task?.title) {
    sections.push(`งานย่อยเป้าหมาย:\n${task.title}`);
  }
  if (project?.title) {
    const header = [`โปรเจกต์: ${project.title}`];
    if (project.description?.trim()) header.push(`คำอธิบาย: ${project.description.trim()}`);
    if (project.milestone?.trim()) header.push(`ก้าวถัดไป: ${project.milestone.trim()}`);
    if (project.note?.trim()) header.push(`บรีฟ/บันทึก:\n${project.note.trim()}`);
    sections.push(header.join('\n'));
  }
  if (includeMemory && project?.id) {
    const summaries = (crystal?.summaries || []).filter((s) => s.projectId === project.id);
    const cards = (crystal?.cards || []).filter((c) => c.projectId === project.id);
    if (summaries.length) {
      const memText = summaries
        .slice(0, 3)
        .map((s) => `- ${s.title}${s.publishedMemory ? ' [ความจำหลัก]' : ''}: ${String(s.content || '').trim().slice(0, 1200)}`)
        .join('\n');
      sections.push(`Crystal Memory ที่เชื่อมไว้:\n${memText}`);
    }
    if (cards.length) {
      const cardText = cards
        .slice(0, 5)
        .map((c) => `- ${c.title}: ${String(c.content || '').trim().slice(0, 400)}`)
        .join('\n');
      sections.push(`การ์ดไอเดียที่เชื่อมไว้:\n${cardText}`);
    }
  }
  return sections.join('\n\n').slice(0, 9500);
}

function formatResultForJournal(result) {
  const job = result?.job || {};
  const lines = [
    `[CANTRY] ${job.id || ''} (${STATE_LABELS[job.state] || job.state || 'unknown'})`,
    `Repo: ${job.repository || '—'} · Agent: ${job.owner || 'codex'} · Lane: ${job.lane === 'test' ? 'Test Lane' : 'Code'}`,
  ];
  if (result?.changes) {
    const files = (result.changes.files || []).map((f) => `${f.status} ${f.path}`).join(', ');
    lines.push(`ไฟล์ที่แก้ (${result.changes.totalFiles}): ${files || 'ไม่มีการแก้ไขไฟล์'}`);
  }
  if (safeUrl(job.prUrl)) lines.push(`Draft PR: ${job.prUrl}`);
  if (job.diagnostic?.message) lines.push(`หมายเหตุ/ปัญหา: ${job.diagnostic.message}`);
  return lines.join('\n');
}

function formatResultForCrystal(result, project = null) {
  const job = result?.job || {};
  const parts = [
    `ใบงาน: ${job.id || ''}`,
    `สถานะ: ${STATE_LABELS[job.state] || job.state || 'unknown'} · Agent: ${job.owner || 'codex'} · Lane: ${job.lane || 'code'}`,
    `Repo: ${job.repository || '—'}`,
  ];
  if (safeUrl(job.prUrl)) parts.push(`Draft PR: ${job.prUrl}`);
  if (job.diagnostic?.message) parts.push(`ข้อสังเกต/ปัญหา:\n${job.diagnostic.message}`);
  if (result?.changes?.files?.length) {
    parts.push('ไฟล์ที่เปลี่ยน:\n' + result.changes.files.map((f) => `- [${f.status}] ${f.path}`).join('\n'));
  }
  if (result?.changes?.diffExcerpt) {
    parts.push('ตัวอย่าง Diff:\n' + result.changes.diffExcerpt.slice(0, 2500));
  }
  return {
    title: `บทเรียน CANTRY: ${(project?.title || job.repository || 'งานโค้ด').slice(0, 120)}`,
    content: parts.join('\n\n'),
    tags: ['cantry', job.lane === 'test' ? 'test-lane' : 'code'],
    source: `CANTRY ${job.id || ''}`.trim(),
  };
}

function renderProjectPanel({ project, cantry = {}, esc, icon, button }) {
  if (cantry.projectId && cantry.projectId !== project?.id) cantry = {};
  const jobs = cantry.jobs || [];
  const online = Boolean(cantry.online);
  return `<section class="glass panel cantry-project-panel">
    <div class="section-heading">
      <div>
        <h2>${icon('rocket')}CANTRY CLI Team (Codex ↔ AGY)</h2>
      </div>
      <div class="cantry-panel-actions">
        <span class="cantry-status-pill ${online ? 'online' : 'offline'}">${online ? '● Worker ออนไลน์' : '○ ยังอ่านสถานะ Worker ไม่ได้'}</span>
        ${button('cantryRefresh', icon('clock') + 'รีเฟรช', 'text')}
        ${button('openUrl', icon('link') + 'เปิด CANTRY', 'text', `data-url="${esc(safeUrl(cantry.uiUrl) || CANTRY_URL)}"`)}
        ${button('cantrySendProject', icon('rocket') + 'ส่งงานเข้า CANTRY', 'primary', online ? '' : 'disabled')}
      </div>
    </div>
    ${cantry.diagnostic ? `<p class="cantry-job-diag">${esc(cantry.diagnostic)}</p>` : ''}
    ${jobs.length ? `<div class="cantry-jobs-list">${jobs.map((job) => {
      const label = STATE_LABELS[job.state] || job.state;
      const shortId = String(job.id || '').slice(0, 14) + '…';
      return `<article class="cantry-job-row" data-job-id="${esc(job.id)}">
        <div class="cantry-job-main">
          <div class="cantry-job-badges">
            <code class="cantry-job-id">${esc(shortId)}</code>
            <span class="badge ${esc(job.state)}">${esc(label)}</span>
            <span class="cantry-lane-badge ${esc(job.lane === 'test' ? 'test' : 'code')}">${job.lane === 'test' ? 'Test Lane' : 'Code'}</span>
            <span class="cantry-agent-chip">${esc(job.owner === 'agy' ? 'AGY' : 'Codex')}</span>
            <small class="muted">${esc(job.repository)}</small>
          </div>
          ${job.taskPreview ? `<p class="cantry-job-preview">${esc(job.taskPreview)}</p>` : ''}
          ${renderEvidence(job, esc)}
        </div>
        <div class="cantry-job-actions">
          ${renderEvidenceLinks(job, { esc, icon, button })}
          ${online && !['offline_unknown', 'archived'].includes(job.state) ? button('cantryInspectResult', icon('file') + 'ดูผล & Diff', 'secondary', `data-id="${esc(job.id)}"`) : ''}
          ${online && job.canContinue && !['offline_unknown', 'archived'].includes(job.state) ? button('cantryFollowupModal', icon('arrow') + 'สั่งทำต่อ', 'text', `data-id="${esc(job.id)}"`) : ''}
        </div>
      </article>`;
    }).join('')}</div>` : `<p class="muted">${online ? 'ยังไม่มีใบงาน CANTRY ในโปรเจกต์นี้' : 'ยังไม่มีรายการใบงานที่เชื่อมไว้'}</p>`}
  </section>`;
}

function renderResultModalBody({ result, esc, icon, button }) {
  const job = result?.job || {};
  const changes = result?.changes;
  const label = STATE_LABELS[job.state] || job.state || 'unknown';
  return `<div class="cantry-result-view">
    <div class="cantry-job-badges">
      <code>${esc(job.id)}</code>
      <span class="badge ${esc(job.state)}">${esc(label)}</span>
      <span class="cantry-lane-badge ${esc(job.lane === 'test' ? 'test' : 'code')}">${job.lane === 'test' ? 'Test Lane' : 'Code'}</span>
      <span class="cantry-agent-chip">${esc(job.owner === 'agy' ? 'AGY' : 'Codex')}</span>
      <span>${esc(job.repository)}</span>
    </div>
    ${renderEvidence(job, esc)}
    <div class="cantry-result-pr">${renderEvidenceLinks(job, { esc, icon, button })}</div>
    ${job.steps?.length ? `<ul class="cantry-steps-list">${job.steps.map((s) => `<li><span>${esc(s.label || s.id)}</span><span class="badge">${esc(s.state)}</span></li>`).join('')}</ul>` : ''}
    ${changes ? `<div class="cantry-changes-box">
      <h4>ไฟล์ที่เปลี่ยนแปลง (${changes.totalFiles}${changes.filesTruncated ? '+' : ''})</h4>
      ${changes.files?.length ? `<ul class="cantry-files-list">${changes.files.map((f) => `<li><code>${esc(f.status)}</code> <span>${esc(f.path)}</span></li>`).join('')}</ul>` : '<p class="muted">ยังไม่มีไฟล์แก้ไขใน Worktree</p>'}
      ${changes.diffExcerpt ? `<pre class="cantry-diff-preview">${esc(changes.diffExcerpt)}${changes.diffTruncated ? '\n… [ตัดตอน]' : ''}</pre>` : ''}
    </div>` : '<p class="muted">ยังไม่มีข้อมูล Diff จาก Worktree</p>'}
    <div class="modal-actions">
      ${button('cantrySaveResultToCrystal', icon('sparkles') + 'เก็บบทเรียนเข้า Crystal', 'secondary')}
      ${button('cantrySaveResultToProgress', icon('check') + 'บันทึกลงประวัติความคืบหน้า', 'primary')}
    </div>
  </div>`;
}

globalThis.CantryPanel = Object.freeze({
  STATE_LABELS,
  buildProjectPrompt,
  formatResultForJournal,
  formatResultForCrystal,
  renderProjectPanel,
  renderResultModalBody,
});
})();
