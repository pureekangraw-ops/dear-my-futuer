(() => {
const COLORS = Object.freeze({
  sky: { label: 'ฟ้าใส', chip: 'Sky' },
  mint: { label: 'มินต์', chip: 'Mint' },
  amber: { label: 'อำพัน', chip: 'Amber' },
  rose: { label: 'โรส', chip: 'Rose' },
  violet: { label: 'ไวโอเลต', chip: 'Violet' },
  slate: { label: 'สเลต', chip: 'Slate' },
});

function filterCards(cards = [], { query = '', color = 'all', projectId = 'all' } = {}) {
  const term = String(query || '').trim().toLocaleLowerCase('th');
  return cards.filter((c) => {
    if (color !== 'all' && c.color !== color) return false;
    if (projectId === 'unlinked' && c.projectId) return false;
    if (projectId !== 'all' && projectId !== 'unlinked' && c.projectId !== projectId) return false;
    if (!term) return true;
    return [c.title, c.content, c.source, ...(c.tags || [])].some((v) =>
      String(v || '').toLocaleLowerCase('th').includes(term)
    );
  });
}

function synthesizeDraft(cards = []) {
  return cards
    .map((card) => {
      const parts = [`## ${card.title}`];
      const meta = [];
      if (card.tags?.length) meta.push(`แท็ก: ${card.tags.join(', ')}`);
      if (card.source) meta.push(`ที่มา: ${card.source}`);
      if (meta.length) parts.push(`_${meta.join(' · ')}_`);
      if (card.content?.trim()) parts.push(card.content.trim());
      return parts.join('\n\n');
    })
    .join('\n\n---\n\n');
}

function summaryProvenance(summary, cards = []) {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const presentCards = [];
  let missingCount = 0;
  let staleCount = 0;
  const summaryStamp = Date.parse(summary?.updatedAt || '') || 0;
  for (const id of summary?.cardIds || []) {
    const card = byId.get(id);
    if (!card) {
      missingCount += 1;
      continue;
    }
    presentCards.push(card);
    const cardStamp = Date.parse(card.updatedAt || '') || 0;
    if (summaryStamp && cardStamp > summaryStamp) staleCount += 1;
  }
  return { presentCards, missingCount, staleCount };
}

function projectName(projects, id) {
  if (!id) return '';
  return projects.find((p) => p.id === id)?.title || 'โปรเจกต์เดิมถูกลบแล้ว';
}

function renderCard(card, { projects, selectedIds, esc, icon, button, date }) {
  const selected = selectedIds?.has(card.id);
  const colorMeta = COLORS[card.color] || COLORS.sky;
  const linked = card.projectId ? projectName(projects, card.projectId) : '';
  const excerpt = String(card.content || '').trim();
  const shownText = excerpt.length > 220 ? `${excerpt.slice(0, 220)}…` : excerpt;
  return `<article class="crystal-card glass crystal-color-${esc(card.color || 'sky')} ${selected ? 'selected' : ''}" data-card-id="${esc(card.id)}">
    <div class="crystal-card-head">
      <label class="crystal-select-label">
        <input type="checkbox" data-action="crystalToggleSelect" data-id="${esc(card.id)}" ${selected ? 'checked' : ''} aria-label="เลือกการ์ด ${esc(card.title)}">
        <span class="crystal-color-pill">${esc(colorMeta.label)}</span>
      </label>
      <small class="muted">${esc(date(card.updatedAt))}</small>
    </div>
    <h3>${esc(card.title)}</h3>
    <p class="crystal-card-body">${esc(shownText || 'ยังไม่มีรายละเอียด')}</p>
    ${card.tags?.length ? `<div class="crystal-tags">${card.tags.map((t) => `<span class="crystal-tag">#${esc(t)}</span>`).join('')}</div>` : ''}
    ${card.source ? `<small class="crystal-source">ที่มา: ${esc(card.source)}</small>` : ''}
    ${linked ? `<button type="button" class="crystal-project-link" data-action="project" data-id="${esc(card.projectId)}">${icon('folder')}<span>${esc(linked)}</span></button>` : ''}
    <div class="crystal-card-actions">
      ${button('crystalEditCard', icon('edit') + 'แก้ไข', 'text', `data-id="${esc(card.id)}"`)}
      ${button('crystalCardToSun', icon('sun') + 'ส่งเข้า Sun', 'secondary', `data-id="${esc(card.id)}"`)}
      ${button('crystalToTask', icon('plus') + 'งานย่อย', 'text', `data-kind="card" data-id="${esc(card.id)}"`)}
      ${button('crystalDeleteCard', icon('trash'), 'text', `data-id="${esc(card.id)}" aria-label="ลบการ์ด"`)}
    </div>
  </article>`;
}

function renderSummary(summary, { crystal, projects, esc, icon, button, date }) {
  const prov = summaryProvenance(summary, crystal.cards || []);
  const linked = summary.projectId ? projectName(projects, summary.projectId) : '';
  const excerpt = String(summary.content || '').trim();
  const shownText = excerpt.length > 360 ? `${excerpt.slice(0, 360)}…` : excerpt;
  return `<article class="crystal-summary-card glass ${summary.publishedMemory ? 'published' : ''}" data-summary-id="${esc(summary.id)}">
    <div class="crystal-summary-head">
      <div class="crystal-summary-badges">
        ${summary.publishedMemory ? `<span class="crystal-memory-badge">${icon('sparkles')}ความจำโปรเจกต์</span>` : '<span class="crystal-draft-badge">ผลึกสรุป</span>'}
        ${prov.missingCount > 0 || prov.staleCount > 0 ? `<span class="crystal-provenance-warn">${prov.staleCount ? `การ์ดต้นทางอัปเดต ${prov.staleCount}` : ''}${prov.staleCount && prov.missingCount ? ' · ' : ''}${prov.missingCount ? `ลบแล้ว ${prov.missingCount}` : ''}</span>` : ''}
      </div>
      <small class="muted">${esc(date(summary.updatedAt))}</small>
    </div>
    <h3>${esc(summary.title)}</h3>
    ${linked ? `<button type="button" class="crystal-project-link" data-action="project" data-id="${esc(summary.projectId)}">${icon('folder')}<span>${esc(linked)}</span></button>` : ''}
    <pre class="crystal-summary-preview">${esc(shownText || '—')}</pre>
    ${prov.presentCards.length ? `<div class="crystal-provenance-chips">${prov.presentCards.map((c) => `<span class="crystal-source-chip">${esc(c.title)}</span>`).join('')}</div>` : ''}
    <div class="crystal-card-actions">
      ${button('crystalToggleMemory', icon('sparkles') + (summary.publishedMemory ? 'ถอนความจำ' : 'ปักความจำ'), summary.publishedMemory ? 'secondary' : 'primary', `data-id="${esc(summary.id)}" data-published="${summary.publishedMemory ? 'false' : 'true'}"`)}
      ${button('crystalCopySummary', icon('file') + 'คัดลอก', 'text', `data-id="${esc(summary.id)}"`)}
      ${button('crystalSummaryToSun', icon('sun') + 'ส่งเข้า Sun', 'secondary', `data-id="${esc(summary.id)}"`)}
      ${button('crystalToTask', icon('plus') + 'งานย่อย', 'text', `data-kind="summary" data-id="${esc(summary.id)}"`)}
      ${button('crystalEditSummary', icon('edit') + 'แก้ไข', 'text', `data-id="${esc(summary.id)}"`)}
      ${button('crystalDeleteSummary', icon('trash'), 'text', `data-id="${esc(summary.id)}" aria-label="ลบผลึกสรุป"`)}
    </div>
  </article>`;
}

function renderPage({ crystal = { cards: [], summaries: [] }, projects = [], selectedIds = new Set(), query = '', color = 'all', projectFilter = 'all', esc, icon, button, date }) {
  const cards = crystal.cards || [];
  const summaries = crystal.summaries || [];
  const filtered = filterCards(cards, { query, color, projectId: projectFilter });
  const selectedCount = selectedIds.size;
  return `<section class="page-title">
    <div>
      <span class="eyebrow">CRYSTAL / IDEA &amp; MEMORY</span>
      <h1>Crystal — ตกผลึกไอเดียและความจำ</h1>
      <p>โยนการ์ดไอเดีย รวบเป็นสรุป ปักเป็นความจำโปรเจกต์ แล้วส่งต่อเข้า Sun ได้ทันที</p>
    </div>
    <div class="title-actions">
      <span class="scope-total">${cards.length} การ์ด · ${summaries.length} ผลึก</span>
      ${selectedCount ? button('crystalClearSelect', `ล้างที่เลือก (${selectedCount})`, 'text') : ''}
      ${button('crystalSynthesize', icon('sparkles') + `ตกผลึกสรุป (${selectedCount})`, 'secondary', selectedCount ? '' : 'disabled')}
      ${button('crystalNewCard', icon('plus') + 'การ์ดไอเดียใหม่')}
    </div>
  </section>
  <section class="collection-toolbar glass crystal-toolbar">
    <div class="project-tools">
      <label class="control-field search-control">
        <span>ค้นหาไอเดีย</span>
        <span class="search">${icon('search')}<input id="crystal-search" placeholder="ชื่อ, เนื้อหา, แท็ก, ที่มา" value="${esc(query)}" aria-label="ค้นหาการ์ดไอเดีย"></span>
      </label>
      <label class="control-field">
        <span>สีการ์ด</span>
        <select id="crystal-color-filter" aria-label="กรองสีการ์ด">
          <option value="all" ${color === 'all' ? 'selected' : ''}>ทุกสี</option>
          ${Object.entries(COLORS).map(([k, v]) => `<option value="${k}" ${color === k ? 'selected' : ''}>${esc(v.label)}</option>`).join('')}
        </select>
      </label>
      <label class="control-field">
        <span>โปรเจกต์ที่เชื่อม</span>
        <select id="crystal-project-filter" aria-label="กรองโปรเจกต์">
          <option value="all" ${projectFilter === 'all' ? 'selected' : ''}>ทั้งหมด</option>
          <option value="unlinked" ${projectFilter === 'unlinked' ? 'selected' : ''}>ยังไม่เชื่อมโปรเจกต์</option>
          ${projects.map((p) => `<option value="${esc(p.id)}" ${projectFilter === p.id ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}
        </select>
      </label>
    </div>
  </section>
  <div class="crystal-layout">
    <section class="crystal-column">
      <div class="section-heading"><h2>การ์ดไอเดีย <span>${filtered.length}</span></h2></div>
      <p class="section-subtitle">ติ๊กเลือก 1 ใบขึ้นไปแล้วกด “ตกผลึกสรุป” หรือกด “ส่งเข้า Sun” เพื่อสร้างโปรเจกต์ใหม่</p>
      ${filtered.length
        ? `<div class="crystal-cards-grid">${filtered.map((card) => renderCard(card, { projects, selectedIds, esc, icon, button, date })).join('')}</div>`
        : `<div class="empty-projects glass"><div class="empty-art">${icon('sparkles')}</div><h3>${cards.length ? 'ไม่พบการ์ดที่ตรงตัวกรอง' : 'ยังไม่มีการ์ดไอเดีย'}</h3><p>${cards.length ? 'ลองเปลี่ยนคำค้นหรือสีที่กรอง' : 'เริ่มจดไอเดียแรกของคุณแล้วค่อยตกผลึกเป็นงานใน Sun'}</p>${button('crystalNewCard', icon('plus') + 'สร้างการ์ดแรก', 'secondary')}</div>`}
    </section>
    <aside class="crystal-column crystal-summaries-col">
      <div class="section-heading"><h2>ผลึกสรุป &amp; ความจำ <span>${summaries.length}</span></h2></div>
      <p class="section-subtitle">สรุปที่ปักเป็น “ความจำโปรเจกต์” จะแสดงอัตโนมัติในหน้ารายละเอียดโปรเจกต์</p>
      ${summaries.length
        ? `<div class="crystal-summaries-list">${summaries.map((s) => renderSummary(s, { crystal, projects, esc, icon, button, date })).join('')}</div>`
        : `<div class="glass panel"><p class="muted">ยังไม่มีผลึกสรุป เลือกการ์ดด้านซ้ายแล้วกด “ตกผลึกสรุป” ได้เลย</p></div>`}
    </aside>
  </div>`;
}

function renderProjectPanel({ project, crystal = { cards: [], summaries: [] }, esc, icon, button, date }) {
  const pid = project.id;
  const memories = (crystal.summaries || []).filter((s) => s.projectId === pid);
  const cards = (crystal.cards || []).filter((c) => c.projectId === pid);
  const publishedCount = memories.filter((s) => s.publishedMemory).length;
  return `<section class="glass panel crystal-project-panel">
    <div class="section-heading">
      <div>
        <h2>${icon('sparkles')}Crystal Memory &amp; ไอเดียของโปรเจกต์</h2>
        <p class="section-subtitle">${publishedCount} ความจำที่ปักไว้ · ${memories.length} ผลึกสรุป · ${cards.length} การ์ดไอเดีย</p>
      </div>
      <div class="crystal-panel-btns">
        ${memories.length || cards.length ? button('crystalCopyProjectMemory', icon('file') + 'คัดลอกความจำ AI', 'text') : ''}
        ${button('projectLessonToCrystal', icon('plus') + 'เก็บบทเรียนเข้า Crystal', 'secondary')}
      </div>
    </div>
    ${memories.length ? `<div class="crystal-mini-list">${memories.map((m) => `<article class="crystal-mini-item ${m.publishedMemory ? 'published' : ''}">
      <div>
        ${m.publishedMemory ? '<span class="crystal-memory-badge">ความจำโปรเจกต์</span>' : '<span class="crystal-draft-badge">สรุป</span>'}
        <strong>${esc(m.title)}</strong>
        <small class="muted">${esc(date(m.updatedAt))}</small>
      </div>
      <p>${esc(m.content.length > 200 ? m.content.slice(0, 200) + '…' : m.content)}</p>
    </article>`).join('')}</div>` : ''}
    ${cards.length ? `<div class="crystal-mini-cards">${cards.map((c) => `<button type="button" class="crystal-source-chip" data-action="crystalEditCard" data-id="${esc(c.id)}">${esc(c.title)}</button>`).join('')}</div>` : ''}
    ${!memories.length && !cards.length ? '<p class="muted">ยังไม่มีการ์ดหรือความจำ Crystal ที่เชื่อมกับโปรเจกต์นี้ กด “เก็บบทเรียนเข้า Crystal” เพื่อบันทึกสิ่งที่ได้เรียนรู้ไว้ใช้ซ้ำ</p>' : ''}
  </section>`;
}

globalThis.CrystalUI = Object.freeze({
  COLORS,
  filterCards,
  synthesizeDraft,
  summaryProvenance,
  renderPage,
  renderProjectPanel,
});
})();
