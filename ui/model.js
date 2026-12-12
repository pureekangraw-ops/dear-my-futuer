(() => {
function progress(project) {
  const tasks = project.tasks || [];
  return tasks.length ? Math.round(tasks.filter(t => t.done).length / tasks.length * 100) : 0;
}

function projectArea(project) {return ['completed','tracking','developing','review'].includes(project.status)?'moon':'sun';}
function dashboard(state) {
  return {total:state.projects.length,sun:state.projects.filter(p=>projectArea(p)==='sun').length,
    moon:state.projects.filter(p=>projectArea(p)==='moon').length,pendingTasks:state.projects.flatMap(p=>p.tasks).filter(t=>!t.done).length,
    completed:state.projects.filter(p=>p.status==='completed').length,tracking:state.projects.filter(p=>['tracking','review'].includes(p.status)).length,
    developing:state.projects.filter(p=>p.status==='developing').length};
}
// Display-only grouping; never rewrite a project's stored status.
function projectBoard(projects) {
  const columns={active:[],testing:[],waiting:[],other:[]};
  for(const p of projects){const column=['active','developing'].includes(p.status)?'active':['tracking','review'].includes(p.status)?'waiting':'other';columns[column].push(p);}
  return columns;
}
function nextProjectWork(project) {return project.milestone?.trim()||(project.tasks||[]).find(t=>!t.done)?.title||'ยังไม่ได้กำหนดงานถัดไป';}
function projectLinks(project) {
  const values=[{label:'ลิงก์ทดสอบ / ใช้งาน',value:project.tracking?.environment},...(project.fields||[]).filter(f=>f.type==='url')],seen=new Set(),links=[];
  for(const item of values){if(typeof item.value!=='string')continue;try{const u=new URL(item.value.trim());if(!['https:','http:'].includes(u.protocol)||!u.hostname||u.username||u.password||seen.has(u.href))continue;seen.add(u.href);links.push({label:item.label||'ลิงก์โปรเจกต์',url:u.href});}catch{}}
  return links;
}
function projectUpdateAge(project,now=Date.now()) {
  const stamp=Date.parse(project.updatedAt);return Number.isFinite(stamp)&&stamp<=now?Math.floor((now-stamp)/86400000):null;
}
function hasNextProjectWork(project) {return !!(project.milestone?.trim()||(project.tasks||[]).some(t=>!t.done));}
function selectProjects(projects,{scope='all',category='all',status='all',query='',quick='all',sort='updated',now=Date.now()}={}) {
  const term=query.trim().toLocaleLowerCase('th');
  const selected=projects.filter(p=>(scope==='all'||projectArea(p)===scope)&&(category==='all'||(p.category||'general')===category)&&(status==='all'||p.status===status)&&[p.title,p.description,p.lead,p.milestone].some(s=>String(s||'').toLocaleLowerCase('th').includes(term)));
  const list=selected.filter(p=>quick==='links'?projectLinks(p).length>0:quick==='no-next'?!hasNextProjectWork(p):quick==='stale'?['tracking','review'].includes(p.status)&&projectUpdateAge(p,now)!==null&&projectUpdateAge(p,now)>7:true);
  return list.sort((a,b)=>{const byName=String(a.title).localeCompare(String(b.title),'th',{numeric:true});return sort==='name'?byName:sort==='status'?String(a.status).localeCompare(String(b.status))||byName:((Date.parse(b.updatedAt)||0)-(Date.parse(a.updatedAt)||0))||byName;});
}
function metrics(state) {
  const hours = state.projects.reduce((n,p) => n + p.hoursSaved, 0);
  const tasks = state.projects.flatMap(p => p.tasks);
  const done = tasks.filter(t => t.done).length;
  return {
    hours, value: hours * state.settings.hourlyRate,
    revenue: state.products.reduce((n,p) => n + p.revenue, 0),
    freedom: Math.min(100, hours / state.settings.goalHours * 100),
    active: state.projects.filter(p => p.status === 'active').length,
    review: state.projects.filter(p => p.status === 'review').length,
    done, tasks: tasks.length, progress: tasks.length ? Math.round(done / tasks.length * 100) : 0
  };
}

function makeReport(project, id, createdAt) {
  return {id, projectId:project.id, title:project.title, hoursSaved:project.hoursSaved,
    progress:progress(project), note:project.note, createdAt};
}
function mergeEdits(base, edited, current, approved={}) {
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  const value=structuredClone(current),conflicts=[];
  for(const key of Object.keys(edited)) {
    if(equal(edited[key],base[key]))continue;
    if(!equal(current[key],base[key])&&!equal(current[key],edited[key])
       &&!(Object.hasOwn(approved,key)&&equal(approved[key],current[key])))conflicts.push(key);
    else value[key]=structuredClone(edited[key]);
  }
  return {value,conflicts};
}
function projectRoadmapSummary(project) {
  const steps = Array.isArray(project?.workflow) ? project.workflow : [];
  const tasks = Array.isArray(project?.tasks) ? project.tasks : [];
  const doneSteps = steps.filter(s => s.status === 'done');
  const activeStep = steps.find(s => s.status === 'active') || steps.find(s => s.status === 'paused') || null;
  const activeIdx = activeStep ? steps.indexOf(activeStep) : -1;
  const nextStep = activeIdx >= 0
    ? (steps.slice(activeIdx + 1).find(s => s.status === 'planned') || steps.find(s => s.status === 'planned') || null)
    : (steps.find(s => s.status === 'planned') || null);
  const founderTasks = tasks.filter(t => !t.done && t.assignedTo !== 'ai');
  const aiTasks = tasks.filter(t => !t.done && t.assignedTo === 'ai');
  let handoff = 'none';
  if (activeStep?.owner && ['founder', 'ai', 'both'].includes(activeStep.owner)) {
    handoff = activeStep.owner;
  } else if (founderTasks.length && aiTasks.length) {
    handoff = 'both';
  } else if (aiTasks.length) {
    handoff = 'ai';
  } else if (founderTasks.length) {
    handoff = 'founder';
  } else if (project?.autonomy === 'autonomous_90') {
    handoff = 'ai';
  } else if (project?.autonomy === 'manual_lead') {
    handoff = 'founder';
  } else if (steps.length || tasks.length) {
    handoff = 'both';
  }
  const status = project?.status;
  const stage = status === 'completed'
    ? 'done'
    : ['active', 'developing'].includes(status)
      ? 'now'
      : ['tracking', 'review'].includes(status)
        ? 'followup'
        : 'later';
  const stepProgress = steps.length
    ? Math.round((doneSteps.length / steps.length) * 100)
    : progress(project);
  return {
    steps,
    doneSteps,
    activeStep,
    activeIndex: activeIdx,
    nextStep,
    stepProgress,
    founderTasks,
    aiTasks,
    handoff,
    stage,
  };
}

function roadmapStages(projects) {
  const lanes = { now: [], followup: [], later: [], done: [] };
  for (const p of projects || []) {
    const { stage } = projectRoadmapSummary(p);
    lanes[stage].push(p);
  }
  return lanes;
}

function buildSharedAiContext({ project, settings = {}, crystal = { cards: [], summaries: [] }, updates = [] } = {}) {
  if (!project) return '';
  const summary = projectRoadmapSummary(project);
  const statusLabels = {
    planning: 'วางแผน',
    active: 'กำลังทำ',
    tracking: 'ติดตามผล',
    review: 'ติดตามผล',
    developing: 'กำลังพัฒนา',
    paused: 'พักชั่วคราว',
    completed: 'เสร็จแล้ว',
  };
  const handoffLabels = {
    founder: 'ฝั่งฉัน (เจ้าของตัดสินใจ/ลงมือ)',
    ai: 'ฝั่ง AI (กำลังทำ/รอส่งผล)',
    both: 'ทำร่วมกัน (ฉัน + AI)',
    none: 'ยังไม่ระบุผู้ถือไม้ผลัด',
  };
  const ownerTag = owner => (owner === 'ai' ? 'AI' : owner === 'founder' ? 'ฉัน' : owner === 'both' ? 'ฉัน + AI' : '');
  const lines = [`# Shared Roadmap Context — ${project.title}`];
  if (settings?.futurePurpose?.trim()) {
    lines.push(`\n## เป้าหมายอนาคต (North Star)\n${settings.futurePurpose.trim()}`);
  }
  const meta = [
    `- สถานะปัจจุบัน: ${statusLabels[project.status] || project.status} (${projectArea(project) === 'moon' ? 'Moon' : 'Sun'})`,
    `- ความคืบหน้างานย่อย: ${progress(project)}% (${(project.tasks || []).filter(t => t.done).length}/${(project.tasks || []).length})`,
    `- ผู้ถือไม้ผลัดตอนนี้: ${handoffLabels[summary.handoff]}`,
  ];
  if (project.lead?.trim()) meta.push(`- ผู้ช่วย / Lead: ${project.lead.trim()}`);
  if (project.milestone?.trim()) meta.push(`- เป้าหมายถัดไป (Milestone): ${project.milestone.trim()}`);
  lines.push(`\n## ภาพรวมตอนนี้\n${meta.join('\n')}`);
  if (project.description?.trim()) {
    lines.push(`\n## คำอธิบายโปรเจกต์\n${project.description.trim()}`);
  }
  const features = Array.isArray(project.features) ? project.features : [];
  const systems = Array.isArray(project.systems) ? project.systems : [];
  if (features.length || systems.length) {
    const planBlocks = [];
    if (features.length) {
      const prioLabel = { must: 'จำเป็น', should: 'ควรมี', later: 'เฟสถัดไป' };
      planBlocks.push(
        '### ฟีเจอร์ที่วางแผนไว้\n' +
          features.map(f => `- [${f.done ? 'x' : ' '}] ${f.title} (${prioLabel[f.priority] || 'จำเป็น'})${f.note?.trim() ? ` — ${f.note.trim()}` : ''}`).join('\n')
      );
    }
    if (systems.length) {
      planBlocks.push(
        '### ระบบและเครื่องมือที่เลือกใช้\n' +
          systems.map(s => `- **${s.name}**${s.role?.trim() ? ` (${s.role.trim()})` : ''}${s.note?.trim() ? `: ${s.note.trim()}` : ''}`).join('\n')
      );
    }
    lines.push(`\n## 01. วางแผน (ฟีเจอร์ & ระบบที่เลือกใช้)\n${planBlocks.join('\n\n')}`);
  }
  if (summary.steps.length) {
    const stepLines = summary.steps.map((step, i) => {
      const mark = step.status === 'done'
        ? '[x] เสร็จแล้ว'
        : step.status === 'active'
          ? '[→] กำลังทำตอนนี้'
          : step.status === 'paused'
            ? '[||] พักไว้'
            : '[ ] ถัดไป';
      const extras = [ownerTag(step.owner) ? `ผู้ถือไม้ผลัด: ${ownerTag(step.owner)}` : '', step.targetDate ? `เป้าหมาย: ${step.targetDate}` : ''].filter(Boolean);
      const parts = [`${i + 1}. ${mark} ${step.title}${extras.length ? ` (${extras.join(' · ')})` : ''}`];
      if (step.note?.trim()) parts.push(`   เกณฑ์จบ: ${step.note.trim().replace(/\n+/g, ' / ')}`);
      if (step.evidence?.trim()) parts.push(`   หลักฐาน: ${step.evidence.trim().replace(/\n+/g, ' / ')}`);
      if (step.keyValues?.trim()) parts.push(`   ค่าสำคัญ: ${step.keyValues.trim().replace(/\n+/g, ' · ')}`);
      return parts.join('\n');
    });
    lines.push(`\n## 02. ลงมือ — เส้นทางโร้ดแมพ (${summary.doneSteps.length}/${summary.steps.length} ขั้นเสร็จแล้ว)\n${stepLines.join('\n')}`);
  } else {
    lines.push('\n## 02. ลงมือ — เส้นทางโร้ดแมพ\n- ยังไม่ได้วางขั้นตอนในเส้นทางการทำงาน');
  }
  const taskSections = [];
  if (summary.aiTasks.length) {
    taskSections.push('### งานค้างฝั่ง AI\n' + summary.aiTasks.map(t => `- [ ] ${t.title}`).join('\n'));
  }
  if (summary.founderTasks.length) {
    taskSections.push('### งานค้างฝั่งฉัน (เจ้าของ)\n' + summary.founderTasks.map(t => `- [ ] ${t.title}`).join('\n'));
  }
  if (taskSections.length) {
    lines.push(`\n## งานย่อยที่รอทำ\n${taskSections.join('\n\n')}`);
  }
  const acceptance = Array.isArray(project.acceptance) ? project.acceptance : [];
  if (acceptance.length) {
    const passed = acceptance.filter(a => a.passed).length;
    lines.push(
      `\n## 03. ตรวจรับ (${passed}/${acceptance.length} ข้อผ่านแล้ว)\n` +
        acceptance.map(a => `- [${a.passed ? 'x' : ' '}] ${a.title}${a.evidence?.trim() ? ` | หลักฐาน: ${a.evidence.trim()}` : ''}${a.note?.trim() ? ` (${a.note.trim()})` : ''}`).join('\n')
    );
  }
  if (project.note?.trim()) {
    lines.push(`\n## บรีฟและข้อตกลง\n${project.note.trim()}`);
  }
  const memories = (crystal?.summaries || []).filter(s => s.projectId === project.id && s.publishedMemory);
  if (memories.length) {
    lines.push(
      '\n## Crystal Memory ที่ปักไว้\n' +
        memories.map(m => `### ${m.title}\n${String(m.content || '').trim().slice(0, 1500)}`).join('\n\n')
    );
  }
  if (Array.isArray(updates) && updates.length) {
    lines.push(
      '\n## อัปเดตล่าสุด\n' +
        updates.slice(0, 3).map(u => `- [${String(u.createdAt || '').slice(0, 10)}] (${u.actor || 'คุณ'}): ${String(u.text || '').trim()}`).join('\n')
    );
  }
  lines.push(
    '\n## กติกาการทำงานร่วมกัน (Human + AI Alignment)\n' +
      '- ยึดฟีเจอร์และระบบที่เลือกใช้ในส่วน "01. วางแผน" เป็นกรอบหลัก\n' +
      '- ยึดขั้นตอนที่ระบุว่า [→] กำลังทำตอนนี้ เป็นโฟกัสหลัก พร้อมระบุหลักฐานและค่าสำคัญเมื่อทำเสร็จ\n' +
      '- ตรวจเทียบเกณฑ์ใน "03. ตรวจรับ" ก่อนสรุปว่าพร้อมส่งมอบ'
  );
  return lines.join('\n').slice(0, 48000);
}

function slugifyRoadmapName(title, fallback = 'project') {
  const ascii = String(title || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return ascii || fallback;
}

function buildPortfolioMarkdown({ projects = [], settings = {} } = {}) {
  const statusLabels = {
    planning: 'วางแผน',
    active: 'กำลังทำ',
    tracking: 'ติดตามผล',
    review: 'ติดตามผล',
    developing: 'กำลังพัฒนา',
    paused: 'พักชั่วคราว',
    completed: 'เสร็จแล้ว',
  };
  const lanes = roadmapStages(projects);
  const laneDefs = [
    ['now', 'Now — กำลังทำตอนนี้'],
    ['followup', 'Next / Follow-up — ติดตามและพัฒนาต่อ'],
    ['later', 'Later — วางแผน / พักไว้ก่อน'],
    ['done', 'Shipped — เสร็จแล้ว'],
  ];
  const lines = [
    '# Dear My Future — Portfolio Roadmap',
    '',
    `> ส่งออกเมื่อ: ${new Date().toISOString().slice(0, 10)} · รวมทั้งหมด ${projects.length} โปรเจกต์`,
  ];
  if (settings?.futurePurpose?.trim()) {
    lines.push(`\n## เป้าหมายอนาคต (North Star)\n${settings.futurePurpose.trim()}`);
  }
  lines.push(
    `\n## สรุปภาพรวม\n- กำลังทำ (Now): ${lanes.now.length}\n- ติดตามผล (Follow-up): ${lanes.followup.length}\n- วางแผน/พัก (Later): ${lanes.later.length}\n- เสร็จแล้ว (Shipped): ${lanes.done.length}`,
  );
  for (const [key, label] of laneDefs) {
    const list = lanes[key];
    if (!list.length) continue;
    lines.push(`\n## ${label} (${list.length})`);
    for (const p of list) {
      const sum = projectRoadmapSummary(p);
      const features = Array.isArray(p.features) ? p.features : [];
      const systems = Array.isArray(p.systems) ? p.systems : [];
      const acceptance = Array.isArray(p.acceptance) ? p.acceptance : [];
      lines.push(`\n### ${p.title}`);
      lines.push(`- สถานะ: ${statusLabels[p.status] || p.status} (${projectArea(p) === 'moon' ? 'Moon' : 'Sun'})`);
      lines.push(`- ความคืบหน้า: ${sum.stepProgress}% (${sum.steps.length ? `${sum.doneSteps.length}/${sum.steps.length} ขั้น` : `${progress(p)}% งานย่อย`})`);
      if (p.milestone?.trim()) lines.push(`- ก้าวถัดไป: ${p.milestone.trim()}`);
      if (systems.length) {
        lines.push(`- ระบบที่เลือกใช้: ${systems.map((s) => s.name).join(', ')}`);
      }
      if (features.length) {
        lines.push(`- ฟีเจอร์: ${features.filter((f) => f.done).length}/${features.length} พร้อม`);
      }
      if (sum.steps.length) {
        lines.push('- โร้ดแมพ:');
        for (const [idx, step] of sum.steps.entries()) {
          const mark = step.status === 'done' ? '[x]' : step.status === 'active' ? '[→]' : step.status === 'paused' ? '[||]' : '[ ]';
          lines.push(`  ${idx + 1}. ${mark} ${step.title}`);
          if (step.evidence?.trim()) lines.push(`     - หลักฐาน: ${step.evidence.trim().replace(/\n+/g, ' / ')}`);
          if (step.keyValues?.trim()) lines.push(`     - ค่าสำคัญ: ${step.keyValues.trim().replace(/\n+/g, ' · ')}`);
        }
      }
      if (acceptance.length) {
        lines.push(`- ตรวจรับ: ผ่าน ${acceptance.filter((a) => a.passed).length}/${acceptance.length} ข้อ`);
      }
    }
  }
  return lines.join('\n').slice(0, 120000);
}

globalThis.FutureModel = Object.freeze({
  progress,
  metrics,
  makeReport,
  mergeEdits,
  projectArea,
  dashboard,
  projectBoard,
  nextProjectWork,
  projectLinks,
  projectUpdateAge,
  hasNextProjectWork,
  selectProjects,
  projectRoadmapSummary,
  roadmapStages,
  buildSharedAiContext,
  slugifyRoadmapName,
  buildPortfolioMarkdown,
});
})();
