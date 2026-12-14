(async () => {
const {PROJECT_TYPES, resolveProjectType, progress, metrics, makeReport, mergeEdits, projectArea, projectZone, futureSummary, dashboard, projectBoard, nextProjectWork, projectLinks, projectUpdateAge, hasNextProjectWork, selectProjects, projectRoadmapSummary, roadmapStages, buildSharedAiContext, slugifyRoadmapName, buildPortfolioMarkdown} = globalThis.FutureModel;
const CrystalUI = globalThis.CrystalUI;
const CantryPanel = globalThis.CantryPanel;

const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const num = n => new Intl.NumberFormat('th-TH',{maximumFractionDigits:1}).format(n);
const money = n => new Intl.NumberFormat('th-TH',{style:'currency',currency:'THB',maximumFractionDigits:0}).format(n);
const date = value => {const d = new Date(value); return isNaN(d) ? '—' : d.toLocaleDateString('th-TH',{day:'numeric',month:'short',year:'numeric'});};
const paths = {
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  moon:'<path d="M20.5 13.5A9 9 0 0 1 10.5 3a9 9 0 1 0 10 10.5Z"/>',
  sparkles:'<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5ZM20 2v4m-2-2h4"/>',
  leaf:'<path d="M20 4C9 2 2 8 5 15s16 5 15-11Z M5 20 16 9"/>',
  rocket:'<path d="M13 5c3-3 7-3 7-3s0 4-3 7l-6 6-5-5 7-5ZM6 10H3l-1 5 5-1m4 1-1 6 5-2v-5M4 18l-2 4 4-2"/><circle cx="15" cy="7" r="1"/>',
  heart:'<path d="M20 5c-4-4-8 1-8 1S8 1 4 5s0 9 8 15c8-6 12-11 8-15Z"/>',
  cloud:'<path d="M7 18a5 5 0 1 1 0-10 7 7 0 0 1 13 3 4 4 0 0 1-1 8H7Z"/>',
  palette:'<path d="M21 12a9 9 0 1 0-9 9h1a2 2 0 0 0 1-4c-2-1 1-3 3-2s4-1 4-3Z"/><path d="M7 9h.1M11 6h.1M16 8h.1M6 14h.1"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  check:'<path d="m5 12 4 4L19 6"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>',
  folder:'<path d="M3 7V5h6l2 2h10v13H3Z"/>', chart:'<path d="M4 3v17h17M8 15l4-5 4 2 5-7"/>',
  settings:'<path d="m9 3-1 3-3 1 1 3-2 2 2 2-1 3 3 1 1 3h6l1-3 3-1-1-3 2-2-2-2 1-3-3-1-1-3Z"/><circle cx="12" cy="12" r="3"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>', upload:'<path d="M12 16V4m-5 5 5-5 5 5M4 16v5h16v-5"/>',
  edit:'<path d="m14 5 5 5M4 20l5-1L21 7l-5-5L4 14Z"/>', trash:'<path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  link:'<path d="m10 14 4-4m-6 7-2 2a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0m2-1 2-2a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0"/>',
  file:'<path d="M14 2H5v20h14V7Zm0 0v6h5M8 13h8m-8 4h6"/>', back:'<path d="M19 12H5m5-5-5 5 5 5"/>',
  circle:'<circle cx="12" cy="12" r="8"/>', user:'<circle cx="12" cy="8" r="4"/><path d="M4 21v-3a8 8 0 0 1 16 0v3"/>',
  flag:'<path d="M5 21V4m0 0h11l-2 4 2 4H5"/>', map:'<path d="M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20Z"/><path d="M9 4v13.5M15 6.5V20"/>',
  copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  gitBranch:'<circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M6 9v6m12-6a9 9 0 0 1-9 9"/>',
  pin:'<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6a1 1 0 0 1 1-1V3H8v2a1 1 0 0 1 1 1z"/>',
  alert:'<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"/><path d="M12 9v4m0 4h.01"/>'
};
const icon = (name, cls='') => `<svg class="icon ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.sparkles}</svg>`;
const statuses = {planning:'วางแผน',active:'กำลังทำ',tracking:'ติดตามผล',developing:'กำลังพัฒนา',paused:'พักชั่วคราว',completed:'เสร็จแล้ว'};
const canonicalStatus = value => value==='review'?'tracking':value;
const categories={general:'ทั่วไป / ยังไม่จัดประเภท',digital_product:'สินค้าดิจิทัล',software:'โปรแกรม / แอป'};
const trackingLabels={deliverable:'ชุดไฟล์ / สิ่งที่ส่งมอบ',channel:'ช่องทางเผยแพร่ / หน้าสินค้า',feedback:'ผลตอบรับ / สิ่งที่ติดตาม',version:'รุ่นปัจจุบัน',environment:'ลิงก์ใช้งาน / สภาพแวดล้อม',issues:'ปัญหา / งานพัฒนาถัดไป'};
const trackingKeys={general:[],digital_product:['deliverable','channel','feedback'],software:['version','environment','issues']};
const assetStages={source:'ต้นฉบับ',working:'กำลังทำ',ready:'พร้อมส่ง',published:'เผยแพร่แล้ว'};
let purposeBase='',workflowBase=null,settingsBase=null;
const stepStatuses={planned:'ยังไม่เริ่ม',active:'กำลังทำ',done:'เสร็จแล้ว',paused:'พัก'};
const stepOwners={both:'ทำร่วมกัน (ฉัน + AI)',founder:'ฉัน (เจ้าของ)',ai:'AI'};
const handoffShort={both:'ทำร่วมกัน',founder:'ไม้ผลัด: ฉัน',ai:'ไม้ผลัด: AI',none:'ยังไม่ระบุผู้ถือไม้ผลัด'};
const featurePriorities={must:'จำเป็น',should:'ควรมี',later:'เฟสถัดไป'};
const roadmapPresets={
 none:{label:'ยังไม่วางเฟส',steps:[]},
 software:{label:'เว็บ / แอป',steps:[
  {title:'วางโครงและขอบเขต (Spec)',status:'active',owner:'both',note:'ตกลงปัญหาที่แก้ ฟีเจอร์หลัก และสิ่งที่ไม่ทำในรอบแรก'},
  {title:'ออกแบบและสร้างต้นแบบ',status:'planned',owner:'ai',note:'สร้างโครงหน้าจอและกลไกหลักที่กดทดลองใช้ได้จริง'},
  {title:'ทดสอบและเก็บงาน',status:'planned',owner:'both',note:'ตรวจบั๊ก ความลื่นไหล และความถูกต้องของข้อมูล'},
  {title:'ปล่อยใช้งานและติดตามผล',status:'planned',owner:'founder',note:'เปิดใช้งานจริงและจดผลตอบรับรอบแรก'}
 ]},
 product:{label:'สินค้าดิจิทัล',steps:[
  {title:'กำหนดกลุ่มเป้าหมายและโจทย์',status:'active',owner:'founder',note:'ชัดเจนว่าทำให้ใครและแก้ปัญหาอะไร'},
  {title:'สร้างต้นแบบชิ้นงาน',status:'planned',owner:'both',note:'ได้ชุดไฟล์ต้นแบบครบตามโครง'},
  {title:'ตรวจคุณภาพและจัดชุดส่งมอบ',status:'planned',owner:'both',note:'เช็กไฟล์ ภาพตัวอย่าง และคำอธิบายสินค้า'},
  {title:'เปิดขายและเก็บผลตอบรับ',status:'planned',owner:'founder',note:'ลงช่องทางขายและบันทึกผลตอบรับลูกค้า'}
 ]},
 creative:{label:'งานสร้างสรรค์',steps:[
  {title:'วางแก่นเรื่องและแนวคิด',status:'active',owner:'founder',note:'สรุปสารหลัก โทน และรูปแบบชิ้นงาน'},
  {title:'ร่างโครงและทดลองแนวทาง',status:'planned',owner:'both',note:'ได้ร่างแรกที่เห็นภาพรวมครบ'},
  {title:'ผลิตและขัดเกลาผลงาน',status:'planned',owner:'both',note:'ปรับรายละเอียดจนพร้อมเผยแพร่'},
  {title:'เผยแพร่และสรุปบทเรียน',status:'planned',owner:'founder',note:'ปล่อยผลงานและเก็บสิ่งที่เรียนรู้ไว้ใน Crystal'}
 ]}
};
let trackingDraft={},resourceFile=null,resourceBase=null,resourceDraftValues={},categoryFilter='all';
const autonomy = {autonomous_90:'AI เป็นหลัก · 90%',copilot_50:'ทำร่วมกัน · 50%',manual_lead:'ฉันเป็นคนลงมือ'};
const bugSeverities={high:'สำคัญมาก',medium:'ปานกลาง',low:'เล็กน้อย'};
const bugStatuses={open:'เปิดอยู่',fixing:'กำลังแก้',fixed:'แก้แล้ว'};
const feedbackStatuses={new:'ใหม่',planned:'รับเข้าแผน',done:'ทำแล้ว'};
const zoneMeta={
 on_future:{label:'On Future',short:'ภาพรวมตัวเลข'},
 upcoming:{label:'Upcoming Project',short:'ไอเดียและแผนงาน'},
 on_path:{label:'On Path',short:'กำลังดำเนินการ'},
 on_light:{label:'On Light',short:'ติดตามระยะยาว'}
};
let snapshotOffset=0,projectView='roadmap',projectListOrigin='on_future',scopeFilter='all',quickFilter='all',projectSort='updated',returnFilters=null,dashboardTab='on_future',filtersOpen=false,detailTab='execute',taskOwnerFilter='all',draftRoadmapPreset='software',onPathHandoffFilter='all',editingBlockerId=null,upcomingDraftType='web_app',upcomingUseTemplate=true,upcomingNoteDirty=false;
let upcomingDraft={title:'',description:'',autonomy:'copilot_50',lead:'',trackingValue:'',note:''};
let bridge={}, state, revision, page='portfolio', projectId=null, query='', filter='all', saveQueue=Promise.resolve(), saving=false;
const taskDrafts = new Map(), latestJournalByProject = new Map();
let draftFields=[], draftIcon='sparkles', toastTimer;
let editorBase=null, editorApproved={}, lastConflict=null, refreshing=false, writeUncertain=false;
let goProjectId='',goJobs=[],goConnection={state:'checking'},goSending=false,goPending=null,composing=false;
let crystalState={cards:[],summaries:[]},crystalSelected=new Set(),crystalQuery='',crystalColor='all',crystalProjectFilter='all',pendingCrystalLink=null;
let cantryState={online:false,uiUrl:'http://127.0.0.1:43906/cantry',repositories:[],owners:['codex','agy'],jobs:[]},lastCantryResult=null,cantrySeq=0;
let githubState={loaded:false,configured:false,connected:false,user:null,callbackUrl:null,missingEnv:[],repos:[],reposLoading:false,selectedRepo:'',branches:[],branchesLoading:false,selectedBranch:'',branchMode:'existing',newBranchName:'',baseBranch:'',filePath:'',commitMessage:'',connecting:false,pushing:false,error:'',lastPush:null};
let exportModalTargetId=null,exportModalMarkdown='',githubPopupRef=null,githubPollTimer=null;
const goDrafts=new Map();
const requests = new Map();
window.nativeReply = ({id,result,error,code}) => {
  const pending = requests.get(id);
  if (!pending) return;
  requests.delete(id);
  clearTimeout(pending.timer);
  if(error){const problem=new Error(error);problem.code=code;pending.reject(problem);}
  else pending.resolve(result);
};
function native(method,args={}) {
  return new Promise((resolve,reject) => {
    const id = uid();
    const timer = ['load','save','progressAdd'].includes(method) ? setTimeout(() => {requests.delete(id);const error=new Error('ยังไม่ได้รับผลยืนยัน กรุณาปิดเปิดโปรแกรมเพื่อตรวจข้อมูลก่อนบันทึกต่อ');error.code=method==='save'||method==='progressAdd'?'UNKNOWN':'TIMEOUT';reject(error);},20000) : null;
    requests.set(id,{resolve,reject,timer});
    try {window.webkit.messageHandlers.native.postMessage(JSON.stringify({id,method,args}));}
    catch(error) {requests.delete(id);clearTimeout(timer);reject(error);}
  });
}
function toast(message,error=false) {
  const el = $('#toast'); el.textContent=message;el.className=`visible ${error?'error':''}`;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.className='';},error?9000:3500);
}
function log(data,summary,id=null) {
  data.events.unshift({id:uid(),summary,projectId:id,actor:'คุณ',createdAt:now()});data.events=data.events.slice(0,200);
}
function mutate(change,message) {
  const operation = saveQueue.then(async () => {
    if(writeUncertain){toast('ผลการบันทึกครั้งก่อนยังไม่ยืนยัน กรุณาปิดเปิดโปรแกรมเพื่อตรวจข้อมูลก่อนทำต่อ',true);return false;}
    saving=true;document.body.classList.add('saving');
    try {
      let saved;
      for(let attempt=0;attempt<2;attempt++){
        const next=structuredClone(state);
        if(change(next)===false){render();return true;}
        try{saved=await native('save',{data:next,revision});break;}
        catch(error){
          if(error.code!=='CONFLICT'||attempt>0)throw error;
          const latest=await native('load');state=latest.data;revision=latest.revision;
        }
      }
      state=saved.data;revision=saved.revision;render();
      if(message)toast(message);
      return true;
    } catch(error) {
      if(error.code==='UNKNOWN'){
        writeUncertain=true;
        const notice=document.createElement('div');notice.className='save-uncertain-notice';notice.setAttribute('role','alert');
        notice.textContent='ยังไม่ทราบผลการบันทึก จึงหยุดการเขียนซ้ำไว้ คัดลอกร่างที่ต้องการเก็บ แล้วปิดเปิดแอปเพื่อตรวจข้อมูลล่าสุด';
        document.body.append(notice);
      }
      render();
      toast(error.message,true);
      return false;
    } finally {saving=false;document.body.classList.remove('saving');}
  });
  saveQueue=operation.then(()=>{});
  return operation;
}
async function refreshFromAgents() {
  if(!state||saving||refreshing||composing)return;
  refreshing=true;
  try{
    const latest=await native('load');bridge=latest.bridge||{};
    if(saving)return;
    if(latest.revision>revision){state=latest.data;revision=latest.revision;render();}
    if(page==='go')await loadGo();
    if(projectId)await loadJournal();
  }catch(error){/* A temporary read failure leaves the current view and all drafts intact. */}
  finally{refreshing=false;}
}
function captureGoDrafts() {
  document.querySelectorAll('.go-input').forEach(el=>goDrafts.set(el.dataset.projectId,el.value));
}
async function loadGo() {
  const selected=goProjectId;
  const result=await native('goLoad',{projectId:selected||undefined});
  goConnection=result.connection;
  if(selected===goProjectId)goJobs=result.commands;
  if(page==='go'){
    if($('#go-history'))$('#go-history').innerHTML=goHistory();
    if($('#go-connection'))$('#go-connection').innerHTML=goConnectionView();
    const send=$('#go-form button[type="submit"]');
    if(send)send.disabled=goSending||!goProjectId||goConnection.state!=='connected';
  }
}
async function openGo(id) {
  captureGoDrafts();
  goProjectId=id||goProjectId||state.projects[0]?.id||'';
  route('go');
  await loadGo();
  $('#go-prompt')?.focus();
}
function goConnectionView() {
  const labels={connected:'เชื่อมกับ Codex แล้ว',checking:'กำลังตรวจการเชื่อมต่อ…',offline:'ยังเชื่อมกับ Codex ไม่ได้',unconfigured:'ยังไม่ได้ผูกแชต Codex'};
  return `<span class="go-link-state ${esc(goConnection.state)}"><i></i>${labels[goConnection.state]||'ยังไม่ทราบสถานะ'}</span>${goConnection.title?`<small>แชต: ${esc(goConnection.title)}</small>`:''}${goConnection.error?`<small class="go-link-error">${esc(goConnection.error)}</small>`:''}`;
}
function goHistory() {
  const labels={queued:'รอส่ง',dispatching:'กำลังส่งถึง Codex',sent:'ส่งถึงแชตแล้ว · รอโกตอบ',running:'โกกำลังทำ',completed:'โกตอบกลับแล้ว',needs_input:'โกขอข้อมูลเพิ่ม',failed:'ทำรายการไม่สำเร็จ',unknown:'ยังไม่ทราบผลการส่ง'};
  const list=[...goJobs].reverse();
  return list.length?list.map(job=>`<article class="go-exchange" data-command-id="${esc(job.id)}" data-command-state="${esc(job.state)}"><div class="go-human"><small>คุณ · ${esc(job.project_title)} · ${date(job.created_at)}</small><p>${esc(job.prompt)}</p></div><div class="go-answer"><span class="go-avatar">${icon('sparkles')}</span><div><div class="go-answer-heading"><b>GO</b><span class="go-job-state ${esc(job.state)}">${labels[job.state]||esc(job.state)}</span></div>${job.response?`<p>${esc(job.response)}</p>`:`<p class="go-wait">${job.state==='sent'?'คำสั่งอยู่ในแชต Codex แล้ว เมื่อโกรับงานและตอบกลับ ผลจะปรากฏตรงนี้':job.state==='running'?'โกกำลังจัดการคำสั่งนี้ ผลงานและคำตอบจะแสดงเมื่อทำจริงแล้ว':job.state==='unknown'?'เก็บคำสั่งเดิมไว้แล้ว ตรวจผลก่อนส่งซ้ำ':'กำลังเชื่อมต่อกับผู้ช่วยของคุณ'}</p>`}${job.error?`<details><summary>รายละเอียด</summary><p>${esc(job.error)}</p></details>`:''}${job.state==='unknown'||job.state==='dispatching'?button('goReconcile','ตรวจผลการส่ง','text',`data-id="${esc(job.id)}"`):''}</div></div></article>`).join(''):`<div class="go-empty">${icon('sparkles')}<h3>บอกโกได้เลย ว่าอยากให้ช่วยอะไร</h3><p>เช่น “เพิ่มงานตรวจต้นแบบพรุ่งนี้” หรือ “สรุปงานค้างของโปรเจกต์นี้”</p></div>`;
}
function goView() {
  if(!goProjectId||!state.projects.some(p=>p.id===goProjectId))goProjectId=state.projects[0]?.id||'';
  return `<section class="page-title"><div><span class="eyebrow">YOUR AI PARTNER</span><h1>คุยกับ GO<span class="blue">.</span></h1><p>สั่งงานจากที่นี่ แล้วรับคำตอบกลับในโปรเจกต์ของคุณ</p></div>${button('goCheck',icon('cloud')+'ตรวจการเชื่อมต่อ','secondary')}</section><div class="go-layout"><section class="glass go-chat"><div class="go-chat-toolbar"><div id="go-connection">${goConnectionView()}</div><label>โปรเจกต์<select id="go-project" aria-label="โปรเจกต์ที่ต้องการสั่งโก">${state.projects.length?state.projects.map(p=>`<option value="${esc(p.id)}" ${p.id===goProjectId?'selected':''}>${esc(p.title)}</option>`).join(''):'<option value="">สร้างโปรเจกต์ก่อนเริ่มคุย</option>'}</select></label></div><div id="go-history" aria-live="polite">${goHistory()}</div><form id="go-form" class="go-composer"><label for="go-prompt">ให้โกช่วยอะไรในโปรเจกต์นี้?</label><textarea id="go-prompt" class="go-input" data-project-id="${esc(goProjectId)}" name="prompt" maxlength="12000" rows="3" required placeholder="พิมพ์คำสั่งถึงโกตรงนี้…">${esc(goDrafts.get(goProjectId)||'')}</textarea><div><small>ส่งถึง GO ในแชต Codex ที่เชื่อมไว้ · คำสั่งจะใช้การตั้งค่าเดิมของแชต</small><button type="submit" class="btn primary" ${goSending||!goProjectId||goConnection.state!=='connected'?'disabled':''}>${icon('arrow')}${goSending?'กำลังส่ง…':'ส่งถึง GO'}</button></div></form></section><aside class="glass panel go-guide"><span class="project-icon">${icon('sparkles')}</span><h3>คู่คิดของคุณ อยู่ตรงนี้</h3><p>เลือกโปรเจกต์ แล้วบอกสิ่งที่ต้องการให้โกทำได้เลย</p><div><b>01</b><span>พิมพ์คำสั่งที่ต้องการ</span></div><div><b>02</b><span>กด “ส่งถึง GO”</span></div><div><b>03</b><span>ดูสถานะและคำตอบในแอป</span></div><small>สถานะส่งถึงแชต หมายถึง Codex รับข้อความแล้ว ส่วนผลการทำงานจะขึ้นเมื่อโกตอบกลับจริง</small>${!state.projects.length?button('new',icon('plus')+'สร้างโปรเจกต์แรก','secondary full'):''}</aside></div>`;
}
function mergeEditor(base,edited,current) {
  const merged=mergeEdits(base,edited,current,editorApproved);
  if(!merged.conflicts.length){$('.edit-conflict')?.remove();return merged.value;}
  lastConflict={keys:merged.conflicts,current:structuredClone(current)};
  const labels={assetStage:'สถานะไฟล์',assetVersion:'รุ่นไฟล์',type:'รูปแบบ',value:'ไฟล์หรือตำแหน่ง',category:'ประเภทงาน',tracking:'ข้อมูลติดตามเฉพาะกลุ่ม',title:'ชื่อ',description:'คำอธิบาย',icon:'ไอคอน',status:'สถานะ',lead:'ผู้ช่วย',autonomy:'ระดับร่วมงาน',hoursSaved:'เวลาที่ได้คืน',milestone:'ก้าวถัดไป',blocker:'จุดติดขัด / สิ่งที่รอ',pinnedToday:'โฟกัสวันนี้',handoffOwner:'ผู้ถือไม้ผลัด',goalHours:'เป้าหมายชั่วโมง',hourlyRate:'มูลค่าเวลาต่อชั่วโมง',futurePurpose:'เป้าหมายอนาคต',workflow:'เส้นทางงาน',note:'บันทึก',fields:'ฟิลด์เพิ่มเติม',name:'ชื่อผลงาน',url:'ลิงก์',projectId:'โปรเจกต์',revenue:'ยอดขาย'};
  $('.edit-conflict')?.remove();
  const warning=document.createElement('div');warning.className='edit-conflict';warning.setAttribute('role','alert');
  warning.innerHTML=`<strong>มีการแก้ไขข้อมูลเดียวกันระหว่างที่คุณพิมพ์</strong><p>ร่างของคุณยังอยู่ เลือกค่าที่ต้องการสำหรับฟิลด์ด้านล่าง</p>${merged.conflicts.map(k=>`<div><b>${esc(labels[k]||k)}</b><small>ค่าล่าสุด: ${esc(typeof current[k]==='object'?JSON.stringify(current[k]):current[k])}</small><small>ร่างของคุณ: ${esc(typeof edited[k]==='object'?JSON.stringify(edited[k]):edited[k])}</small></div>`).join('')}<div class="button-row">${button('keepMyEdits','ใช้ร่างของฉันในฟิลด์เหล่านี้','secondary')}${button('dismissConflict','แก้ร่างต่อ','text')}</div>`;
  $('.modal form').append(warning);warning.scrollIntoView({block:'nearest'});
  throw new Error('ยังไม่บันทึก: มีการแก้ฟิลด์เดียวกัน ร่างของคุณยังอยู่');
}
function button(action,label,kind='primary',extra='') {return `<button type="button" class="btn ${kind}" data-action="${action}" ${extra}>${label}</button>`;}
function bar(value) {return `<div class="progress"><span style="width:${Math.max(0,Math.min(100,value))}%"></span></div>`;}
function badge(status) {const shown=canonicalStatus(status),label=Object.hasOwn(statuses,shown)?statuses[shown]:status;return `<span class="badge ${esc(shown)}" title="${esc(label)}"><i></i><code>${esc(status||'ไม่ระบุ')}</code></span>`;}
function defaultDetailTab(p) {
 const z=projectZone(p);
 if(z==='upcoming')return 'plan';
 if(z==='on_light')return 'onlight';
 return 'execute';
}
function route(next,id=null,forcedTab=null) {
 const wasDetail=!!projectId;
 const normalizeTab=v=>(['on_future','upcoming','on_path','on_light'].includes(v)?v:v==='sun'?'on_path':v==='moon'?'on_light':v==='crystal'?'upcoming':'on_future');
 if(id&&!wasDetail){projectListOrigin=page==='go'?'go':normalizeTab(dashboardTab);returnFilters={query,filter,categoryFilter,scopeFilter,quickFilter,projectSort,dashboardTab,filtersOpen};}
 if(id){const target=state.projects.find(p=>p.id===id)||{};if(forcedTab){detailTab=forcedTab;}else if(projectId!==id){detailTab=defaultDetailTab(target);}taskOwnerFilter='all';page=projectArea(target);projectId=id;}
 else if(next==='go'){page='go';projectId=null;}
 else{
  page='portfolio';projectId=null;
  const targetTab=normalizeTab(next);
  if(wasDetail&&targetTab===projectListOrigin&&returnFilters)({query,filter,categoryFilter,scopeFilter,quickFilter,projectSort,dashboardTab,filtersOpen}=returnFilters);
  else{dashboardTab=targetTab;scopeFilter='all';query='';filter='all';categoryFilter='all';quickFilter='all';}
 }
 journalOffset=0;journalTaskId=null;
 if(!id)returnFilters=null;
 render();window.scrollTo(0,0);
}
function shell(content) {
 const onBoard=!projectId&&page!=='go';
 const activeZone=typeof dashboardTab==='string'?dashboardTab:'on_future';
 const navItems=[
  ['on_future','On Future'],
  ['upcoming','Upcoming Project'],
  ['on_path','On Path'],
  ['on_light','On Light']
 ];
 return `<header class="stitch-header"><div class="stitch-header-inner"><button class="stitch-brand" type="button" data-action="zone" data-zone="on_future" aria-label="Dear My Future — เปิด On Future"><span class="brand-mark">${icon('folder')}</span><strong>Dear My Future</strong></button><nav class="scope-nav" aria-label="โซนจัดการงานหลัก">${navItems.map(([key,label])=>{const active=onBoard&&activeZone===key;return `<button type="button" data-action="zone" data-zone="${key}" class="scope-link ${active?'selected':''}" ${active?'aria-current="page"':''}><span>${label}</span></button>`;}).join('')}</nav><div class="header-actions"><span class="revision-pill">rev ${revision}</span>${button('purposeEdit',icon('leaf')+'<span>เป้าหมายอนาคต</span>','text','title="อ่านและแก้เป้าหมายอนาคต"')}${button('export',icon('download'),'quiet','aria-label="สำรองข้อมูล" title="สำรองข้อมูล"')}${button('settings',icon('settings'),'quiet','aria-label="ตั้งค่าพื้นที่ของฉัน" title="ตั้งค่าพื้นที่ของฉัน"')}</div></div></header><div class="workspace stitch-workspace"><main>${content}<footer class="page-footer"><span>Dear My Future · บอร์ดกลางงานทุกช่วง</span><span>BUILD TODAY. LIVE TOMORROW.</span></footer></main></div>`;
}
function projectCard(p) {
  const value=progress(p),done=p.tasks.filter(t=>t.done).length;
  return `<button class="project-card glass area-${projectArea(p)}" data-action="project" data-id="${esc(p.id)}"><div class="card-top"><span class="project-icon ${esc(p.icon)}">${icon(p.icon)}</span>${badge(p.status)}</div><small class="category-label">${esc(categories[p.category||'general'])}</small><h3>${esc(p.title)}</h3><p class="description">${esc(p.description || 'ทุกโปรเจกต์ เริ่มต้นจากความตั้งใจหนึ่งอย่าง')}</p><div class="progress-label"><span>ความคืบหน้า</span><strong>${value}<small>%</small></strong></div>${bar(value)}<div class="card-meta"><span>${icon('check')}${done}/${p.tasks.length} งาน</span><span>${icon('clock')}${num(p.hoursSaved)} ชม.</span></div><div class="milestone"><span>${icon('flag')}<small>ก้าวถัดไป</small><b>${esc(p.milestone || 'กำหนดเป้าหมายถัดไป')}</b></span>${icon('arrow')}</div></button>`;
}
function boardView(area) {
 const list=state.projects.filter(p=>projectArea(p)===area),sun=area==='sun';
 return `<section class="page-title"><div><span class="eyebrow">${sun?'SUN / IN PROGRESS':'MOON / FOLLOW UP'}</span><h1>${sun?'Sun — งานที่กำลังเดินหน้า':'Moon — ติดตามและพัฒนาต่อ'}</h1><p>${sun?'วางแผน ลงมือทำ และบันทึกความคืบหน้าของแต่ละโปรเจกต์':'งานที่เสร็จแล้ว งานติดตามผล และสิ่งที่กำลังพัฒนาต่อ'}</p></div><div class="title-actions"><span class="scope-total">${list.length} โปรเจกต์</span>${button('portfolio',icon('chart')+'ดูทุกโปรเจกต์ใน Dashboard','secondary')}${sun?button('new',icon('plus')+'โปรเจกต์ใหม่'):''}</div></section>${projectToolbar()}<section id="project-list">${projectList()}</section>`;
}
function sunView() {return boardView('sun');}
function projectBoardView(list) {
 const columns=projectBoard(list),labels={active:'กำลังทำ',testing:'พร้อมทดสอบ',waiting:'รอผล',other:'สถานะอื่น'};
 return `<div class="project-board-help"><p>กดการ์ดเพื่อเปิดรายละเอียดและงานย่อย เปิดลิงก์ทดสอบได้จากรายละเอียด</p><small>จัดกลุ่มเพื่อการมองเห็นเท่านั้น สถานะเดิมของโปรเจกต์ไม่เปลี่ยน${page!=='portfolio'?' · แสดงเฉพาะพื้นที่นี้':''}</small></div><div class="project-kanban" aria-label="บอร์ดโปรเจกต์">${Object.entries(labels).map(([key,label])=>`<section class="kanban-column kanban-${key}" data-board-column="${key}" aria-label="${label}"><header><h3>${label}</h3><span class="count">${columns[key].length}</span></header>${columns[key].map(p=>{const done=p.tasks.filter(t=>t.done).length,kind=p.milestone?.trim()?'Milestone':p.tasks.some(t=>!t.done)?'งานย่อย':'ยังไม่กำหนด',age=projectUpdateAge(p);return `<button class="kanban-card glass" type="button" data-action="project" data-id="${esc(p.id)}" aria-label="${esc('เปิดรายละเอียดโปรเจกต์: '+p.title)}"><div class="card-top"><span class="project-icon ${esc(p.icon)}">${icon(p.icon)}</span>${badge(p.status)}</div><h3>${esc(p.title)}</h3><div class="kanban-next"><small>งานถัดไป · ${kind}</small><p>${esc(nextProjectWork(p))}</p></div><div class="kanban-meta"><span>${done}/${p.tasks.length} งานย่อย</span><span>${key==='waiting'&&age!==null&&age>7?'ไม่อัปเดต '+age+' วัน':'อัปเดต '+esc(date(p.updatedAt))}</span></div><span class="kanban-open">เปิดรายละเอียด ${icon('arrow')}</span></button>`}).join('')||`<div class="kanban-empty">${icon(key==='testing'?'clock':'folder')}<b>ยังไม่มีรายการ</b><p>${key==='testing'?'ยังไม่มีสถานะพร้อมทดสอบในข้อมูลเดิม ระบบไม่ตีความว่าเสร็จแล้วคือพร้อมทดสอบ':'ยังไม่มีโปรเจกต์ที่ตรงกับตัวกรองในคอลัมน์นี้'}</p></div>`}</section>`).join('')}</div>`;
}
function projectLinksPanel(p) {
 const links=projectLinks(p);if(!links.length)return '';
 return `<section class="glass project-links"><h2>${icon('link')}ลิงก์ของโปรเจกต์</h2><p>กดเพื่อเปิดลิงก์ในเบราว์เซอร์</p><div class="button-row">${links.map(link=>button('openUrl',icon('link')+'เปิด '+esc(link.label),'secondary',`data-url="${esc(link.url)}" title="${esc(link.url)}"`)).join('')}</div></section>`;
}
function handoffChip(handoff) {
 const i=handoff==='ai'?'sparkles':handoff==='founder'?'user':'flag';
 return `<span class="handoff-chip handoff-${esc(handoff)}">${icon(i)}${esc(handoffShort[handoff]||handoffShort.none)}</span>`;
}
function roadmapMiniTrack(p) {
 const sum=projectRoadmapSummary(p);
 if(!sum.steps.length){
  const next=nextProjectWork(p);
  return `<div class="roadmap-track-empty"><span class="roadmap-now-tag">ยังไม่วางเฟส</span><p>${esc(next)}</p><small>เปิดโปรเจกต์เพื่อเพิ่มขั้นตอนใน “เส้นทางการทำงาน” ให้คนกับ AI เห็นแผนเดียวกัน</small></div>`;
 }
 const nodes=sum.steps.map((step,i)=>{
  const cls=step.status==='done'?'is-done':step.status==='active'?'is-active':step.status==='paused'?'is-paused':'is-planned';
  const marker=step.status==='done'?icon('check'):String(i+1);
  return `<div class="roadmap-node ${cls}" title="${esc(step.title)} (${esc(stepStatuses[step.status]||step.status)})"><span class="roadmap-dot">${marker}</span><span class="roadmap-node-title">${esc(step.title)}</span>${step.targetDate?`<small class="roadmap-node-date">${esc(date(step.targetDate))}</small>`:''}</div>`;
 }).join('');
 const focusStep=sum.activeStep||sum.nextStep;
 const focusLabel=sum.activeStep?(sum.activeStep.status==='paused'?'พักอยู่ที่ขั้น':'กำลังทำตอนนี้'):sum.nextStep?'ก้าวถัดไป':'ครบทุกขั้นแล้ว';
 return `<div class="roadmap-nodes" aria-label="เส้นทางโร้ดแมพ">${nodes}</div><div class="roadmap-focus-note"><span class="roadmap-now-tag ${sum.activeStep?'active':''}">${esc(focusLabel)}</span><b>${esc(focusStep?focusStep.title:'ทุกขั้นตอนเสร็จสมบูรณ์')}</b>${focusStep?.note?`<small>${esc(focusStep.note.length>140?focusStep.note.slice(0,140)+'…':focusStep.note)}</small>`:''}</div>`;
}
function projectRoadmapView(list) {
 const lanes=roadmapStages(list);
 const defs=[
  ['now','Now · กำลังทำตอนนี้','active · developing','rocket'],
  ['followup','Next / Follow-up · ติดตามและพัฒนาต่อ','tracking · review','clock'],
  ['later','Later · วางแผน / พักไว้ก่อน','planning · paused','map'],
  ['done','Shipped · เสร็จแล้ว','completed','check']
 ];
 const visibleLanes=defs.filter(([key])=>lanes[key].length>0||(key==='now'&&list.length===0));
 return `<div class="project-board-help"><p>แผนที่กลางระหว่างคุณกับ AI — เห็นชัดว่าโปรเจกต์ไหนจบขั้นไหน กำลังยืนอยู่จุดไหน และใครถือไม้ผลัด</p><small>จัดกลุ่มตามจังหวะโร้ดแมพเพื่อความเข้าใจตรงกัน · สถานะเดิมของโปรเจกต์ไม่ถูกเปลี่ยน${page!=='portfolio'?' · แสดงเฉพาะพื้นที่นี้':''}</small></div>
 <div class="roadmap-lanes" aria-label="มุมมองโร้ดแมพ">${visibleLanes.map(([key,title,hint,ic])=>`<section class="roadmap-lane lane-${key}" data-roadmap-lane="${key}"><header class="roadmap-lane-head"><div>${icon(ic)}<h3>${esc(title)}</h3><small>${esc(hint)}</small></div><span class="count">${lanes[key].length} โปรเจกต์</span></header><div class="roadmap-rows">${lanes[key].map(p=>{
  const sum=projectRoadmapSummary(p),doneTasks=p.tasks.filter(t=>t.done).length;
  return `<article class="roadmap-row glass"><div class="roadmap-row-head"><div class="roadmap-row-title"><span class="project-icon ${esc(p.icon)}">${icon(p.icon)}</span><div><button type="button" class="roadmap-title-btn" data-action="project" data-id="${esc(p.id)}">${esc(p.title)}</button><div class="roadmap-row-badges">${badge(p.status)}${handoffChip(sum.handoff)}<span class="scope-total">${projectArea(p)==='sun'?'Sun':'Moon'}</span></div></div></div><div class="roadmap-row-actions">${button('copyRoadmapContext',icon('copy')+'คัดลอกให้ AI','secondary',`data-id="${esc(p.id)}" title="คัดลอกบริบทโร้ดแมพของโปรเจกต์นี้ไปวางให้ AI"`)}${button('project','เปิดรายละเอียด '+icon('arrow'),'text',`data-id="${esc(p.id)}"`)}<button type="button" class="icon-btn subtle" data-action="editProject" data-id="${esc(p.id)}" aria-label="แก้ไขโปรเจกต์ ${esc(p.title)}" title="แก้ไขโปรเจกต์">${icon('edit')}</button><button type="button" class="icon-btn subtle danger-icon" data-action="deleteProject" data-id="${esc(p.id)}" aria-label="ลบโปรเจกต์ ${esc(p.title)}" title="ลบโปรเจกต์">${icon('trash')}</button></div></div><div class="roadmap-row-track">${roadmapMiniTrack(p)}</div><footer class="roadmap-row-meta"><span>${icon('check')}ความคืบหน้า ${sum.stepProgress}% ${sum.steps.length?`(${sum.doneSteps.length}/${sum.steps.length} ขั้น)`:`(${doneTasks}/${p.tasks.length} งาน)`}</span><span>${icon('user')}ฉันค้าง ${sum.founderTasks.length} · ${icon('sparkles')}AI ค้าง ${sum.aiTasks.length}</span><span>${icon('clock')}อัปเดต ${esc(date(p.updatedAt))}</span></footer></article>`;
 }).join('')}</div></section>`).join('')}</div>`;
}
function northStarBanner() {
 const purpose=(state.settings.futurePurpose||'').trim();
 return `<section class="north-star compact"><div class="north-star-inline"><span class="north-star-label">${icon('leaf')}เป้าหมายร่วม</span><p>${purpose?esc(purpose):'ยังไม่ได้เขียนเป้าหมายอนาคต — กดเพิ่มเพื่อให้ทั้งคุณและ AI ยึดเข็มทิศเดียวกัน'}</p></div><div class="north-star-actions">${button('purposeEdit',icon('edit')+(purpose?'แก้ไข':'เขียนเป้าหมาย'),'text')}</div></section>`;
}
function roadmapFocusStrip(p) {
 const sum=projectRoadmapSummary(p);
 const nowText=sum.activeStep?sum.activeStep.title:(p.milestone?.trim()||'ยังไม่ได้ระบุขั้นตอนที่กำลังทำ');
 const nowSub=sum.activeStep?(sum.activeStep.targetDate?`เป้าหมาย ${date(sum.activeStep.targetDate)}`:(sum.activeStep.note?sum.activeStep.note.slice(0,90)+(sum.activeStep.note.length>90?'…':''):'ขั้นที่ '+(sum.activeIndex+1)+' จาก '+sum.steps.length)):(sum.steps.length?'เลือกขั้นใน “เส้นทางโร้ดแมพ” เป็นกำลังทำ':'เพิ่มขั้นตอนในเส้นทางโร้ดแมพเพื่อให้ AI ยึดโฟกัสตรงกัน');
 const nextText=sum.nextStep?sum.nextStep.title:(sum.steps.length&&sum.doneSteps.length===sum.steps.length?'ครบทุกขั้นตอนแล้ว':'ยังไม่ระบุขั้นถัดไป');
 const handoverBtn=sum.handoff==='ai'
  ?button('handoverToggle',icon('user')+'รับกลับมาทำเอง','secondary handover-btn to-me',`data-id="${esc(p.id)}" data-target="founder"`)
  :button('handoverToggle',icon('sparkles')+'ส่งไม้ต่อให้ AI','primary handover-btn to-ai',`data-id="${esc(p.id)}" data-target="ai"`);
 const pinBtn=projectZone(p)==='on_path'?button('togglePinToday',icon('pin')+(p.pinnedToday?'โฟกัสวันนี้':'ปักหมุดวันนี้'),p.pinnedToday?'secondary is-pinned-btn':'text',`data-id="${esc(p.id)}" aria-pressed="${Boolean(p.pinnedToday)}"`):'';
 return `<section class="focus-strip compact" aria-label="จุดโฟกัสร่วมระหว่างคุณกับ AI"><div class="focus-strip-head"><div><span class="focus-kicker">จุดโฟกัสร่วมของคุณกับ AI</span></div><div class="focus-strip-actions">${pinBtn}${button('previewRoadmapContext',icon('file')+'ดูตัวอย่างบริบท AI','text',`data-id="${esc(p.id)}"`)}</div></div><div class="focus-strip-grid"><div class="focus-cell tone-now"><small>${icon('rocket')}กำลังทำตอนนี้ (NOW)</small><strong>${esc(nowText)}</strong><span>${esc(nowSub)}</span></div><div class="focus-cell tone-handoff"><small>${icon('flag')}ผู้ถือไม้ผลัด (HANDOFF)</small><div class="focus-handoff-row">${handoffChip(sum.handoff)}${handoverBtn}</div><span>งานค้าง: ฉัน ${sum.founderTasks.length} · AI ${sum.aiTasks.length}</span></div><div class="focus-cell tone-next"><small>${icon('arrow')}ก้าวถัดไป (NEXT)</small><strong>${esc(nextText)}</strong><span>${sum.steps.length?`เสร็จแล้ว ${sum.doneSteps.length}/${sum.steps.length} ขั้น (${sum.stepProgress}%)`:`ความคืบหน้างานย่อย ${progress(p)}%`}</span></div></div>${renderBlockerBar(p)}</section>`;
}
function collectionScope() {return page==='portfolio'?scopeFilter:page;}
function collectionZone() {
 if(page!=='portfolio')return 'all';
 return ['upcoming','on_path','on_light'].includes(dashboardTab)?dashboardTab:'all';
}
function collectionOptions(extra={}) {return {scope:collectionScope(),zone:collectionZone(),status:filter,category:categoryFilter,query,quick:quickFilter,sort:projectSort,...extra};}
function quickFilterButtons() {
 const base=selectProjects(state.projects,collectionOptions({quick:'all'})),labels={all:'ทั้งหมด',links:'มีลิงก์ใช้งาน',stale:'รอผล · ไม่อัปเดตเกิน 7 วัน','no-next':'ยังไม่มีงานถัดไป'};
 return Object.entries(labels).map(([key,label])=>`<button type="button" class="chip ${quickFilter===key?'selected':''}" data-action="quickProjectFilter" data-quick="${key}" aria-pressed="${quickFilter===key}" ${key==='stale'?'title="นับจากอัปเดตล่าสุด ไม่ใช่วันเริ่มรอผล"':''}>${esc(label)} <span>${key==='all'?base.length:selectProjects(base,{quick:key}).length}</span></button>`).join('');
}
function refreshProjectResults() {
 if(!$('#project-list'))return;$('#project-list').innerHTML=projectList();const count=$('#project-result-count');if(count)count.textContent=selectProjects(state.projects,collectionOptions()).length;const quick=$('#quick-filters');if(quick)quick.innerHTML=quickFilterButtons();const note=$('#stale-filter-note');if(note)note.hidden=quickFilter!=='stale';
}
function projectToolbar() {
 const scope=collectionScope(),raw={planning:'วางแผน',active:'กำลังทำ',developing:'กำลังพัฒนา',tracking:'ติดตามผล',review:'ติดตามผล (เดิม)',paused:'พัก',completed:'เสร็จแล้ว'};
 const visible=Object.entries(raw).filter(([status])=>scope==='all'||projectArea({status})===scope),shown=selectProjects(state.projects,collectionOptions()).length;
 const views=[['roadmap','map','โร้ดแมพ'],['list','file','รายการ'],['board','folder','บอร์ด']];
 const activeFilters=(categoryFilter!=='all'?1:0)+(filter!=='all'?1:0)+(quickFilter!=='all'?1:0)+(projectSort!=='updated'?1:0);
 return `<section class="collection-toolbar compact"><div class="toolbar-primary"><div class="view-switch" role="group" aria-label="มุมมองโปรเจกต์">${views.map(([view,ic,label])=>`<button type="button" data-action="projectView" data-view="${view}" aria-pressed="${projectView===view}">${icon(ic)}${label}</button>`).join('')}</div><div class="toolbar-right"><span class="search compact-search">${icon('search')}<input id="project-search" placeholder="ค้นหาโปรเจกต์…" value="${esc(query)}" aria-label="ค้นหาโปรเจกต์"></span><button type="button" class="btn secondary filter-toggle-btn ${filtersOpen||activeFilters?'is-active':''}" data-action="toggleFilters" aria-expanded="${filtersOpen}">ตัวกรองและเรียง${activeFilters?` (${activeFilters})`:''}</button><span class="result-count"><b id="project-result-count">${shown}</b> รายการ</span></div></div><div class="toolbar-drawer" ${filtersOpen?'':'hidden'}><div class="toolbar-drawer-grid"><label class="control-field"><span>ประเภท</span><select id="category-filter" aria-label="ประเภทโปรเจกต์"><option value="all">ทุกประเภท</option>${Object.entries(categories).map(([v,label])=>`<option value="${v}" ${categoryFilter===v?'selected':''}>${label}</option>`).join('')}</select></label><label class="control-field"><span>สถานะเดิม</span><select id="project-filter" aria-label="กรองสถานะ"><option value="all">ทุกสถานะ</option>${visible.map(([v,l])=>`<option value="${v}" ${filter===v?'selected':''}>${v} · ${l}</option>`).join('')}</select></label><label class="control-field"><span>เรียงลำดับ</span><select id="project-sort" aria-label="เรียงโปรเจกต์">${[['updated','อัปเดตล่าสุด'],['name','ชื่อโปรเจกต์'],['status','สถานะเดิม']].map(([v,label])=>`<option value="${v}" ${projectSort===v?'selected':''}>${label}</option>`).join('')}</select></label></div><div class="toolbar-drawer-bottom"><div class="quick-filters" id="quick-filters" aria-label="กรองด่วน">${quickFilterButtons()}</div>${button('clearFilter','ล้างตัวกรอง','text')}</div><p id="stale-filter-note" class="filter-note" ${quickFilter!=='stale'?'hidden':''}>นับจากอัปเดตล่าสุด ไม่ใช่วันเริ่มรอผล</p></div></section>`;
}
function projectList() {
 const scope=collectionScope();
 let list=selectProjects(state.projects,collectionOptions());
 if(page==='portfolio'&&dashboardTab==='on_path'){
  if(onPathHandoffFilter==='pinned')list=list.filter(p=>Boolean(p.pinnedToday));
  else if(onPathHandoffFilter==='blocked')list=list.filter(p=>Boolean(String(p.blocker||'').trim()));
  else if(onPathHandoffFilter!=='all')list=list.filter(p=>projectRoadmapSummary(p).handoff===onPathHandoffFilter);
  list=[...list].sort((a,b)=>Number(Boolean(b.pinnedToday))-Number(Boolean(a.pinnedToday)));
 }
 const filtered=!!query||filter!=='all'||categoryFilter!=='all'||quickFilter!=='all'||(dashboardTab==='on_path'&&onPathHandoffFilter!=='all');
 if(!list.length){
  if(!filtered&&dashboardTab==='on_path'){
   return `<div class="empty-projects glass"><div class="empty-art">${icon('rocket')}</div><h3>ยังไม่มีโปรเจกต์ที่กำลังดำเนินการใน On Path</h3><p>สร้างและวางแผนที่ฝั่ง Upcoming Project แล้วกด “ส่งเข้า On Path” โปรเจกต์จะวิ่งมาแสดงที่นี่พร้อมโร้ดแมพและไม้ผลัดทันที</p>${button('zone',icon('plus')+'ไปที่ Upcoming Project','primary','data-zone="upcoming"')}</div>`;
  }
  return `<div class="empty-projects glass"><div class="empty-art">${icon(query?'search':scope==='moon'?'moon':'sun')}</div><h3>${filtered?'ยังไม่พบโปรเจกต์ที่ตรงกัน':'ยังไม่มีโปรเจกต์ในส่วนนี้'}</h3><p>${filtered?'เปลี่ยนคำค้นหาหรือตัวกรองได้':'เริ่มวางแผนโปรเจกต์แรกได้ที่ฝั่ง Upcoming Project'}</p>${filtered?button('clearFilter','ล้างตัวกรอง','secondary'):button('zone',icon('plus')+'ไปสร้างใน Upcoming Project','primary','data-zone="upcoming"')}</div>`;
 }
 if(projectView==='roadmap'){
  if(page==='portfolio'&&dashboardTab==='on_path'&&typeof onPathExecutionList==='function')return onPathExecutionList(list);
  if(typeof projectRoadmapView==='function')return projectRoadmapView(list);
 }
 if(projectView==='board')return projectBoardView(list);
 return `<div class="project-list-help">กดแถวโปรเจกต์เพื่อเปิดรายละเอียดและงานย่อย เปิดลิงก์ทดสอบได้จากรายละเอียด</div><div class="glass dashboard-table"><table><thead><tr><th>โปรเจกต์</th><th>ประเภท</th><th>สถานะ</th><th>จุดปัจจุบัน / งานถัดไป</th><th>ความคืบหน้า / อัปเดต</th><th>จัดการ</th></tr></thead><tbody>${list.map(p=>{const sum=typeof projectRoadmapSummary==='function'?projectRoadmapSummary(p):null;const pType=resolveProjectType(p);const phaseHint=sum&&sum.activeStep?`ขั้น ${sum.activeIndex+1}/${sum.steps.length}: ${sum.activeStep.title}`:p.milestone?.trim()?'Milestone':p.tasks.some(t=>!t.done)?'งานย่อยถัดไป':'ยังไม่กำหนด';const nextCopy=sum&&sum.activeStep?sum.activeStep.title:nextProjectWork(p);return `<tr data-action="project" data-id="${esc(p.id)}"><td><button class="table-project" type="button" data-action="project" data-id="${esc(p.id)}" aria-label="${esc('เปิดรายละเอียดโปรเจกต์: '+p.title)}">${icon(p.icon)}<span>${esc(p.title)}<small>${esc(zoneMeta[projectZone(p)]?.label||'')}</small></span></button></td><td><span class="table-scope">${esc(pType.short)}</span></td><td>${badge(p.status)}</td><td class="table-next" title="${esc(nextCopy)}"><small>${esc(phaseHint)}</small><p>${esc(nextCopy)}</p></td><td class="table-progress"><b>${p.tasks.filter(t=>t.done).length}/${p.tasks.length} งานย่อย</b><small>${esc(date(p.updatedAt))}</small></td><td class="table-actions"><div class="table-row-actions">${button('project','เปิด '+icon('arrow'),'text',`data-id="${esc(p.id)}"`)}<button type="button" class="icon-btn subtle" data-action="editProject" data-id="${esc(p.id)}" aria-label="แก้ไขโปรเจกต์ ${esc(p.title)}" title="แก้ไข">${icon('edit')}</button><button type="button" class="icon-btn subtle danger-icon" data-action="deleteProject" data-id="${esc(p.id)}" aria-label="ลบโปรเจกต์ ${esc(p.title)}" title="ลบโปรเจกต์">${icon('trash')}</button></div></td></tr>`;}).join('')}</tbody></table></div>`;
}
function safeLinkUrl(raw) {
 const trimmed=String(raw||'').trim();
 if(!/^https?:\/\/\S+$/i.test(trimmed))return null;
 try{const u=new URL(trimmed);if((u.protocol==='http:'||u.protocol==='https:')&&u.hostname&&!u.username&&!u.password)return u.href;}catch{}
 return null;
}
function renderEvidenceBox(raw) {
 const text=String(raw||'').trim();
 if(!text)return '';
 const lines=text.split(/\n+/).map(l=>l.trim()).filter(Boolean);
 return lines.map(line=>{
  const direct=safeLinkUrl(line);
  if(direct)return `<button type="button" class="evidence-link" data-action="openUrl" data-url="${esc(direct)}">${icon('link')}<span>${esc(direct)}</span></button>`;
  return `<p class="evidence-line">${esc(line)}</p>`;
 }).join('');
}
function renderKeyValuesBox(raw) {
 const text=String(raw||'').trim();
 if(!text)return '';
 const lines=text.split(/\n+/).map(l=>l.trim()).filter(Boolean);
 return `<div class="kv-grid">${lines.map(line=>{
  const idx=line.indexOf(':');
  if(idx>0&&idx<line.length-1){
   const k=line.slice(0,idx).trim(),v=line.slice(idx+1).trim();
   return `<div class="kv-item"><small>${esc(k)}</small><b>${esc(v)}</b></div>`;
  }
  return `<div class="kv-item kv-plain"><b>${esc(line)}</b></div>`;
 }).join('')}</div>`;
}
function detailView() {
  const p=state.projects.find(p=>p.id===projectId);
  if(!p){projectId=null;return portfolioView();}
  const value=progress(p),done=p.tasks.filter(t=>t.done),open=p.tasks.filter(t=>!t.done);
  const founderOpen=open.filter(t=>t.assignedTo!=='ai'),aiOpen=open.filter(t=>t.assignedTo==='ai');
  const shownOpen=taskOwnerFilter==='founder'?founderOpen:taskOwnerFilter==='ai'?aiOpen:open;
  const features=Array.isArray(p.features)?p.features:[],systems=Array.isArray(p.systems)?p.systems:[],acceptance=Array.isArray(p.acceptance)?p.acceptance:[],steps=Array.isArray(p.workflow)?p.workflow:[];
  const releases=Array.isArray(p.releases)?p.releases:[],bugs=Array.isArray(p.bugs)?p.bugs:[],feedbacks=Array.isArray(p.feedbacks)?p.feedbacks:[];
  const openBugs=bugs.filter(b=>b.status!=='fixed'),fixedBugs=bugs.filter(b=>b.status==='fixed');
  const newFeedbacks=feedbacks.filter(f=>(f.status||'new')==='new');
  const currentVersion=releases[0]?.version||p.tracking?.version||'ยังไม่ระบุเวอร์ชัน';
  const liveWebUrl=safeLinkUrl(p.tracking?.environment);
  const zone=projectZone(p);
  const zoneLabel=zoneMeta[zone]?.label||'Upcoming Project';
  const passedAcc=acceptance.filter(a=>a.passed).length;
  const stepsWithProof=steps.filter(s=>String(s.evidence||'').trim()||String(s.keyValues||'').trim()).length;
  const reportsCount=state.reports.filter(r=>r.projectId===p.id).length;
  const tasks = list => list.map(t=>`<div class="task-row"><label><input type="checkbox" data-task="${esc(t.id)}" ${t.done?'checked':''}><span>${esc(t.title)}</span></label><span class="assignee">${icon(t.assignedTo==='ai'?'sparkles':'user')}${t.assignedTo==='ai'?'AI':'ฉัน'}</span>${button('progressTask',icon('edit')+'บันทึก','text task-log-button',`data-id="${esc(t.id)}"`)}${button('cantrySendTask',icon('rocket')+'CANTRY','text task-log-button',`data-id="${esc(t.id)}"`)}<button class="icon-btn subtle danger-icon" data-action="deleteTask" data-id="${esc(t.id)}" aria-label="ลบงาน" title="ลบงานย่อย">${icon('trash')}</button></div>`).join('');
  const tabs=[
    ['plan','file','01. วางแผน',features.length+systems.length],
    ['execute','map','02. ลงมือ',steps.length+open.length],
    ['review','check','03. ตรวจรับ',acceptance.length],
    ['onlight','sun','04. On Light · ระยะยาว',releases.length+openBugs.length+newFeedbacks.length],
    ['manage','settings','ตั้งค่า & ตัวเชื่อม',p.fields.length]
  ];
  const tabBar=`<nav class="dashboard-subtabs detail-subtabs stage-subtabs" aria-label="ขั้นตอนการทำงานในโปรเจกต์">${tabs.map(([tab,ic,label,count])=>`<button type="button" class="subtab-btn ${tab==='manage'?'subtab-utility':''} ${detailTab===tab?'selected':''}" data-action="detailTab" data-tab="${tab}" aria-pressed="${detailTab===tab}">${icon(ic)}<span>${label}</span>${count?`<span class="subtab-count">${count}</span>`:''}</button>`).join('')}</nav>`;

  const planSection=`<div class="detail-tab-stack">
    <section class="glass panel plan-features-panel">
      <div class="section-heading"><div><h2>ฟีเจอร์ที่วางแผนไว้</h2><p class="section-subtitle">กำหนดขอบเขตให้ชัดว่าต้องทำอะไรบ้าง เพื่อไม่ให้ทั้งคุณและ AI หลุดสโคป</p></div><span class="stage-counter">${features.filter(f=>f.done).length}/${features.length} พร้อม</span></div>
      <form id="feature-form" class="inline-stage-form cols-feature">
        <input name="title" placeholder="ชื่อฟีเจอร์ เช่น ระบบล็อกอิน, ส่งออก PDF…" maxlength="200" required aria-label="ชื่อฟีเจอร์">
        <select name="priority" aria-label="ระดับความสำคัญ"><option value="must">จำเป็น (Must)</option><option value="should">ควรมี (Should)</option><option value="later">เฟสถัดไป (Later)</option></select>
        <input name="note" placeholder="เงื่อนไข / หมายเหตุสั้น (ไม่บังคับ)" maxlength="1000" aria-label="หมายเหตุฟีเจอร์">
        <button class="btn primary" type="submit">${icon('plus')}เพิ่ม</button>
      </form>
      <div class="stage-list">${features.length?features.map(f=>`<div class="stage-item ${f.done?'is-done':''}"><label class="stage-check"><input type="checkbox" data-feature-done="${esc(f.id)}" ${f.done?'checked':''}><span class="stage-item-title">${esc(f.title)}</span></label><span class="prio-tag prio-${esc(f.priority||'must')}">${esc(featurePriorities[f.priority||'must']||'จำเป็น')}</span>${f.note?`<p class="stage-item-note">${esc(f.note)}</p>`:''}<button type="button" class="icon-btn subtle danger-icon" data-action="deleteFeature" data-id="${esc(f.id)}" aria-label="ลบฟีเจอร์" title="ลบฟีเจอร์">${icon('trash')}</button></div>`).join(''):'<div class="inline-empty">ยังไม่ได้ระบุฟีเจอร์หลัก — เพิ่มรายการฟีเจอร์ที่ต้องการในรอบนี้ได้เลย</div>'}</div>
    </section>
    <section class="glass panel plan-systems-panel">
      <div class="section-heading"><div><h2>ระบบและเครื่องมือที่เลือกใช้</h2><p class="section-subtitle">ล็อกเทคโนโลยี ฐานข้อมูล หรือบริการที่ตกลงใช้ เพื่อให้ AI เขียนงานตรงสแต็กเดิมเสมอ</p></div><span class="stage-counter">${systems.length} ระบบ</span></div>
      <form id="system-form" class="inline-stage-form cols-system">
        <input name="name" placeholder="ชื่อระบบ / เครื่องมือ เช่น Node.js, SQLite, Tailwind…" maxlength="120" required aria-label="ชื่อระบบ">
        <input name="role" placeholder="บทบาท เช่น Backend, ฐานข้อมูล, UI" maxlength="120" aria-label="บทบาทของระบบ">
        <input name="note" placeholder="เหตุผล / เวอร์ชัน / ข้อจำกัด" maxlength="1000" aria-label="เหตุผลที่เลือกใช้">
        <button class="btn primary" type="submit">${icon('plus')}เพิ่ม</button>
      </form>
      <div class="systems-grid">${systems.length?systems.map(s=>`<article class="system-card"><div class="system-card-head"><div><strong>${esc(s.name)}</strong>${s.role?`<span class="system-role">${esc(s.role)}</span>`:''}</div><button type="button" class="icon-btn subtle danger-icon" data-action="deleteSystem" data-id="${esc(s.id)}" aria-label="ลบระบบ" title="ลบระบบ">${icon('trash')}</button></div>${s.note?`<p>${esc(s.note)}</p>`:''}</article>`).join(''):'<div class="inline-empty">ยังไม่ได้ระบุระบบที่เลือกใช้ — เพิ่มภาษา เฟรมเวิร์ก ฐานข้อมูล หรือเครื่องมือที่ตกลงใช้ร่วมกัน</div>'}</div>
    </section>
    <section class="glass panel brief-panel"><div class="section-heading"><h2>บรีฟและข้อตกลงโปรเจกต์</h2><div class="button-row">${button('copyBrief',icon('file')+'คัดลอกบรีฟเดิม','text')}${button('editProject',icon('edit')+'แก้บรีฟ','secondary',`data-id="${esc(p.id)}"`)}</div></div><p class="note-text">${esc(p.note||'จดเป้าหมาย เงื่อนไข หรือสิ่งที่ต้องส่งต่อให้ AI ไว้ในหน้าแก้ไขโปรเจกต์')}</p></section>
    ${CrystalUI?CrystalUI.renderProjectPanel({project:p,crystal:crystalState,esc,icon,button,date}):''}
  </div>`;

  const ownerFilterBar=`<div class="task-owner-switch" role="group" aria-label="กรองงานตามผู้รับผิดชอบ">${[['all','ทั้งหมด',open.length],['founder','ฝั่งฉัน',founderOpen.length],['ai','ฝั่ง AI',aiOpen.length]].map(([k,l,c])=>`<button type="button" data-action="taskOwnerFilter" data-owner="${k}" class="${taskOwnerFilter===k?'selected':''}" aria-pressed="${taskOwnerFilter===k}">${l} <span>${c}</span></button>`).join('')}</div>`;
  const executeSection=`<div class="detail-tab-stack">${workflowView(p)}<section class="glass panel tasks-panel"><div class="section-heading"><div><h2>งานย่อยระหว่างลงมือ</h2><p class="section-subtitle">แยกงานฝั่งฉันกับ AI ให้ชัดและติ๊กเสร็จได้ทันที</p></div>${ownerFilterBar}</div><form id="task-form" class="add-task" data-project-id="${esc(p.id)}"><input name="title" placeholder="เพิ่มงานย่อย…" maxlength="500" required aria-label="ชื่องานย่อย"><select name="assignedTo" aria-label="ผู้รับผิดชอบ"><option value="founder" ${taskOwnerFilter==='ai'?'':'selected'}>ฉัน</option><option value="ai" ${taskOwnerFilter==='ai'?'selected':''}>AI</option></select><button class="btn primary" aria-label="เพิ่มงาน">${icon('plus')}</button></form><div class="tasks">${tasks(shownOpen)||`<div class="inline-empty">${icon('leaf')}${taskOwnerFilter==='all'?'ยังไม่มีงานค้าง เพิ่มก้าวแรกของคุณได้เลย':'ไม่มีงานค้างในกลุ่มนี้'}</div>`}</div>${done.length?`<details class="completed-tasks"><summary>งานที่เสร็จแล้ว (${done.length})</summary>${tasks(done)}</details>`:''}</section>${projectLinksPanel(p)}${assetPanel(p)}</div>`;

  const proofSteps=steps.filter(s=>String(s.evidence||'').trim()||String(s.keyValues||'').trim());
  const reviewSection=`<div class="detail-tab-stack">
    <div class="review-readiness-bar">
      <div class="review-readiness-metrics">
        <span>โร้ดแมพเสร็จ <b>${steps.filter(s=>s.status==='done').length}/${steps.length}</b> ขั้น</span>
        <span class="status-sep" aria-hidden="true">·</span>
        <span>ขั้นที่มีหลักฐาน/ค่าสำคัญ <b>${stepsWithProof}/${steps.length}</b></span>
        <span class="status-sep" aria-hidden="true">·</span>
        <span>ผ่านตรวจรับ <b>${passedAcc}/${acceptance.length}</b> ข้อ</span>
      </div>
      <div class="review-readiness-actions">${zone!=='on_light'?button('moveOnLight',icon('sun')+'ขึ้น On Light (ติดตามระยะยาว)','primary',`data-id="${esc(p.id)}"`):button('moveOnPath',icon('rocket')+'กลับไป On Path (พัฒนาเพิ่ม)','secondary',`data-id="${esc(p.id)}"`)}</div>
    </div>
    <section class="glass panel acceptance-panel">
      <div class="section-heading"><div><h2>รายการตรวจรับ (Acceptance Checklist)</h2><p class="section-subtitle">ตรวจทีละข้อเทียบกับเป้าหมายและหลักฐานก่อนปิดงานหรือปล่อยใช้จริง</p></div><div class="button-row">${steps.length?button('importAcceptanceFromRoadmap',icon('map')+'ดึงจากโร้ดแมพ','secondary'):''}</div></div>
      <form id="acceptance-form" class="inline-stage-form cols-acceptance">
        <input name="title" placeholder="เกณฑ์ที่ต้องผ่าน เช่น ทดสอบสร้างโปรเจกต์แล้วบันทึกได้จริง…" maxlength="250" required aria-label="เกณฑ์ตรวจรับ">
        <input name="evidence" placeholder="หลักฐานการตรวจ / ลิงก์ / ผลทดสอบ (ไม่บังคับ)" maxlength="1000" aria-label="หลักฐานการตรวจ">
        <button class="btn primary" type="submit">${icon('plus')}เพิ่มเกณฑ์</button>
      </form>
      <div class="stage-list">${acceptance.length?acceptance.map(item=>`<div class="stage-item acceptance-row ${item.passed?'is-done':''}"><label class="stage-check"><input type="checkbox" data-acceptance-pass="${esc(item.id)}" ${item.passed?'checked':''}><span class="stage-item-title">${esc(item.title)}</span></label><span class="acc-status ${item.passed?'passed':'pending'}">${item.passed?'ผ่านแล้ว':'รอตรวจ'}</span>${item.evidence?`<div class="stage-item-evidence">${renderEvidenceBox(item.evidence)}</div>`:''}<button type="button" class="icon-btn subtle danger-icon" data-action="deleteAcceptance" data-id="${esc(item.id)}" aria-label="ลบรายการตรวจรับ" title="ลบรายการตรวจรับ">${icon('trash')}</button></div>`).join(''):'<div class="inline-empty">ยังไม่มีรายการตรวจรับ — เพิ่มเกณฑ์เอง หรือกด “ดึงจากโร้ดแมพ” เพื่อสร้างรายการตรวจอัตโนมัติ</div>'}</div>
    </section>
    <section class="glass panel evidence-audit-panel">
      <div class="section-heading"><div><h2>รวมหลักฐานและค่าสำคัญจากขั้นลงมือ</h2><p class="section-subtitle">ดึงหลักฐานและตัวเลขสำคัญที่บันทึกไว้ในแต่ละเฟสของโร้ดแมพมาตรวจรวมที่เดียว</p></div>${button('detailTab','ไปเพิ่มในขั้นลงมือ '+icon('arrow'),'text','data-tab="execute"')}</div>
      ${proofSteps.length?`<div class="audit-list">${proofSteps.map(s=>`<article class="audit-row"><header><strong>${esc(s.title)}</strong><span class="audit-step-state state-${esc(s.status)}">${esc(stepStatuses[s.status]||s.status)}</span></header><div class="step-proof-grid">${s.evidence?`<div class="proof-box"><small>หลักฐาน (Evidence)</small>${renderEvidenceBox(s.evidence)}</div>`:''}${s.keyValues?`<div class="proof-box kv-box"><small>ค่าสำคัญ (Key Values)</small>${renderKeyValuesBox(s.keyValues)}</div>`:''}</div></article>`).join('')}</div>`:'<div class="inline-empty">ยังไม่มีหลักฐานหรือค่าสำคัญในโร้ดแมพ — กดแก้ไขแต่ละขั้นตอนในแท็บ “02. ลงมือ” เพื่อแนบหลักฐานและค่าสำคัญ</div>'}
    </section>
    <section id="project-latest-update" class="latest-update" hidden></section>
    <section class="glass panel progress-panel"><div class="section-heading"><div><h2>ประวัติความคืบหน้า</h2><p class="section-subtitle">วันที่ ผู้บันทึก และงานที่เกี่ยวข้อง · เก็บต่อเนื่องในโปรเจกต์นี้</p></div>${button('progressNew',icon('plus')+'เพิ่มบันทึก','secondary')}</div><div id="progress-history" aria-live="polite">กำลังอ่านประวัติ…</div></section>
    <details class="legacy-reports glass panel"><summary>รายงานและกิจกรรมเดิม (${reportsCount})</summary>${state.reports.filter(r=>r.projectId===p.id).map(snapshotCard).join('')}${state.events.filter(e=>e.projectId===p.id).map(e=>`<p class="muted">${date(e.createdAt)} · ${esc(e.actor||'คุณ')} · ${esc(e.summary)}</p>`).join('')}</details>
  </div>`;

  const todayIso=new Date().toISOString().slice(0,10);
  const orderedBugs=[...openBugs,...fixedBugs];
  const onlightSection=`<div class="detail-tab-stack">
    <div class="review-readiness-bar onlight-summary-strip">
      <div class="review-readiness-metrics">
        <span>เวอร์ชันปัจจุบัน <b>${esc(currentVersion)}</b></span>
        <span class="status-sep" aria-hidden="true">·</span>
        <span>ประวัติเวอร์ชัน <b>${releases.length}</b></span>
        <span class="status-sep" aria-hidden="true">·</span>
        <span>บั๊กเปิด <b>${openBugs.length}</b> / แก้แล้ว <b>${fixedBugs.length}</b></span>
        <span class="status-sep" aria-hidden="true">·</span>
        <span>ฟีดแบ็กเว็บใหม่ <b>${newFeedbacks.length}</b>/${feedbacks.length}</span>
      </div>
      <div class="review-readiness-actions">${liveWebUrl?button('openUrl',icon('link')+'เปิดหน้าเว็บจริง','secondary',`data-url="${esc(liveWebUrl)}"`):''}${zone!=='on_light'?button('moveOnLight',icon('sun')+'ย้ายเข้า On Light','primary',`data-id="${esc(p.id)}"`):button('editProject',icon('edit')+'แก้ลิงก์/เวอร์ชัน','secondary',`data-id="${esc(p.id)}"`)}</div>
    </div>

    <section class="glass panel onlight-releases-panel">
      <div class="section-heading"><div><h2>เวอร์ชันและฟีเจอร์ที่เพิ่ม (Versions &amp; Releases)</h2><p class="section-subtitle">บันทึกเลขเวอร์ชัน วันที่ปล่อย และฟีเจอร์ที่เพิ่มในแต่ละรอบ เพื่อให้ AI รู้ประวัติของแอปครบทุกเวอร์ชัน</p></div><span class="stage-counter">${releases.length} เวอร์ชัน</span></div>
      <form id="release-form" class="inline-stage-form cols-release">
        <input name="version" placeholder="เวอร์ชัน เช่น v1.2.0" maxlength="60" required aria-label="เลขเวอร์ชัน">
        <input name="releasedAt" type="date" value="${todayIso}" aria-label="วันที่ออกเวอร์ชัน">
        <input name="addedFeatures" placeholder="ฟีเจอร์ที่เพิ่ม เช่น ส่งออก .md, รองรับ GitHub OAuth…" maxlength="4000" required aria-label="ฟีเจอร์ที่เพิ่ม">
        <input name="note" placeholder="หมายเหตุ / ลิงก์ Release (ไม่บังคับ)" maxlength="2000" aria-label="หมายเหตุเวอร์ชัน">
        <button class="btn primary" type="submit">${icon('plus')}บันทึกเวอร์ชัน</button>
      </form>
      <div class="onlight-list">${releases.length?releases.map(r=>`<article class="onlight-row"><div class="onlight-row-head"><div class="onlight-row-title"><strong>${esc(r.version)}</strong><span class="onlight-meta">${r.releasedAt?esc(date(r.releasedAt)):'ไม่ระบุวันที่'}</span></div><button type="button" class="icon-btn subtle danger-icon" data-action="deleteRelease" data-id="${esc(r.id)}" aria-label="ลบเวอร์ชัน" title="ลบเวอร์ชัน">${icon('trash')}</button></div><p class="onlight-main-text">${esc(r.addedFeatures||'')}</p>${r.note?`<p class="onlight-sub-text">${esc(r.note)}</p>`:''}</article>`).join(''):'<div class="inline-empty">ยังไม่มีประวัติเวอร์ชัน — บันทึกเวอร์ชันปัจจุบันและฟีเจอร์ที่ปล่อยออกไปได้เลย</div>'}</div>
    </section>

    <section class="glass panel onlight-bugs-panel">
      <div class="section-heading"><div><h2>ติดตามการแก้ไขบั๊ก (Bug Tracker)</h2><p class="section-subtitle">จดอาการที่เจอ เวอร์ชันที่พบ และเปลี่ยนสถานะการแก้ได้ทันที — AI จะเห็นบั๊กที่ยังเปิดอยู่ทั้งหมด</p></div><span class="stage-counter">เปิด ${openBugs.length} · แก้แล้ว ${fixedBugs.length}</span></div>
      <form id="bug-form" class="inline-stage-form cols-bug">
        <input name="title" placeholder="อาการหรือบั๊กที่พบ เช่น ปุ่มบันทึกค้างบนมือถือ…" maxlength="250" required aria-label="รายละเอียดบั๊ก">
        <select name="severity" aria-label="ระดับความสำคัญ"><option value="high">ระดับ: สำคัญมาก</option><option value="medium" selected>ระดับ: ปานกลาง</option><option value="low">ระดับ: เล็กน้อย</option></select>
        <input name="foundVersion" value="${esc(p.tracking?.version||releases[0]?.version||'')}" placeholder="เวอร์ชันที่พบ เช่น v1.2" maxlength="60" aria-label="เวอร์ชันที่พบ">
        <input name="fixNote" placeholder="วิธีแก้ / สาเหตุ / หลักฐาน (ไม่บังคับ)" maxlength="2000" aria-label="บันทึกการแก้">
        <button class="btn primary" type="submit">${icon('plus')}เพิ่มบั๊ก</button>
      </form>
      <div class="onlight-list">${orderedBugs.length?orderedBugs.map(b=>`<article class="onlight-row ${b.status==='fixed'?'is-done':''}"><div class="onlight-row-head"><div class="onlight-row-title"><strong>${esc(b.title)}</strong><span class="onlight-meta"><span class="sev-text sev-${esc(b.severity||'medium')}">ระดับ${esc(bugSeverities[b.severity||'medium']||'ปานกลาง')}</span>${b.foundVersion?` · พบใน ${esc(b.foundVersion)}`:''}</span></div><div class="onlight-row-controls"><select class="step-quick-status" data-bug-status="${esc(b.id)}" aria-label="สถานะบั๊ก ${esc(b.title)}">${Object.entries(bugStatuses).map(([k,l])=>`<option value="${k}" ${(b.status||'open')===k?'selected':''}>${l}</option>`).join('')}</select><button type="button" class="icon-btn subtle danger-icon" data-action="deleteBug" data-id="${esc(b.id)}" aria-label="ลบบั๊ก" title="ลบบั๊ก">${icon('trash')}</button></div></div>${b.fixNote?`<p class="onlight-sub-text">การแก้ไข: ${esc(b.fixNote)}</p>`:''}</article>`).join(''):'<div class="inline-empty">ยังไม่มีรายการบั๊ก — เมื่อพบปัญหาจากหน้าเว็บหรือผู้ใช้ สามารถจดและติดตามสถานะที่นี่ได้ทันที</div>'}</div>
    </section>

    <section class="glass panel onlight-feedback-panel">
      <div class="section-heading"><div><h2>ฟีดแบ็กจากหน้าเว็บและผู้ใช้ (Web Feedback)</h2><p class="section-subtitle">รวมเสียงสะท้อนและข้อเสนอแนะจากหน้าเว็บ พร้อมกดแปลงเป็นงานย่อยหรือบั๊กเพื่อส่งต่อให้ AI ทำต่อได้ทันที</p></div><span class="stage-counter">ใหม่ ${newFeedbacks.length} · รวม ${feedbacks.length}</span></div>
      <form id="feedback-form" class="inline-stage-form cols-feedback">
        <input name="message" placeholder="ข้อความฟีดแบ็กจากหน้าเว็บ / ผู้ใช้…" maxlength="2000" required aria-label="ข้อความฟีดแบ็ก">
        <input name="source" placeholder="ช่องทาง เช่น หน้าเว็บ, แชต, ลูกค้า" maxlength="120" aria-label="ที่มาของฟีดแบ็ก">
        <input name="note" placeholder="สิ่งที่วางแผนจะปรับต่อ (ไม่บังคับ)" maxlength="2000" aria-label="หมายเหตุฟีดแบ็ก">
        <button class="btn primary" type="submit">${icon('plus')}เก็บฟีดแบ็ก</button>
      </form>
      <div class="onlight-list">${feedbacks.length?feedbacks.map(fb=>`<article class="onlight-row ${fb.status==='done'?'is-done':''}"><div class="onlight-row-head"><div class="onlight-row-title"><strong>${esc(fb.message)}</strong><span class="onlight-meta">${fb.source?esc(fb.source):'หน้าเว็บ / ผู้ใช้'}${fb.createdAt?' · '+esc(date(fb.createdAt)):''}</span></div><div class="onlight-row-controls"><select class="step-quick-status" data-feedback-status="${esc(fb.id)}" aria-label="สถานะฟีดแบ็ก">${Object.entries(feedbackStatuses).map(([k,l])=>`<option value="${k}" ${(fb.status||'new')===k?'selected':''}>${l}</option>`).join('')}</select>${button('feedbackToTask','สร้างงานย่อย','text',`data-id="${esc(fb.id)}"`)}${button('feedbackToBug','แจ้งเป็นบั๊ก','text',`data-id="${esc(fb.id)}"`)}<button type="button" class="icon-btn subtle danger-icon" data-action="deleteFeedback" data-id="${esc(fb.id)}" aria-label="ลบฟีดแบ็ก" title="ลบฟีดแบ็ก">${icon('trash')}</button></div></div>${fb.note?`<p class="onlight-sub-text">แนวทางต่อยอด: ${esc(fb.note)}</p>`:''}</article>`).join(''):'<div class="inline-empty">ยังไม่มีฟีดแบ็กจากหน้าเว็บ — เก็บข้อเสนอแนะจากผู้ใช้จริงไว้ที่นี่เพื่อปรับปรุงเวอร์ชันถัดไป</div>'}</div>
    </section>
  </div>`;

  const manageSection=`<div class="detail-tab-stack"><div class="manage-grid"><section class="glass panel state-panel"><h3>จังหวะและสถานะโปรเจกต์</h3><label class="field-label" for="status-select">สถานะปัจจุบัน</label><select id="status-select" class="full">${Object.entries(statuses).map(([v,l])=>`<option value="${v}" ${canonicalStatus(p.status)===v?'selected':''}>${l}</option>`).join('')}</select><div class="milestone-note"><span>${icon('arrow')}ก้าวถัดไป (Milestone)</span><p>${esc(p.milestone||'ยังไม่ได้กำหนด')}</p></div><div class="partner-note">${icon('sparkles')}<div><b>${esc(p.lead||'ยังไม่ระบุผู้ช่วย')}</b><small>${autonomy[p.autonomy]}</small><small>เวลาที่ประหยัดได้ (บันทึกเอง): ${num(p.hoursSaved)} ชม.</small></div></div><div class="manage-actions-row">${zone!=='on_path'?button('moveOnPath',icon('rocket')+'ย้ายไป On Path','secondary',`data-id="${esc(p.id)}"`):''}${zone!=='on_light'?button('moveOnLight',icon('sun')+'ย้ายไป On Light','secondary',`data-id="${esc(p.id)}"`):''}${button('editProject',icon('edit')+'แก้รายละเอียดทั้งหมด','secondary',`data-id="${esc(p.id)}"`)}</div></section><div class="manage-side-stack">${trackingPanel(p)}<section class="glass panel custom-panel"><div class="section-heading"><h3>ฟิลด์และข้อมูลเพิ่มเติม</h3><button class="icon-btn" data-action="editProject" data-id="${esc(p.id)}" aria-label="แก้ไขข้อมูลเพิ่มเติม">${icon('edit')}</button></div>${p.fields.length?p.fields.map(f=>`<div class="custom-value"><small>${esc(f.label)}</small>${fieldDisplay(f)}</div>`).join(''):'<p class="muted">เพิ่มลิงก์ วันนัด แท็ก หรือไฟล์บรีฟได้ในหน้าแก้ไข</p>'}</section></div></div><div id="cantry-project-slot">${CantryPanel?CantryPanel.renderProjectPanel({project:p,cantry:cantryState,esc,icon,button,date}):''}</div><div class="danger-zone-row"><button class="danger-link" data-action="deleteProject">${icon('trash')}ลบโปรเจกต์นี้</button></div></div>`;

  const tabBody=detailTab==='plan'?planSection:detailTab==='review'?reviewSection:detailTab==='onlight'?onlightSection:detailTab==='manage'?manageSection:executeSection;
  const backZone=['on_future','upcoming','on_path','on_light'].includes(projectListOrigin)?projectListOrigin:'on_future';
  const backLabel='ย้อนกลับไป '+(zoneMeta[backZone]?.label||'On Future');
  return `<div class="detail-back-bar"><button type="button" class="btn secondary back-link-btn" data-action="zone" data-zone="${backZone}">${icon('back')}<span>${backLabel}</span></button><nav class="detail-breadcrumb" aria-label="ตำแหน่งปัจจุบัน"><button type="button" class="crumb-link" data-action="zone" data-zone="on_future">On Future</button><span aria-hidden="true">/</span><button type="button" class="crumb-link" data-action="zone" data-zone="${zone}">${esc(zoneLabel)}</button><span aria-hidden="true">/</span><span class="crumb-current">${esc(p.title)}</span></nav></div><section class="page-title detail-title compact-detail-head"><div class="title-with-icon"><span class="project-icon large ${p.icon}">${icon(p.icon)}</span><div class="detail-head-copy"><h1>${esc(p.title)}</h1><p>${esc(p.description || 'พื้นที่สำหรับสิ่งที่อยากสร้าง')}</p><div class="detail-inline-meta">${badge(p.status)}<span class="status-sep" aria-hidden="true">·</span><span>${esc(zoneLabel)}</span><span class="status-sep" aria-hidden="true">·</span><span>${esc(currentVersion)}</span><span class="status-sep" aria-hidden="true">·</span><span>คืบหน้า <b>${value}%</b> (${done.length}/${p.tasks.length} งาน)</span><span class="status-sep" aria-hidden="true">·</span><span>อัปเดต ${date(p.updatedAt)}</span></div></div></div><div class="title-actions">${button('copyRoadmapContext',icon('copy')+'คัดลอกให้ AI','primary',`data-id="${esc(p.id)}"`)}${button('openExportGithub',icon('gitBranch')+'ส่งออก .md / GitHub','secondary',`data-id="${esc(p.id)}"`)}${button('progressNew',icon('edit')+'บันทึกอัปเดต','secondary')}${button('editProject',icon('edit')+'แก้ไข','secondary',`data-id="${esc(p.id)}"`)}${button('deleteProject',icon('trash')+'ลบ','danger-subtle',`data-id="${esc(p.id)}" title="ลบโปรเจกต์นี้"`)}</div></section>${roadmapFocusStrip(p)}${tabBar}<section class="detail-tab-body">${tabBody}</section>`;
}
function workflowView(p) {
 const steps=p.workflow||[],sum=projectRoadmapSummary(p);
 const strip=steps.length?`<div class="workflow-progress-head"><span>${sum.doneSteps.length}/${steps.length} ขั้นตอนเสร็จแล้ว (${sum.stepProgress}%)</span>${bar(sum.stepProgress)}</div><div class="roadmap-nodes compact">${steps.map((step,i)=>`<div class="roadmap-node ${step.status==='done'?'is-done':step.status==='active'?'is-active':step.status==='paused'?'is-paused':'is-planned'}"><span class="roadmap-dot">${step.status==='done'?icon('check'):i+1}</span><span class="roadmap-node-title">${esc(step.title)}</span></div>`).join('')}</div>`:'';
 return `<section class="glass panel workflow-panel"><div class="section-heading"><div><h2>${icon('map')}โร้ดแมพการลงมือ (พร้อมหลักฐาน & ค่าสำคัญ)</h2></div>${button('workflowNew',icon('plus')+'เพิ่มขั้นตอน','primary')}</div><p class="section-subtitle">เดินงานทีละขั้น ใส่หลักฐานยืนยัน และบันทึกค่าสำคัญ (เวอร์ชัน, พอร์ต, URL, ตัวเลขผลลัพธ์) เพื่อใช้ตรวจรับและส่งต่อให้ AI</p>${strip}${steps.length?`<ol class="workflow-list">${steps.map((step,i)=>{
  const hasProof=Boolean(String(step.evidence||'').trim()||String(step.keyValues||'').trim());
  const proofBlock=hasProof?`<div class="step-proof-grid">${step.evidence?`<div class="proof-box"><small>หลักฐาน (Evidence)</small>${renderEvidenceBox(step.evidence)}</div>`:''}${step.keyValues?`<div class="proof-box kv-box"><small>ค่าสำคัญ (Key Values)</small>${renderKeyValuesBox(step.keyValues)}</div>`:''}</div>`:`<div class="step-proof-empty"><span>ยังไม่ได้แนบหลักฐานหรือค่าสำคัญของขั้นนี้</span>${button('workflowEdit',icon('plus')+'ใส่หลักฐาน / ค่าสำคัญ','text',`data-id="${esc(step.id)}"`)}</div>`;
  return `<li class="workflow-step ${step.status}" data-step-id="${esc(step.id)}"><span class="step-order">${step.status==='done'?icon('check'):i+1}</span><div class="step-content"><div class="step-header-row"><h3>${esc(step.title)}</h3><select class="step-quick-status" data-step-status="${esc(step.id)}" aria-label="เปลี่ยนสถานะขั้นตอน ${esc(step.title)}">${Object.entries(stepStatuses).map(([key,label])=>`<option value="${key}" ${step.status===key?'selected':''}>${label}</option>`).join('')}</select></div><div class="step-meta-chips">${step.owner?handoffChip(step.owner):''}${step.targetDate?`<span class="step-date-chip">${icon('clock')}เป้าหมาย ${esc(date(step.targetDate))}</span>`:''}</div>${step.note?`<div class="step-criteria"><small>เกณฑ์จบขั้น / ผลที่ต้องการ</small><p>${esc(step.note)}</p></div>`:''}${proofBlock}<div class="step-actions">${button('workflowEdit','แก้ไข / ใส่หลักฐาน','text',`data-id="${esc(step.id)}"`)}${button('workflowMove','ขึ้น','text',`data-id="${esc(step.id)}" data-direction="-1" ${i===0?'disabled':''}`)}${button('workflowMove','ลง','text',`data-id="${esc(step.id)}" data-direction="1" ${i===steps.length-1?'disabled':''}`)}${button('workflowDelete','ลบ','text',`data-id="${esc(step.id)}"`)}</div></div></li>`;
 }).join('')}</ol>`:'<div class="inline-empty">ยังไม่มีขั้นตอนโร้ดแมพ — กด “เพิ่มขั้นตอน” เพื่อวางเฟส 1 → 2 → 3 ให้ทั้งคุณและ AI เดินตามแผนเดียวกัน</div>'}</section>`;
}
function trackingPanel(p) {
 const category=p.category||'general',keys=trackingKeys[category];
 if(!keys.length)return '';
 return `<section class="glass panel type-tracking"><div class="section-heading"><h3>ติดตาม${category==='software'?'โปรแกรม':'สินค้าดิจิทัล'}</h3>${button('editProject',icon('edit'),'text',`data-id="${esc(p.id)}"`)}</div>${keys.map(key=>`<div class="custom-value"><small>${trackingLabels[key]}</small><p>${esc(p.tracking?.[key]||'ยังไม่บันทึก')}</p></div>`).join('')}</section>`;
}
function assetPanel(p) {
 const assets=p.fields.filter(f=>f.type==='file'||f.type==='url'||f.assetIndex);
 return `<section class="glass panel asset-panel"><div class="section-heading"><h3>ไฟล์และดัชนี</h3>${button('resourceNew',icon('plus')+'เพิ่ม','text')}</div><p class="section-subtitle">ดัชนีชี้ไปยังไฟล์จริง หรือแนบไฟล์สำคัญไว้ในโปรเจกต์</p>${assets.map(f=>`<article class="asset-entry"><b>${esc(f.label)}</b><small>${esc(assetStages[f.assetStage]||'ยังไม่ระบุสถานะ')}${f.assetVersion?' · รุ่น '+esc(f.assetVersion):''}</small>${fieldDisplay(f)}<div class="asset-entry-actions">${button('resourceEdit','แก้ไขรุ่น / สถานะ','text',`data-id="${esc(f.id)}"`)}${f.type==='text'?button('resourceCopy','คัดลอกตำแหน่ง','text',`data-id="${esc(f.id)}"`):''}${button('resourceDelete',icon('trash')+'ลบ','text danger-text',`data-id="${esc(f.id)}"`)}</div>${f.type==='file'&&f.value?`<small>${num(f.value.size/1024)} KB · เก็บไฟล์ในแอปแล้ว</small>`:''}</article>`).join('')||'<p class="muted">ยังไม่มีไฟล์หรือดัชนี เพิ่มต้นฉบับ ชุดพร้อมส่ง หรือที่เก็บไฟล์ได้เลย</p>'}</section>`;
}
function fieldDisplay(f) {
  if(f.type==='file')return f.value?`<button class="file-link" data-action="openFile" data-id="${esc(f.value.id)}">${icon('file')}${esc(f.value.name)}</button>`:'<p>—</p>';
  if(f.type==='url'&&f.value)return `<button class="file-link" data-action="openUrl" data-url="${esc(f.value)}">${icon('link')}${esc(f.value)}</button>`;
  return `<p>${esc(f.value||f.value===0?f.value:'—')}</p>`;
}
function snapshotCard(r) {
 const project=state.projects.find(p=>p.id===r.projectId);
 return `<article class="report-card snapshot-card"><small>${date(r.createdAt)} · ${esc(r.actor||'ไม่ได้ระบุผู้บันทึก')}</small><h3>${esc(r.title)}</h3><p>${esc(r.note)}</p><div><b>${r.progress}%</b> · ${num(r.hoursSaved)} ชั่วโมงที่บันทึก ณ วันนั้น</div>${project?button('project','เปิดโปรเจกต์','text',`data-id="${esc(project.id)}"`):'<small>โปรเจกต์เดิมถูกลบแล้ว · เก็บรายงานเดิมไว้</small>'}</article>`;
}
function snapshotArchive() {
 if(!state.reports.length)return '';
 const reports=[...state.reports].reverse();
 return `<details id="snapshot-archive" class="glass panel legacy-reports" ${snapshotOffset?'open':''}><summary>รายงานเดิมที่เก็บไว้ (${reports.length})</summary>${reports.slice(snapshotOffset,snapshotOffset+30).map(snapshotCard).join('')}<div class="journal-pages">${snapshotOffset?button('snapshotsNewer','ใหม่กว่า','secondary'):''}${snapshotOffset+30<reports.length?button('snapshotsOlder','เก่ากว่า','secondary'):''}</div></details>`;
}
function moonView() {return boardView('moon')+snapshotArchive();}
function onLightProjectCard(p) {
 const releases=Array.isArray(p.releases)?p.releases:[],bugs=Array.isArray(p.bugs)?p.bugs:[],feedbacks=Array.isArray(p.feedbacks)?p.feedbacks:[];
 const openB=bugs.filter(b=>b.status!=='fixed'),fixedB=bugs.filter(b=>b.status==='fixed');
 const newFb=feedbacks.filter(f=>(f.status||'new')==='new');
 const latestVer=releases[0]?.version||p.tracking?.version||'ยังไม่ระบุเวอร์ชัน';
 const liveUrl=safeLinkUrl(p.tracking?.environment)||safeLinkUrl(p.tracking?.channel);
 const pType=resolveProjectType(p);
 const latestHighlight=releases[0]?.addedFeatures||p.milestone||p.description||'กดเปิดเพื่อบันทึกเวอร์ชัน ฟีเจอร์ที่เพิ่ม บั๊ก และฟีดแบ็กจากหน้าเว็บ';
 const alertItem=openB[0]?`บั๊กเปิดล่าสุด: ${openB[0].title}`:newFb[0]?`ฟีดแบ็กใหม่: ${newFb[0].message}`:'';
 return `<article class="onlight-card glass">
  <div class="onlight-card-head">
   <div>
    <button type="button" class="roadmap-title-btn" data-action="projectOnLight" data-id="${esc(p.id)}">${esc(p.title)}</button>
    <div class="onlight-card-meta"><span>${esc(pType.short)}</span><span aria-hidden="true">·</span><span>${esc(statuses[canonicalStatus(p.status)]||p.status)}</span><span aria-hidden="true">·</span><span>${esc(latestVer)}</span><span aria-hidden="true">·</span><span>อัปเดต ${esc(date(p.updatedAt))}</span></div>
   </div>
   <div class="onlight-card-actions">${liveUrl?button('openUrl',icon('link')+'เว็บ','text',`data-url="${esc(liveUrl)}" title="${esc(liveUrl)}"`):''}${button('copyRoadmapContext',icon('copy')+'AI','secondary',`data-id="${esc(p.id)}" title="คัดลอกบริบททั้งหมดรวมเวอร์ชัน/บั๊ก/ฟีดแบ็กให้ AI"`)}<button type="button" class="icon-btn subtle" data-action="editProject" data-id="${esc(p.id)}" aria-label="แก้ไขโปรเจกต์ ${esc(p.title)}" title="แก้ไขโปรเจกต์">${icon('edit')}</button><button type="button" class="icon-btn subtle danger-icon" data-action="deleteProject" data-id="${esc(p.id)}" aria-label="ลบโปรเจกต์ ${esc(p.title)}" title="ลบโปรเจกต์">${icon('trash')}</button></div>
  </div>
  <p class="onlight-card-desc">${esc(latestHighlight.length>150?latestHighlight.slice(0,150)+'…':latestHighlight)}</p>
  <div class="onlight-card-stats">
   <span>เวอร์ชัน <b>${releases.length}</b></span>
   <span aria-hidden="true">·</span>
   <span class="${openB.length?'tone-warn':''}">บั๊กเปิด <b>${openB.length}</b> / แก้แล้ว ${fixedB.length}</span>
   <span aria-hidden="true">·</span>
   <span>ฟีดแบ็กใหม่ <b>${newFb.length}</b>/${feedbacks.length}</span>
  </div>
  ${alertItem?`<p class="onlight-card-alert">${esc(alertItem.length>120?alertItem.slice(0,120)+'…':alertItem)}</p>`:''}
  <div class="onlight-card-foot">${button('projectOnLight','จัดการเวอร์ชัน/บั๊ก/ฟีดแบ็ก '+icon('arrow'),'text',`data-id="${esc(p.id)}"`)}${button('moveOnPath',icon('rocket')+'ดึงกลับ On Path','text',`data-id="${esc(p.id)}"`)}</div>
 </article>`;
}
function upcomingProjectCard(p) {
 const features=Array.isArray(p.features)?p.features:[],systems=Array.isArray(p.systems)?p.systems:[],steps=Array.isArray(p.workflow)?p.workflow:[];
 const pType=resolveProjectType(p);
 return `<article class="upcoming-card glass">
  <div class="onlight-card-head">
   <div>
    <button type="button" class="roadmap-title-btn" data-action="project" data-id="${esc(p.id)}">${esc(p.title)}</button>
    <div class="onlight-card-meta"><span>${esc(pType.short)}</span><span aria-hidden="true">·</span><span>${esc(statuses[canonicalStatus(p.status)]||p.status)}</span><span aria-hidden="true">·</span><span>ฟีเจอร์ ${features.length}</span><span aria-hidden="true">·</span><span>ระบบ ${systems.length}</span><span aria-hidden="true">·</span><span>โร้ดแมพ ${steps.length} ขั้น</span></div>
   </div>
   <div class="onlight-card-actions">${button('copyRoadmapContext',icon('copy')+'AI','text',`data-id="${esc(p.id)}"`)}<button type="button" class="icon-btn subtle" data-action="editProject" data-id="${esc(p.id)}" aria-label="แก้ไขโปรเจกต์ ${esc(p.title)}" title="แก้ไขโปรเจกต์">${icon('edit')}</button><button type="button" class="icon-btn subtle danger-icon" data-action="deleteProject" data-id="${esc(p.id)}" aria-label="ลบโปรเจกต์ ${esc(p.title)}" title="ลบโปรเจกต์">${icon('trash')}</button></div>
  </div>
  <p class="onlight-card-desc">${esc(p.description||p.milestone||'ยังไม่ได้เขียนเป้าหมาย — กดเปิดเพื่อปรับฟีเจอร์ ระบบ และบรีฟเฉพาะสินค้า')}</p>
  <div class="upcoming-dispatch-foot">
   <div class="dispatch-btns">${button('moveOnPath',icon('rocket')+'ส่งเข้า On Path','primary',`data-id="${esc(p.id)}"`)}${button('moveOnLight',icon('sun')+'ส่งเข้า On Light','secondary',`data-id="${esc(p.id)}"`)}</div>
   ${button('project','ปรับแผน '+icon('arrow'),'text',`data-id="${esc(p.id)}"`)}
  </div>
 </article>`;
}
function renderBlockerBar(p) {
 const blocker=String(p?.blocker||'').trim();
 if(editingBlockerId===p.id){
  return `<form class="onpath-blocker-form" data-project-id="${esc(p.id)}">
   <span class="blocker-form-icon">${icon('alert')}</span>
   <input id="blocker-input-${esc(p.id)}" name="blocker" value="${esc(blocker)}" maxlength="300" placeholder="ระบุจุดติดขัดหรือสิ่งที่รออยู่ เช่น รอคีย์ API, รอตรวจหน้าเว็บ, ติดบั๊กล็อกอิน…" aria-label="จุดติดขัดหรือสิ่งที่รออยู่" autocomplete="off">
   <button type="submit" class="btn primary blocker-save-btn">บันทึก</button>
   <button type="button" class="btn secondary blocker-cancel-btn" data-action="cancelBlockerEdit">ยกเลิก</button>
  </form>`;
 }
 if(blocker){
  return `<div class="onpath-blocker-banner" role="note">
   <div class="onpath-blocker-copy">${icon('alert')}<span><b>ติดขัด / รออยู่:</b> ${esc(blocker)}</span></div>
   <div class="onpath-blocker-actions">
    <button type="button" class="btn text" data-action="editBlocker" data-id="${esc(p.id)}">แก้ไข</button>
    <button type="button" class="btn text" data-action="clearBlocker" data-id="${esc(p.id)}">ปลดล็อก</button>
   </div>
  </div>`;
 }
 return `<div class="onpath-blocker-empty">
  <button type="button" class="btn text blocker-add-btn" data-action="editBlocker" data-id="${esc(p.id)}">${icon('alert')}<span>เพิ่มโน้ตติดขัด / รออะไรอยู่</span></button>
 </div>`;
}
function onPathExecutionList(list) {
 return `<div class="onpath-list">${list.map(p=>{
  const sum=projectRoadmapSummary(p),pType=resolveProjectType(p);
  const openTasks=(p.tasks||[]).filter(t=>!t.done);
  const doneCount=(p.tasks||[]).length-openTasks.length;
  const shownTasks=openTasks.slice(0,3);
  const activeStep=sum.activeStep,nextStep=sum.nextStep;
  const pinned=Boolean(p.pinnedToday);
  const handoverBtn=sum.handoff==='ai'
   ?button('handoverToggle',icon('user')+'รับกลับมาทำเอง','secondary handover-btn to-me',`data-id="${esc(p.id)}" data-target="founder" title="ดึงไม้ผลัดกลับมาฝั่งฉัน"`)
   :button('handoverToggle',icon('sparkles')+'ส่งไม้ต่อให้ AI','primary handover-btn to-ai',`data-id="${esc(p.id)}" data-target="ai" title="สลับไม้ผลัดให้ AI และคัดลอกบริบทอัตโนมัติ"`);
  return `<article class="onpath-card glass ${pinned?'is-pinned':''}">
   <div class="onpath-card-head">
    <div class="onpath-card-title-group">
     <span class="project-icon ${esc(p.icon)}">${icon(p.icon)}</span>
     <div>
      <button type="button" class="roadmap-title-btn" data-action="project" data-id="${esc(p.id)}">${esc(p.title)}</button>
      <div class="onlight-card-meta">${pinned?`<span class="pinned-inline-label">โฟกัสวันนี้</span><span aria-hidden="true">·</span>`:''}<span>${esc(pType.short)}</span><span aria-hidden="true">·</span>${handoffChip(sum.handoff)}<span aria-hidden="true">·</span><span>คืบหน้า <b>${sum.stepProgress}%</b></span><span aria-hidden="true">·</span><span>อัปเดต ${esc(date(p.updatedAt))}</span></div>
     </div>
    </div>
    <div class="onpath-card-controls">
     <button type="button" class="btn ${pinned?'secondary is-pinned-btn':'text'} pin-today-btn" data-action="togglePinToday" data-id="${esc(p.id)}" aria-pressed="${pinned}" title="${pinned?'ถอดออกจากโฟกัสวันนี้':'ปักหมุดเป็นโฟกัสวันนี้ (สูงสุด 3 โปรเจกต์)'}">${icon('pin')}<span>${pinned?'โฟกัสวันนี้':'ปักหมุดวันนี้'}</span></button>
     ${handoverBtn}
     <select class="step-quick-status" data-project-quick-status="${esc(p.id)}" aria-label="สถานะการทำงาน ${esc(p.title)}">
      <option value="active" ${p.status==='active'?'selected':''}>กำลังทำ (Active)</option>
      <option value="developing" ${p.status==='developing'?'selected':''}>กำลังพัฒนา (Developing)</option>
     </select>
     ${button('copyRoadmapContext',icon('copy')+'คัดลอก AI','secondary',`data-id="${esc(p.id)}" title="คัดลอกสเปก โร้ดแมพ และงานค้างให้ AI"`)}
     <button type="button" class="icon-btn subtle" data-action="editProject" data-id="${esc(p.id)}" aria-label="แก้ไขโปรเจกต์ ${esc(p.title)}" title="แก้ไข">${icon('edit')}</button>
     <button type="button" class="icon-btn subtle danger-icon" data-action="deleteProject" data-id="${esc(p.id)}" aria-label="ลบโปรเจกต์ ${esc(p.title)}" title="ลบโปรเจกต์">${icon('trash')}</button>
    </div>
   </div>
   ${renderBlockerBar(p)}
   <div class="onpath-card-body">
    <div class="onpath-phase-col">
     ${roadmapMiniTrack(p)}
     <div class="onpath-phase-meta"><span>งานย่อย ${doneCount}/${(p.tasks||[]).length}</span><span aria-hidden="true">·</span><span>รอฉัน <b>${sum.founderTasks.length}</b></span><span aria-hidden="true">·</span><span>รอ AI <b>${sum.aiTasks.length}</b></span>${nextStep&&nextStep!==activeStep?`<span aria-hidden="true">·</span><span>ขั้นถัดไป: ${esc(nextStep.title)}</span>`:''}</div>
    </div>
    <div class="onpath-tasks-col">
     <div class="onpath-tasks-head"><span>งานค้างถัดไป (${openTasks.length})</span>${button('project','จัดการงานย่อย '+icon('arrow'),'text',`data-id="${esc(p.id)}"`)}</div>
     ${shownTasks.length?`<div class="onpath-inline-tasks">${shownTasks.map(t=>`<label class="onpath-inline-task"><input type="checkbox" data-inline-project-id="${esc(p.id)}" data-inline-task-id="${esc(t.id)}"><span>${esc(t.title)}</span><small class="task-owner-tag ${t.assignedTo==='ai'?'is-ai':'is-me'}">${t.assignedTo==='ai'?'AI':'ฉัน'}</small></label>`).join('')}${openTasks.length>3?`<button type="button" class="btn text onpath-more-tasks" data-action="project" data-id="${esc(p.id)}">ดูอีก ${openTasks.length-3} งานค้าง…</button>`:''}</div>`:'<p class="onpath-tasks-empty">ไม่มีงานย่อยค้าง — กดเปิดโปรเจกต์เพื่อเพิ่มงานหรือส่งขึ้น On Light</p>'}
    </div>
   </div>
   <footer class="onpath-card-foot">
    <div class="dispatch-btns">${button('moveOnLight',icon('sun')+'ส่งเข้า On Light (ติดตามผล)','secondary',`data-id="${esc(p.id)}"`)}${button('moveUpcoming','พักกลับ Upcoming','text',`data-id="${esc(p.id)}"`)}</div>
    ${button('project','เปิดหน้าจัดการเต็ม '+icon('arrow'),'text',`data-id="${esc(p.id)}"`)}
   </footer>
  </article>`;
 }).join('')}</div>`;
}
function upcomingCreatorSection() {
 const tpl=PROJECT_TYPES[upcomingDraftType]||PROJECT_TYPES.web_app;
 const briefVal=upcomingNoteDirty?upcomingDraft.note:tpl.briefTemplate;
 const typeCards=Object.values(PROJECT_TYPES).map(item=>{
  const on=item.id===tpl.id;
  return `<button type="button" class="type-template-card ${on?'selected':''}" data-action="pickUpcomingType" data-type="${esc(item.id)}" aria-pressed="${on}">
   <div class="type-card-head"><span class="type-card-icon">${icon(item.icon)}</span><strong>${esc(item.short)}</strong></div>
   <p>${esc(item.tagline)}</p>
  </button>`;
 }).join('');
 const previewBox=`<div class="template-blueprint-preview">
  <div class="blueprint-head">
   <div><span class="blueprint-kicker">เทมเพลตกลางสำหรับ ${esc(tpl.label)}</span><p>สร้างโครงสร้างพร้อมใช้เพื่อให้ทั้งคุณและ AI เห็นกรอบงานตรงกันตั้งแต่วันแรก</p></div>
   <label class="blueprint-toggle"><input type="checkbox" id="upcoming-use-template" name="useTemplate" ${upcomingUseTemplate?'checked':''}><span>ใช้เทมเพลตกลางครบชุด</span></label>
  </div>
  ${upcomingUseTemplate?`<div class="blueprint-columns">
   <div class="blueprint-col"><small>ฟีเจอร์ตั้งต้น (${tpl.features.length})</small><ul>${tpl.features.map(f=>`<li>${esc(f.title)}</li>`).join('')}</ul></div>
   <div class="blueprint-col"><small>ระบบและเครื่องมือ (${tpl.systems.length})</small><ul>${tpl.systems.map(s=>`<li><b>${esc(s.name)}</b> · ${esc(s.role)}</li>`).join('')}</ul></div>
   <div class="blueprint-col"><small>เส้นทางโร้ดแมพ (${tpl.workflow.length} ขั้น)</small><ol>${tpl.workflow.map(w=>`<li>${esc(w.title)}</li>`).join('')}</ol></div>
   <div class="blueprint-col"><small>เกณฑ์ตรวจรับ (${tpl.acceptance.length} ข้อ)</small><ul>${tpl.acceptance.map(a=>`<li>${esc(a.title)}</li>`).join('')}</ul></div>
  </div>`:'<p class="muted">ปิดเทมเพลตไว้ — จะสร้างเป็นโปรเจกต์เปล่าเพื่อให้คุณวางฟีเจอร์และขั้นตอนเองทั้งหมด</p>'}
 </div>`;
 return `<section class="glass panel upcoming-creator-panel">
  <div class="section-heading"><div><h2>สร้างโปรเจกต์ใหม่ด้วยเทมเพลตกลาง</h2><p class="section-subtitle">จุดเริ่มต้นเดียวของบอร์ด — เลือกประเภทสินค้า กรอกข้อมูลหลัก แล้วเลือกเก็บวางแผนใน Upcoming หรือส่งต่อไป On Path / On Light ได้ทันที</p></div>${pendingCrystalLink?`<span class="stage-counter">กำลังสร้างจากการ์ด Crystal</span>`:''}</div>
  <form id="upcoming-creator-form" class="upcoming-creator-form">
   <div class="creator-step-label">1. เลือกประเภทโปรเจกต์ / รูปแบบสินค้า</div>
   <div class="type-template-grid" role="group" aria-label="ประเภทโปรเจกต์">${typeCards}</div>
   ${previewBox}
   <div class="creator-step-label">2. รายละเอียดโปรเจกต์และปลายทาง</div>
   <div class="form-grid">
    ${field('ชื่อโปรเจกต์ / สินค้า',`<input name="title" value="${esc(upcomingDraft.title)}" required maxlength="180" placeholder="เช่น ระบบจองคิวร้าน, E-book คู่มือ AI, เว็บหน้าร้าน…">`,'span-2')}
    ${field('เป้าหมายสั้น ๆ (ทำเพื่อใคร แก้ปัญหาอะไร)',`<textarea name="description" rows="2" maxlength="10000" placeholder="สรุปสั้น ๆ เพื่อให้คุณและ AI จับทิศทางได้ตรงกัน">${esc(upcomingDraft.description)}</textarea>`,'span-2')}
    ${field('ระดับร่วมงานกับ AI',`<select name="autonomy">${Object.entries(autonomy).map(([v,l])=>`<option value="${v}" ${(upcomingDraft.autonomy||'copilot_50')===v?'selected':''}>${l}</option>`).join('')}</select>`)}
    ${field('ผู้ช่วย / Lead (ไม่บังคับ)',`<input name="lead" value="${esc(upcomingDraft.lead)}" maxlength="100" placeholder="เช่น GO, Codex, ทีมออกแบบ">`)}
    ${tpl.trackingField?field(tpl.trackingLabel,`<input name="trackingValue" value="${esc(upcomingDraft.trackingValue)}" maxlength="4000" placeholder="${esc(tpl.trackingPlaceholder)}">`,'span-2'):''}
   </div>
   <details class="modal-more creator-brief-details">
    <summary>แก้ไขโครงบรีฟเฉพาะสินค้า (สร้างอัตโนมัติตามประเภท ${esc(tpl.short)})</summary>
    <div class="modal-more-body">
     <textarea name="note" id="upcoming-brief-note" rows="5" maxlength="10000">${esc(briefVal)}</textarea>
    </div>
   </details>
   <div class="creator-dispatch-bar">
    <span class="creator-dispatch-hint">เลือกสถานะปลายทางเมื่อสร้าง:</span>
    <div class="creator-dispatch-actions">
     <button class="btn secondary" type="submit" data-status="planning">${icon('plus')}บันทึกใน Upcoming (วางแผนก่อน)</button>
     <button class="btn primary" type="submit" data-status="active">${icon('rocket')}สร้างและส่งเข้า On Path</button>
     <button class="btn secondary" type="submit" data-status="tracking">${icon('sun')}สร้างและส่งเข้า On Light</button>
    </div>
   </div>
  </form>
 </section>`;
}
function portfolioView() {
 const sum=futureSummary(state,crystalState);
 const activeZone=['on_future','upcoming','on_path','on_light'].includes(dashboardTab)?dashboardTab:'on_future';
 const legacyProducts=state.products.length?`<details class="glass panel legacy-products"><summary>ข้อมูลผลงานที่บันทึกไว้ (${state.products.length})</summary><div class="legacy-products-actions">${button('newProduct',icon('plus')+'เพิ่มผลงาน','secondary')}</div>${state.products.map(p=>`<p><button class="text" data-action="editProduct" data-id="${esc(p.id)}">${esc(p.name)}</button> · ${money(p.revenue)} ${button('deleteProduct',icon('trash')+'ลบ','text danger-text',`data-id="${esc(p.id)}"`)}</p>`).join('')}</details>`:'';

 if(activeZone==='upcoming'){
  const upcomingProjects=selectProjects(state.projects,{zone:'upcoming',query,category:categoryFilter,sort:projectSort});
  const crystalBody=CrystalUI?CrystalUI.renderPage({crystal:crystalState,projects:state.projects,selectedIds:crystalSelected,query:crystalQuery,color:crystalColor,projectFilter:crystalProjectFilter,esc,icon,button,date}):'';
  return `<section class="page-title dash-head"><div><h1>Upcoming Project</h1><p>หน้าสร้างและวางแผนโปรเจกต์ด้วยเทมเพลตกลางเฉพาะสินค้า — เมื่อพร้อม กดอัปสถานะส่งต่อไป On Path หรือ On Light ได้ทันที</p></div><div class="title-actions">${button('crystalNewCard',icon('plus')+'จดการ์ดไอเดีย Crystal','secondary')}</div></section>
  ${northStarBanner()}
  ${upcomingCreatorSection()}
  <section class="zone-section-block">
   <div class="zone-section-head"><div><h2>โปรเจกต์ที่อยู่ใน Upcoming (${sum.upcoming})</h2><p>วางแผน ${sum.byStatus.planning} · พักชั่วคราว ${sum.byStatus.paused} — กดส่งเข้า On Path เมื่อเริ่มลงมือ หรือส่งเข้า On Light เพื่อติดตามผลระยะยาว</p></div></div>
   ${upcomingProjects.length?`<div class="zone-card-grid">${upcomingProjects.map(upcomingProjectCard).join('')}</div>`:`<div class="empty-projects glass"><h3>ยังไม่มีโปรเจกต์ค้างใน Upcoming</h3><p>ใช้ฟอร์มเทมเพลตกลางด้านบนสร้างโปรเจกต์ใหม่ได้เลย แล้วเลือกเก็บวางแผนไว้ที่นี่หรือส่งต่อทันที</p></div>`}
  </section>
  <details class="zone-section-block zone-divider crystal-drawer" ${(sum.ideaCards||sum.ideaSummaries)?'':'open'}>
   <summary class="crystal-drawer-summary"><strong>คลังการ์ดไอเดีย Crystal</strong><span>การ์ด ${sum.ideaCards} ใบ · ผลึกสรุป ${sum.ideaSummaries} รายการ (กดเปิดเพื่อคัดไอเดียส่งเข้าสร้างโปรเจกต์)</span></summary>
   <div class="dashboard-crystal-host">${crystalBody}</div>
  </details>`;
 }

 if(activeZone==='on_path'){
  const onPathAll=selectProjects(state.projects,{zone:'on_path'});
  const meWaiting=onPathAll.reduce((n,p)=>n+p.tasks.filter(t=>!t.done&&t.assignedTo!=='ai').length,0);
  const aiWaiting=onPathAll.reduce((n,p)=>n+p.tasks.filter(t=>!t.done&&t.assignedTo==='ai').length,0);
  const pinnedCount=onPathAll.filter(p=>Boolean(p.pinnedToday)).length;
  const blockedCount=onPathAll.filter(p=>Boolean(String(p.blocker||'').trim())).length;
  const byHandoff={
   all:onPathAll.length,
   pinned:pinnedCount,
   founder:onPathAll.filter(p=>projectRoadmapSummary(p).handoff==='founder').length,
   ai:onPathAll.filter(p=>projectRoadmapSummary(p).handoff==='ai').length,
   both:onPathAll.filter(p=>projectRoadmapSummary(p).handoff==='both').length,
   blocked:blockedCount
  };
  const handoffTabs=[
   ['all','ทั้งหมด',byHandoff.all],
   ['pinned','โฟกัสวันนี้',byHandoff.pinned],
   ['founder','รอฝั่งฉัน',byHandoff.founder],
   ['ai','รอฝั่ง AI',byHandoff.ai],
   ['both','ทำร่วมกัน',byHandoff.both],
   ...(blockedCount||onPathHandoffFilter==='blocked'?[['blocked','ติดขัด',byHandoff.blocked]]:[])
  ];
  return `<section class="page-title dash-head"><div><h1>On Path</h1><p>ศูนย์ปฏิบัติการโปรเจกต์ที่กำลังลงมือทำ — ปักหมุดโฟกัสวันนี้ ส่งไม้ต่อให้ AI ในคลิกเดียว และติดตามจุดติดขัดได้ทันที</p></div><div class="title-actions">${button('openExportGithub',icon('gitBranch')+'ส่งออก .md / GitHub','secondary')}${button('zone',icon('arrow')+'รับงานจาก Upcoming ('+sum.upcoming+')','primary','data-zone="upcoming"')}</div></section>
  ${northStarBanner()}
  <div class="status-summary-bar onpath-command-bar" aria-label="สรุปและตัวกรองไม้ผลัด On Path">
   <div class="status-summary-group"><span class="status-metric tone-now">กำลังดำเนินการ <b>${sum.onPath}</b></span><span class="status-sep" aria-hidden="true">·</span><span class="status-metric">โฟกัสวันนี้ <b>${pinnedCount}/3</b></span><span class="status-sep" aria-hidden="true">·</span><span class="status-metric">งานค้าง ฉัน <b>${meWaiting}</b> / AI <b>${aiWaiting}</b></span>${blockedCount?`<span class="status-sep" aria-hidden="true">·</span><span class="status-metric tone-warn">ติดขัด <b>${blockedCount}</b></span>`:''}</div>
   <div class="handoff-filter-group" role="group" aria-label="กรองตามโฟกัสและผู้ถือไม้ผลัด">${handoffTabs.map(([k,l,c])=>`<button type="button" class="handoff-tab-btn ${onPathHandoffFilter===k?'selected':''}" data-action="onPathHandoff" data-handoff="${k}" aria-pressed="${onPathHandoffFilter===k}"><span>${l}</span><b>${c}</b></button>`).join('')}</div>
  </div>
  ${projectToolbar()}<section id="project-list">${projectList()}</section>`;
 }

 if(activeZone==='on_light'){
  const onLightProjects=selectProjects(state.projects,collectionOptions());
  return `<section class="page-title dash-head"><div><h1>On Light</h1><p>ศูนย์ติดตามผลระยะยาว — รับสถานะจาก Upcoming Project หรือ On Path เพื่อดูแลเวอร์ชัน ฟีเจอร์ที่เพิ่ม แก้บั๊ก และฟีดแบ็กหน้าเว็บ</p></div><div class="title-actions">${button('openExportGithub',icon('gitBranch')+'ส่งออก .md / GitHub','secondary')}${button('zone',icon('rocket')+'ดูงานใน On Path ('+sum.onPath+')','secondary','data-zone="on_path"')}${button('zone',icon('arrow')+'ส่งจาก Upcoming ('+sum.upcoming+')','primary','data-zone="upcoming"')}</div></section>
  ${northStarBanner()}
  <div class="status-summary-bar" aria-label="สรุป On Light"><div class="status-summary-group"><span class="status-metric tone-followup">โปรเจกต์ใน On Light <b>${sum.onLight}</b></span><span class="status-sep" aria-hidden="true">·</span><span class="status-metric">บันทึกเวอร์ชัน <b>${sum.totalReleases}</b></span><span class="status-sep" aria-hidden="true">·</span><span class="status-metric">บั๊กเปิด <b>${sum.openBugs}</b> / แก้แล้ว ${sum.fixedBugs}</span><span class="status-sep" aria-hidden="true">·</span><span class="status-metric">ฟีดแบ็กใหม่ <b>${sum.newFeedbacks}</b></span></div></div>
  ${onLightProjects.length?`<div class="zone-card-grid">${onLightProjects.map(onLightProjectCard).join('')}</div>`:`<div class="empty-projects glass"><h3>ยังไม่มีโปรเจกต์ในฝั่ง On Light</h3><p>On Light รับโปรเจกต์ที่อัปสถานะมาจาก Upcoming Project หรือส่งต่อจาก On Path เมื่อพร้อมติดตามผลระยะยาว</p><div class="button-row">${button('zone',icon('arrow')+'ส่งจาก Upcoming Project','primary','data-zone="upcoming"')}${button('zone',icon('rocket')+'ดูงานใน On Path','secondary','data-zone="on_path"')}</div></div>`}
  ${snapshotArchive()}${legacyProducts}`;
 }

 // Default: On Future (Central Executive Summary + Full Board)
 const statusCounts=[
  ['all','ทุกสถานะ',sum.total],
  ['planning','วางแผน',sum.byStatus.planning],
  ['paused','พักชั่วคราว',sum.byStatus.paused],
  ['active','กำลังทำ',sum.byStatus.active],
  ['developing','กำลังพัฒนา',sum.byStatus.developing],
  ['tracking','ติดตามผล',sum.byStatus.tracking],
  ['completed','เสร็จแล้ว',sum.byStatus.completed]
 ];
 const kpiGrid=`<section class="future-kpi-grid" aria-label="ตัวเลขสรุป On Future">
  <button type="button" class="kpi-card kpi-total" data-action="clearFilter">
   <span class="kpi-label">โปรเจกต์ทั้งหมด</span>
   <strong class="kpi-value">${sum.total}</strong>
   <span class="kpi-sub">งานค้าง ฉัน ${sum.founderTasks} · AI ${sum.aiTasks}</span>
  </button>
  <button type="button" class="kpi-card kpi-upcoming" data-action="zone" data-zone="upcoming">
   <span class="kpi-label">Upcoming Project</span>
   <strong class="kpi-value">${sum.upcoming}</strong>
   <span class="kpi-sub">สร้างใหม่ · วางแผน ${sum.byStatus.planning} · พัก ${sum.byStatus.paused}</span>
  </button>
  <button type="button" class="kpi-card kpi-onpath" data-action="zone" data-zone="on_path">
   <span class="kpi-label">On Path</span>
   <strong class="kpi-value">${sum.onPath}</strong>
   <span class="kpi-sub">โฟกัสวันนี้ ${sum.pinnedToday}/3 · ติดขัด ${sum.blockedProjects} · พัฒนา ${sum.byStatus.developing}</span>
  </button>
  <button type="button" class="kpi-card kpi-onlight" data-action="zone" data-zone="on_light">
   <span class="kpi-label">On Light</span>
   <strong class="kpi-value">${sum.onLight}</strong>
   <span class="kpi-sub">เวอร์ชัน ${sum.totalReleases} · บั๊กเปิด ${sum.openBugs} · ฟีดแบ็กใหม่ ${sum.newFeedbacks}</span>
  </button>
 </section>`;
 const statusStrip=`<section class="status-breakdown-strip" aria-label="สรุปจำนวนตามสถานะ">${statusCounts.map(([key,label,count])=>`<button type="button" class="status-count-btn ${filter===key?'selected':''}" data-action="dashboardFilter" data-id="${key}" aria-pressed="${filter===key}"><span>${label}</span><b>${count}</b></button>`).join('')}</section>`;
 return `<section class="page-title dash-head"><div><h1>On Future</h1><p>ศูนย์รวมตัวเลขและบอร์ดกลางจัดการทุกช่วงงาน — เชื่อมต่อให้ AI มองเห็นครบทุกสถานะ</p></div><div class="title-actions">${button('openExportGithub',icon('gitBranch')+'ส่งออก .md / GitHub','secondary')}${button('zone',icon('plus')+'สร้างโปรเจกต์ (Upcoming)','primary','data-zone="upcoming"')}</div></section>${northStarBanner()}${kpiGrid}${statusStrip}${projectToolbar()}<section id="project-list">${projectList()}</section>${snapshotArchive()}${legacyProducts}`;
}
function render() {
  if(!state)return;
  if(projectId){const selected=state.projects.find(p=>p.id===projectId);if(selected)page=projectArea(selected);}
  captureGoDrafts();
  const focused=document.activeElement;
  const goFocus=focused?.classList.contains('go-input')?{id:focused.id,start:focused.selectionStart,end:focused.selectionEnd}:null;
  const pendingTask = $('#task-form');
  if(pendingTask)taskDrafts.set(pendingTask.dataset.projectId,Object.fromEntries(new FormData(pendingTask)));
  $('#app').innerHTML=shell(projectId?detailView():page==='go'?goView():portfolioView());
  const taskForm=$('#task-form'),draft=taskForm&&taskDrafts.get(taskForm.dataset.projectId);
  if(draft){taskForm.elements.title.value=draft.title;taskForm.elements.assignedTo.value=draft.assignedTo;}
  if(goFocus){const el=document.getElementById(goFocus.id);if(el){el.focus();el.setSelectionRange(goFocus.start,goFocus.end);}}
  if(projectId){loadJournal().catch(()=>{});loadCantry().catch(()=>{});}
  document.documentElement.dataset.ready='true';
  document.documentElement.dataset.revision=String(revision);
}
function modal(title,content,wide=false) {
  editorApproved={};lastConflict=null;
  $('#modal-root').innerHTML=`<div class="modal-backdrop"><section class="modal ${wide?'wide':''}" role="dialog" aria-modal="true" aria-labelledby="modal-title"><div class="modal-heading"><div><span class="eyebrow">DEAR MY FUTURE</span><h2 id="modal-title">${title}</h2></div><button class="icon-btn" data-action="close" aria-label="ปิด">${icon('close')}</button></div>${content}</section></div>`;
  const el=$('.modal');el.dataset.returnFocus=document.activeElement?.id||'';
  document.body.classList.add('modal-open');
  setTimeout(()=>el.querySelector('input,button,select,textarea')?.focus(),30);
}
function closeModal() {$('#modal-root').innerHTML='';document.body.classList.remove('modal-open');pendingCrystalLink=null;}
function field(label,input,cls='') {return `<label class="form-field ${cls}"><span>${label}</span>${input}</label>`;}
const input=(name,value='',extra='')=>`<input name="${name}" value="${esc(value)}" ${extra}>`;
let journalOffset=0,journalTaskId=null,journalSequence=0;
async function loadCantry() {
 const id=projectId;if(!id||!$('#cantry-project-slot'))return;
 const seq=++cantrySeq;
 try{
  const result=await native('cantryStatus',{projectId:id});
  if(id!==projectId||seq!==cantrySeq||!$('#cantry-project-slot'))return;
  cantryState=result;
  const p=state.projects.find(x=>x.id===id);
  if(p&&CantryPanel)$('#cantry-project-slot').innerHTML=CantryPanel.renderProjectPanel({project:p,cantry:cantryState,esc,icon,button,date});
 }catch{}
}
async function loadJournal() {
 const id=projectId;if(!id||!$('#progress-history'))return;
 const sequence=++journalSequence;
 const result=await native('progressRead',{projectId:id,offset:journalOffset,taskId:journalTaskId});
 if(!journalOffset&&!journalTaskId)latestJournalByProject.set(id,result.entries||[]);
 if(id!==projectId||sequence!==journalSequence||!$('#progress-history'))return;
 const p=state.projects.find(p=>p.id===id);
 if(!journalOffset&&!journalTaskId&&$('#project-latest-update')){const recent=result.entries[0],banner=$('#project-latest-update');banner.hidden=!recent;if(recent)banner.innerHTML=`${icon('clock')}<div><small>บันทึกล่าสุด · ${esc(recent.actor)} · ${esc(date(recent.createdAt))}</small><p>${esc(recent.text.length>240?recent.text.slice(0,240)+'…':recent.text)}</p></div>`;}
 $('#progress-history').innerHTML=`${journalTaskId?button('journalAll','แสดงทุกงานในโปรเจกต์','text'):''}<p class="muted">${result.total} รายการ${journalTaskId?' · เฉพาะงานย่อยที่เลือก':''}</p>${result.entries.map(e=>`<article class="progress-entry" data-progress-id="${esc(e.id)}"><header><b>${esc(e.actor)}</b><time>${esc(new Date(e.createdAt).toLocaleString('th-TH'))}</time>${badge(e.status)}${e.kind==='change'?'<small>ประวัติการเปลี่ยนแปลง</small>':''}</header>${e.taskId?`<small class="progress-task">งานย่อย: ${esc(p.tasks.find(t=>t.id===e.taskId)?.title||e.taskId)}</small>`:''}<p>${esc(e.text)}</p></article>`).join('')||'<div class="inline-empty">ยังไม่มีบันทึกความคืบหน้า เพิ่มผลที่ทำไป ปัญหาที่พบ หรือสิ่งที่จะทำต่อได้เลย</div>'}<div class="journal-pages">${journalOffset?button('journalNewer','ใหม่กว่า','secondary'):''}${result.next_offset!==null?button('journalOlder','เก่ากว่า','secondary'):''}</div>`;
}
function progressModal(taskId='') {
 const p=state.projects.find(p=>p.id===projectId);
 if(taskId){journalTaskId=taskId;journalOffset=0;loadJournal().catch(()=>{});}
 modal('บันทึกความคืบหน้า',`<form id="progress-form" data-project-id="${esc(p.id)}" data-request-id="${uid()}"><p class="form-hint">${esc(p.title)} · บันทึกเป็นชื่อคุณพร้อมวันเวลา โกลงบันทึกในประวัติเดียวกันผ่านหมึกได้</p><p class="form-hint">${p.category==='software'?'ติดตามรุ่น การพัฒนา ผลทดสอบ การเปิดใช้ และบั๊ก':p.category==='digital_product'?'ติดตามต้นฉบับ ชุดส่งมอบ การเผยแพร่ และผลตอบรับ':'บันทึกผลที่ทำ ปัญหา และสิ่งที่จะทำต่อ'}</p>${field('เกี่ยวกับงาน',`<select name="taskId"><option value="">ทั้งโปรเจกต์</option>${p.tasks.map(t=>`<option value="${esc(t.id)}" ${t.id===taskId?'selected':''}>${esc(t.title)}</option>`).join('')}</select>`)}${field('ความคืบหน้า / ปัญหา / สิ่งที่จะทำต่อ',`<textarea name="text" rows="6" maxlength="10000" required placeholder="วันนี้ทำอะไรไปบ้าง ผลเป็นอย่างไร และขั้นถัดไปคืออะไร"></textarea>`)}<div class="modal-actions">${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">${icon('check')}บันทึกลงประวัติ</button></div></form>`);
 setTimeout(()=>$('#progress-form textarea')?.focus(),50);
}
async function submitProgress(form,values) {
 const operation=saveQueue.then(async()=>{
  if(writeUncertain)throw new Error('ตรวจผลการบันทึกเดิมก่อนทำต่อ');
  const text=values.text.trim();if(!text)return;
  saving=true;document.body.classList.add('saving');
  try{
   let result;
   for(let attempt=0;attempt<2;attempt++){
    try{result=await native('progressAdd',{requestId:form.dataset.requestId,revision,projectId:form.dataset.projectId,text,taskId:values.taskId||null});break;}
    catch(error){if(error.code!=='CONFLICT'||attempt>0)throw error;const latest=await native('load');state=latest.data;revision=latest.revision;form.dataset.requestId=uid();}
   }
   state=result.loaded.data;revision=result.loaded.revision;journalTaskId=values.taskId||null;journalOffset=0;detailTab='review';closeModal();render();await loadJournal();toast('บันทึกความคืบหน้าในประวัติแล้ว');
  }catch(error){if(error.code==='UNKNOWN')writeUncertain=true;throw error;}
  finally{saving=false;document.body.classList.remove('saving');}
 });saveQueue=operation.catch(()=>{});return operation;
}
function moveModal() {
 modal('ย้ายโปรเจกต์ไป Moon',`<form id="move-form"><p class="form-hint">เลือกช่วงการดูแล งานย่อยและประวัติเดิมยังอยู่ครบ</p>${field('สถานะใน Moon',`<select name="status"><option value="tracking">ติดตามผล</option><option value="completed">เสร็จแล้ว</option><option value="developing">กำลังพัฒนา</option></select>`)}<div class="modal-actions">${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">${icon('moon')}ย้ายและเปิด Moon</button></div></form>`);
}
async function moveTo(status) {
 const id=projectId;
 const ok=await mutate(d=>{const p=d.projects.find(p=>p.id===id);p.status=status;p.updatedAt=now();log(d,'ย้ายโปรเจกต์ · '+statuses[status],id);},'ย้ายโปรเจกต์แล้ว');
 if(ok){closeModal();route(projectArea(state.projects.find(p=>p.id===id)));document.querySelector(`.project-card[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({block:'center'});}
}
function purposeModal() {
 purposeBase=state.settings.futurePurpose||'';
 modal('เป้าหมายอนาคตของบิ๊ก',`<form id="purpose-form">${field('เราทำสิ่งเหล่านี้เพื่ออะไรในอนาคต',`<textarea name="futurePurpose" rows="7" maxlength="2000" placeholder="เขียนด้วยคำของบิ๊กเอง เช่น ชีวิตหรือเวลาที่อยากมี">${esc(purposeBase)}</textarea>`)}<div class="modal-actions">${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">บันทึกเป้าหมาย</button></div></form>`);
}
function workflowModal(id=null) {
 const p=state.projects.find(p=>p.id===projectId);workflowBase=id?structuredClone((p.workflow||[]).find(step=>step.id===id)):null;
 modal(workflowBase?'แก้ไขขั้นตอนโร้ดแมพ':'เพิ่มขั้นตอนโร้ดแมพ',`<form id="workflow-form" data-id="${esc(workflowBase?.id||uid())}">${field('ชื่อขั้นตอน / เฟส',input('title',workflowBase?.title||'','required maxlength="200" placeholder="เช่น วางโครงหน้าจอหลัก หรือ ทดสอบก่อนปล่อย"'))}<div class="form-grid cols-3">${field('สถานะ',`<select name="status">${Object.entries(stepStatuses).map(([key,label])=>`<option value="${key}" ${(workflowBase?.status||'planned')===key?'selected':''}>${label}</option>`).join('')}</select>`)}${field('ผู้ถือไม้ผลัด',`<select name="owner">${Object.entries(stepOwners).map(([key,label])=>`<option value="${key}" ${(workflowBase?.owner||'both')===key?'selected':''}>${label}</option>`).join('')}</select>`)}${field('วันเป้าหมาย',input('targetDate',workflowBase?.targetDate||'','type="date"'))}</div>${field('เกณฑ์จบขั้น / ผลที่ต้องการ (ให้คนกับ AI เข้าใจตรงกัน)',`<textarea name="note" rows="3" maxlength="4000" placeholder="ระบุให้ชัดว่าทำอะไรเสร็จถึงผ่านขั้นนี้ หรือข้อจำกัดที่ AI ห้ามลืม">${esc(workflowBase?.note||'')}</textarea>`)}${field('หลักฐานการลงมือ (Evidence — ลิงก์ทดสอบ, ไฟล์, ผลรันเทสต์)',`<textarea name="evidence" rows="3" maxlength="4000" placeholder="เช่น https://… หรือ ผลเทสต์ผ่าน 29/29 เคส, แนบพาธไฟล์ที่แก้">${esc(workflowBase?.evidence||'')}</textarea>`)}${field('ค่าสำคัญ (Key Values — ใส่ทีละบรรทัดแบบ ชื่อ: ค่า)',`<textarea name="keyValues" rows="3" maxlength="2000" placeholder="เช่น&#10;เวอร์ชัน: v1.5&#10;พอร์ต: 3000&#10;เวลาตอบสนอง: 120ms">${esc(workflowBase?.keyValues||'')}</textarea>`)}<div class="modal-actions">${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">บันทึกขั้นตอน</button></div></form>`,true);
}
async function getSharedContextFor(id) {
 const p=state.projects.find(x=>x.id===id);if(!p)return '';
 let updates=latestJournalByProject.get(id);
 if(!updates){
  try{const res=await native('progressRead',{projectId:id,offset:0,taskId:null});updates=res.entries||[];latestJournalByProject.set(id,updates);}
  catch{updates=[];}
 }
 return buildSharedAiContext({project:p,settings:state.settings,crystal:crystalState,updates});
}
async function roadmapContextModal(id) {
 const p=state.projects.find(x=>x.id===id);if(!p)return;
 const text=await getSharedContextFor(id);
 modal('บริบทโร้ดแมพกลางสำหรับ AI',`<p class="form-hint">ข้อความนี้สรุปเป้าหมาย เฟสปัจจุบัน ไม้ผลัด งานค้าง และความจำหลักของโปรเจกต์ — กดคัดลอกไปวางในแชต AI หรือดาวน์โหลดเป็นไฟล์ .md ได้เลย</p><textarea id="shared-ai-context-preview" class="ai-context-preview" rows="14" readonly>${esc(text)}</textarea><div class="modal-actions">${button('close','ปิด','secondary')}${button('downloadRoadmapMd',icon('download')+'ดาวน์โหลด .md','secondary',`data-id="${esc(p.id)}"`)}${button('copyRoadmapContext',icon('copy')+'คัดลอกให้ AI','primary',`data-id="${esc(p.id)}"`)}</div>`,true);
}
function stopGithubPolling() {
 if(githubPollTimer!==null){clearInterval(githubPollTimer);githubPollTimer=null;}
}
function isTrustedOAuthOrigin(origin) {return origin===window.location.origin;}
function defaultMarkdownExportMeta(targetId) {
 const p=targetId?state.projects.find(x=>x.id===targetId):null;
 if(p){
  const slug=slugifyRoadmapName(p.title,`project-${String(p.id||'').slice(0,8)||'roadmap'}`);
  return {
   scopeTitle:p.title,
   filename:`${slug}-roadmap.md`,
   filePath:`docs/${slug}-roadmap.md`,
   branchSuggestion:`docs/roadmap-${slug}`,
   commitMessage:`docs: update roadmap for ${p.title}`.slice(0,180),
  };
 }
 return {
  scopeTitle:'ภาพรวมทุกโปรเจกต์ (Portfolio Roadmap)',
  filename:`dear-my-future-roadmap-${new Date().toISOString().slice(0,10)}.md`,
  filePath:'docs/ROADMAP.md',
  branchSuggestion:`docs/portfolio-roadmap-${new Date().toISOString().slice(0,10)}`,
  commitMessage:'docs: update portfolio roadmap',
 };
}
function downloadMarkdownBlob(filename,content) {
 const blob=new Blob([content],{type:'text/markdown;charset=utf-8'});
 const url=URL.createObjectURL(blob);
 const link=document.createElement('a');
 link.href=url;link.download=filename;link.rel='noopener noreferrer';link.style.display='none';
 document.body.append(link);link.click();link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),10000);
}
async function fetchGithubStatus() {
 try{
  const res=await fetch('/api/github/status',{credentials:'include'});
  if(!res.ok)throw new Error('ตรวจสอบสถานะ GitHub ไม่สำเร็จ');
  const data=await res.json();
  githubState.loaded=true;
  githubState.configured=Boolean(data.configured);
  githubState.connected=Boolean(data.connected);
  githubState.user=data.user||null;
  githubState.callbackUrl=typeof data.callbackUrl==='string'&&data.callbackUrl.trim()?data.callbackUrl.trim():null;
  githubState.missingEnv=Array.isArray(data.missingEnv)?data.missingEnv:[];
  if(!githubState.connected){githubState.repos=[];githubState.branches=[];githubState.selectedRepo='';githubState.selectedBranch='';}
 }catch(err){
  githubState.loaded=true;
  githubState.error=err?.message||'ตรวจสอบสถานะ GitHub ไม่สำเร็จ';
 }
 refreshExportGithubModalBody();
 if(githubState.connected&&!githubState.repos.length&&!githubState.reposLoading){
  await fetchGithubRepos();
 }
}
async function fetchGithubRepos() {
 if(!githubState.connected)return;
 githubState.reposLoading=true;githubState.error='';
 refreshExportGithubModalBody();
 try{
  const res=await fetch('/api/github/repos',{credentials:'include'});
  const data=await res.json().catch(()=>({}));
  if(res.status===401){
   githubState.connected=false;githubState.user=null;githubState.repos=[];githubState.branches=[];
   githubState.error=data.error||'เซสชัน GitHub หมดอายุ กรุณาเชื่อมต่อใหม่';
   return;
  }
  if(!res.ok)throw new Error(data.error||'ดึงรายการ Repository ไม่สำเร็จ');
  githubState.repos=Array.isArray(data.repos)?data.repos:[];
  if(githubState.repos.length&&!githubState.repos.some(r=>r.fullName===githubState.selectedRepo)){
   githubState.selectedRepo=githubState.repos[0].fullName;
  }
  if(githubState.selectedRepo){
   await fetchGithubBranches(githubState.selectedRepo);
  }
 }catch(err){
  githubState.error=err?.message||'ดึงรายการ Repository ไม่สำเร็จ';
 }finally{
  githubState.reposLoading=false;
  refreshExportGithubModalBody();
 }
}
async function fetchGithubBranches(repoFullName) {
 if(!githubState.connected||!repoFullName)return;
 githubState.branchesLoading=true;githubState.error='';
 refreshExportGithubModalBody();
 try{
  const res=await fetch(`/api/github/branches?repo=${encodeURIComponent(repoFullName)}`,{credentials:'include'});
  const data=await res.json().catch(()=>({}));
  if(res.status===401){
   githubState.connected=false;githubState.user=null;githubState.repos=[];githubState.branches=[];
   githubState.error=data.error||'เซสชัน GitHub หมดอายุ กรุณาเชื่อมต่อใหม่';
   return;
  }
  if(!res.ok)throw new Error(data.error||'ดึงรายการสาขาไม่สำเร็จ');
  githubState.branches=Array.isArray(data.branches)?data.branches:[];
  const repoObj=githubState.repos.find(r=>r.fullName===repoFullName);
  const preferred=repoObj?.defaultBranch||githubState.branches[0]?.name||'main';
  if(!githubState.branches.some(b=>b.name===githubState.selectedBranch)){
   githubState.selectedBranch=githubState.branches.some(b=>b.name===preferred)?preferred:(githubState.branches[0]?.name||preferred);
  }
  if(!githubState.branches.some(b=>b.name===githubState.baseBranch)){
   githubState.baseBranch=githubState.selectedBranch;
  }
 }catch(err){
  githubState.error=err?.message||'ดึงรายการสาขาไม่สำเร็จ';
 }finally{
  githubState.branchesLoading=false;
  refreshExportGithubModalBody();
 }
}
async function startGithubOAuthConnect() {
 githubState.error='';githubState.connecting=true;
 refreshExportGithubModalBody();
 try{
  const res=await fetch('/api/auth/url',{credentials:'include'});
  const data=await res.json().catch(()=>({}));
  if(!res.ok||!data.url)throw new Error(data.error||'ไม่สามารถสร้างลิงก์เชื่อมต่อ GitHub ได้');
  const popup=window.open(data.url,'oauth_popup','width=600,height=700');
  if(!popup){
   githubState.connecting=false;
   githubState.error='เบราว์เซอร์บล็อกหน้าต่างป๊อปอัป กรุณาอนุญาตป๊อปอัปสำหรับเว็บนี้แล้วลองใหม่';
   refreshExportGithubModalBody();
   return;
  }
  githubPopupRef=popup;
  stopGithubPolling();
  githubPollTimer=window.setInterval(async()=>{
   if(!popup.closed)return;
   stopGithubPolling();
   githubPopupRef=null;
   githubState.connecting=false;
   await fetchGithubStatus();
  },500);
 }catch(err){
  githubState.connecting=false;
  githubState.error=err?.message||'เชื่อมต่อ GitHub ไม่สำเร็จ';
  refreshExportGithubModalBody();
 }
}
async function disconnectGithub() {
 try{
  const res=await fetch('/api/github/logout',{method:'POST',credentials:'include'});
  if(!res.ok){const d=await res.json().catch(()=>({}));throw new Error(d.error||'ตัดการเชื่อมต่อไม่สำเร็จ');}
  githubState.connected=false;githubState.user=null;githubState.repos=[];githubState.branches=[];githubState.selectedRepo='';githubState.selectedBranch='';githubState.lastPush=null;githubState.error='';
  toast('ตัดการเชื่อมต่อบัญชี GitHub แล้ว');
  refreshExportGithubModalBody();
 }catch(err){
  toast(err?.message||'ตัดการเชื่อมต่อไม่สำเร็จ',true);
 }
}
function renderGithubPushSection() {
 const meta=defaultMarkdownExportMeta(exportModalTargetId);
 const filePathVal=githubState.filePath||meta.filePath;
 const commitVal=githubState.commitMessage||meta.commitMessage;
 const newBranchVal=githubState.newBranchName||meta.branchSuggestion;
 if(!githubState.loaded){
  return `<div class="export-section github-section"><div class="export-section-head"><div><h3>${icon('gitBranch')}ส่ง Commit ขึ้น GitHub Repository</h3><p>กำลังตรวจสอบการเชื่อมต่อ GitHub…</p></div></div></div>`;
 }
 if(!githubState.configured){
  const cbUrl=githubState.callbackUrl;
  const missingList=(githubState.missingEnv&&githubState.missingEnv.length?githubState.missingEnv:['GITHUB_CLIENT_ID','GITHUB_CLIENT_SECRET']).map(name=>`<code>${esc(name)}</code>`).join(', ');
  const callbackRow=cbUrl
   ?`<div class="callback-copy-row"><code>${esc(cbUrl)}</code>${button('copyCallbackUrl',icon('copy')+'คัดลอก Callback URL','secondary',`data-url="${esc(cbUrl)}"`)}</div>`
   :'<p>ยังไม่ได้กำหนดค่า <code>GITHUB_CALLBACK_URL</code> (หรือ <code>APP_URL</code>) ใน Environment Variables</p>';
  return `<div class="export-section github-section"><div class="export-section-head"><div><h3>${icon('gitBranch')}ส่ง Commit ขึ้น GitHub Repository</h3><p>สถานะ: <b>ยังไม่ได้เชื่อมต่อ GitHub</b></p></div></div>
   <div class="github-setup-box">
    <strong>ยังไม่ได้เชื่อมต่อ GitHub (รอตั้งค่า Environment Variables)</strong>
    <p>ตั้งค่าตัวแปรสภาพแวดล้อมที่ยังว่างอยู่: ${missingList} (และสามารถกำหนด <code>GITHUB_CALLBACK_URL</code> เพื่อระบุ Callback URL เองได้)</p>
    ${callbackRow}
    <small>การใช้งานส่วนอื่นและการดาวน์โหลดไฟล์ <code>.md</code> ด้านบนใช้งานได้ตามปกติโดยไม่ต้องเชื่อม GitHub</small>
   </div>
  </div>`;
 }
 if(!githubState.connected){
  return `<div class="export-section github-section"><div class="export-section-head"><div><h3>${icon('gitBranch')}ส่ง Commit ขึ้น GitHub Repository</h3><p>สถานะ: <b>ยังไม่ได้เชื่อมต่อ GitHub</b></p></div></div>
   ${githubState.error?`<p class="github-error" role="alert">${esc(githubState.error)}</p>`:''}
   <div class="github-connect-bar">
    <div><strong>ยังไม่เชื่อมต่อบัญชี GitHub</strong><small>เชื่อมต่อผ่าน GitHub OAuth เพื่อเลือก Repository และสาขาที่ต้องการ Commit ไฟล์โร้ดแมพ</small></div>
    <button type="button" class="btn primary" data-action="githubConnect" ${githubState.connecting?'disabled':''}>${icon('gitBranch')}${githubState.connecting?'กำลังรอการยืนยันจาก GitHub…':'เชื่อมต่อ GitHub'}</button>
   </div>
  </div>`;
 }
 const repoOptions=githubState.repos.map(r=>`<option value="${esc(r.fullName)}" ${r.fullName===githubState.selectedRepo?'selected':''}>${esc(r.fullName)}${r.private?' (Private)':''}</option>`).join('');
 const branchOptions=githubState.branches.map(b=>`<option value="${esc(b.name)}" ${b.name===githubState.selectedBranch?'selected':''}>${esc(b.name)}${b.protected?' · protected':''}</option>`).join('');
 const baseBranchOptions=githubState.branches.map(b=>`<option value="${esc(b.name)}" ${b.name===(githubState.baseBranch||githubState.selectedBranch)?'selected':''}>${esc(b.name)}</option>`).join('');
 const pushSuccess=githubState.lastPush?`<div class="github-success" role="status">
   <div><strong>Commit ขึ้น GitHub สำเร็จแล้ว</strong><small>${esc(githubState.lastPush.repo)} · สาขา <code>${esc(githubState.lastPush.branch)}</code> · ไฟล์ <code>${esc(githubState.lastPush.filePath)}</code>${githubState.lastPush.createdBranch?' (สร้างสาขาใหม่)':''}</small></div>
   <div class="button-row">${githubState.lastPush.commitUrl?button('openUrl',icon('link')+'ดู Commit','secondary',`data-url="${esc(githubState.lastPush.commitUrl)}"`):''}${githubState.lastPush.fileUrl?button('openUrl',icon('file')+'เปิดไฟล์บน GitHub','secondary',`data-url="${esc(githubState.lastPush.fileUrl)}"`):''}</div>
  </div>`:'';
 return `<div class="export-section github-section">
  <div class="export-section-head">
   <div><h3>${icon('gitBranch')}ส่ง Commit ขึ้น GitHub Repository</h3><p>เชื่อมต่อแล้วในชื่อ <b>@${esc(githubState.user?.login||'github')}</b></p></div>
   <div class="button-row">${button('githubRefreshRepos','รีเฟรช Repo','text')}${button('githubLogout','ตัดการเชื่อมต่อ','text')}</div>
  </div>
  ${githubState.error?`<p class="github-error" role="alert">${esc(githubState.error)}</p>`:''}
  ${pushSuccess}
  <form id="github-push-form" class="github-push-form">
   <div class="form-grid">
    ${field('Repository ปลายทาง',`<select id="github-repo-select" name="repo" ${githubState.reposLoading||!githubState.repos.length?'disabled':''}>${githubState.reposLoading?'<option value="">กำลังโหลดรายการ Repository…</option>':repoOptions||'<option value="">ไม่พบ Repository ที่มีสิทธิ์เขียน</option>'}</select>`,'span-2')}
   </div>
   <div class="branch-mode-switch" role="group" aria-label="วิธีเลือกสาขา">
    <button type="button" class="chip ${githubState.branchMode==='existing'?'selected':''}" data-action="githubBranchMode" data-mode="existing" aria-pressed="${githubState.branchMode==='existing'}">ส่งเข้าสาขาที่มีอยู่</button>
    <button type="button" class="chip ${githubState.branchMode==='new'?'selected':''}" data-action="githubBranchMode" data-mode="new" aria-pressed="${githubState.branchMode==='new'}">สร้างสาขาใหม่แล้ว Commit</button>
   </div>
   ${githubState.branchMode==='new'
     ?`<div class="form-grid">${field('สาขาต้นทาง (Base Branch)',`<select id="github-base-branch" name="baseBranch" ${githubState.branchesLoading||!githubState.branches.length?'disabled':''}>${githubState.branchesLoading?'<option value="">กำลังโหลดสาขา…</option>':baseBranchOptions||'<option value="">ไม่พบสาขาใน Repository นี้</option>'}</select>`)}${field('ชื่อสาขาใหม่',input('newBranchName',newBranchVal,'id="github-new-branch" required maxlength="120" placeholder="เช่น docs/roadmap-update"'))}</div>`
     :`<div class="form-grid">${field('สาขา (Branch)',`<select id="github-branch-select" name="branch" ${githubState.branchesLoading||!githubState.branches.length?'disabled':''}>${githubState.branchesLoading?'<option value="">กำลังโหลดสาขา…</option>':branchOptions||'<option value="">ไม่พบสาขาใน Repository นี้</option>'}</select>`,'span-2')}</div>`
   }
   <div class="form-grid">
    ${field('พาธไฟล์ปลายทาง (.md)',input('filePath',filePathVal,'id="github-file-path" required maxlength="240" placeholder="docs/ROADMAP.md"'))}
    ${field('ข้อความ Commit',input('commitMessage',commitVal,'id="github-commit-message" required maxlength="200" placeholder="docs: update project roadmap"'))}
   </div>
   <div class="modal-actions">${button('close','ปิด','secondary')}<button type="submit" class="btn primary" ${githubState.pushing||!githubState.selectedRepo?'disabled':''}>${icon('upload')}${githubState.pushing?'กำลัง Commit ขึ้น GitHub…':'Commit & Push ขึ้น GitHub'}</button></div>
  </form>
 </div>`;
}
function renderExportGithubModalContent() {
 const meta=defaultMarkdownExportMeta(exportModalTargetId);
 return `<div class="export-modal-stack">
  <div class="export-section md-export-section">
   <div class="export-section-head">
    <div><h3>${icon('download')}ส่งออกเป็นไฟล์ Markdown (.md)</h3><p>ขอบเขต: <b>${esc(meta.scopeTitle)}</b> · ชื่อไฟล์ <code>${esc(meta.filename)}</code></p></div>
    <div class="button-row">${button('copyExportMarkdown',icon('copy')+'คัดลอก .md','secondary')}${button('downloadExportMarkdown',icon('download')+'ดาวน์โหลดไฟล์ .md','primary')}</div>
   </div>
   <details class="md-preview-toggle"><summary>ดูตัวอย่างเนื้อหา Markdown (${num(exportModalMarkdown.length)} ตัวอักษร)</summary><textarea class="ai-context-preview" rows="10" readonly>${esc(exportModalMarkdown)}</textarea></details>
  </div>
  <div id="github-section-slot">${renderGithubPushSection()}</div>
 </div>`;
}
function refreshExportGithubModalBody() {
 const slot=$('#github-section-slot');
 if(slot)slot.innerHTML=renderGithubPushSection();
}
async function exportGithubModal(targetId=null) {
 exportModalTargetId=targetId||null;
 githubState.error='';
 githubState.lastPush=null;
 const meta=defaultMarkdownExportMeta(exportModalTargetId);
 githubState.filePath=meta.filePath;
 githubState.commitMessage=meta.commitMessage;
 githubState.newBranchName=meta.branchSuggestion;
 exportModalMarkdown=exportModalTargetId
  ?(await getSharedContextFor(exportModalTargetId))
  :buildPortfolioMarkdown({projects:state.projects,settings:state.settings,crystal:crystalState});
 modal('ส่งออกโร้ดแมพ (.md / GitHub)',renderExportGithubModalContent(),true);
 await fetchGithubStatus();
}
function renderPresetPreview() {
  const slot=$('#roadmap-preset-preview');if(!slot)return;
  const preset=roadmapPresets[draftRoadmapPreset]||roadmapPresets.none;
  slot.innerHTML=preset.steps.length?`<div class="preset-steps-preview">${preset.steps.map((s,i)=>`<span><b>${i+1}.</b> ${esc(s.title)}</span>`).join('<span class="preset-arrow" aria-hidden="true">→</span>')}</div>`:'<small class="muted">สร้างโปรเจกต์เปล่า แล้วค่อยเพิ่มขั้นตอนโร้ดแมพเองทีหลัง</small>';
}
function projectModal(id=null, prefill=null) {
  const p=state.projects.find(p=>p.id===id);
  editorBase=p?structuredClone(p):null;
  pendingCrystalLink=(!p&&prefill?.crystalLink)?prefill.crystalLink:null;
  trackingDraft=structuredClone(p?.tracking||{});
  draftFields=structuredClone(p?.fields || []);draftIcon=p?.icon || 'sparkles';
  draftRoadmapPreset=p?'none':'software';
  const initTitle=p?p.title:(prefill?.title||'');
  const initDesc=p?p.description:(prefill?.description||'');
  const initNote=p?p.note:(prefill?.note||'');
  const defaultNewStatus=prefill?.status||(dashboardTab==='upcoming'?'planning':dashboardTab==='on_light'?'tracking':'active');
  const hasAdvanced=Boolean(p&&(p.milestone||p.lead||p.hoursSaved||p.note||p.fields?.length||Object.values(p.tracking||{}).some(Boolean)));
  const presetPicker=!p?`<div class="preset-section"><span class="preset-label">${icon('map')}แม่แบบโร้ดแมพเริ่มต้น (สร้างเฟสให้พร้อมเดินงานกับ AI ทันที)</span><div class="preset-chips">${Object.entries(roadmapPresets).map(([key,item])=>`<button type="button" class="chip ${draftRoadmapPreset===key?'selected':''}" data-action="pickRoadmapPreset" data-id="${key}" aria-pressed="${draftRoadmapPreset===key}">${esc(item.label)}</button>`).join('')}</div><div id="roadmap-preset-preview"></div></div>`:'';
  modal(p?'แก้ไขโปรเจกต์':(prefill?.crystalLink?'ส่งไอเดีย Crystal เป็นโปรเจกต์':'สร้างโปรเจกต์ใหม่'),`<form id="project-form" data-id="${esc(id||'')}" class="compact-project-form">
    <div class="form-grid">
      ${field('ชื่อโปรเจกต์',input('title',initTitle,'required maxlength="180" placeholder="เช่น ระบบจองคิว หรือ สตูดิโอสติกเกอร์"'),'span-2')}
      ${field('เป้าหมาย / คำอธิบายสั้น ๆ',`<textarea name="description" rows="2" maxlength="10000" placeholder="โปรเจกต์นี้ทำเพื่ออะไร และผลลัพธ์ที่อยากได้คืออะไร">${esc(initDesc)}</textarea>`,'span-2')}
    </div>
    <div class="compact-icon-row"><span class="compact-row-label">ไอคอน</span><div class="icon-picker compact" aria-label="ไอคอนโปรเจกต์">${['sparkles','sun','moon','leaf','rocket','heart','cloud','palette'].map(i=>`<button type="button" class="icon-option ${i===draftIcon?'selected':''}" data-action="pickIcon" data-id="${i}" aria-label="${i}">${icon(i)}</button>`).join('')}</div></div>
    <div class="form-grid cols-3">
      ${field('ประเภทโปรเจกต์',`<select name="projectType" id="project-type-select">${Object.values(PROJECT_TYPES).map(t=>`<option value="${esc(t.id)}" ${resolveProjectType(p).id===t.id?'selected':''}>${esc(t.label)}</option>`).join('')}</select>`)}
      ${field('สถานะปัจจุบัน',`<select name="status">${Object.entries(statuses).map(([v,l])=>`<option value="${v}" ${canonicalStatus(p?.status||defaultNewStatus)===v?'selected':''}>${l}</option>`).join('')}</select>`)}
      ${field('ระดับร่วมงานกับ AI',`<select name="autonomy">${Object.entries(autonomy).map(([v,l])=>`<option value="${v}" ${(p?.autonomy||'copilot_50')===v?'selected':''}>${l}</option>`).join('')}</select>`)}
    </div>
    ${presetPicker}
    <details class="modal-more" ${hasAdvanced?'open':''}>
      <summary>รายละเอียดเพิ่มเติม · บรีฟ, ผู้ช่วย, ฟิลด์เฉพาะ, ข้อมูลติดตาม</summary>
      <div class="modal-more-body">
        <div class="form-grid">
          ${field('ก้าวถัดไป / Milestone',input('milestone',p?.milestone,'maxlength="500" placeholder="สิ่งสำคัญถัดไปที่อยากทำให้เสร็จ"'),'span-2')}
          ${field('จุดติดขัด / สิ่งที่รออยู่ (Blocker)',input('blocker',p?.blocker||'','maxlength="300" placeholder="เช่น รอคีย์ API, รอตรวจหน้าเว็บ (เว้นว่างได้)"'),'span-2')}
          ${field('ผู้ช่วย / AI Lead',input('lead',p?.lead,'maxlength="100" placeholder="เช่น GO"'))}
          ${field('เวลาที่ประหยัดได้ (ชม. · บันทึกเอง)',input('hoursSaved',p?.hoursSaved??0,'type="number" min="0" max="1000000" step="0.1" required'))}
        </div>
        <section id="tracking-fields"></section>
        <div class="modal-subblock">
          <div class="section-heading"><h4>บรีฟและข้อตกลง</h4><div class="template-chips">${[['product','สินค้าดิจิทัล'],['website','เว็บไซต์'],['creative','งานสร้างสรรค์']].map(([tid,label])=>button('template',label,'chip',`data-id="${tid}"`)).join('')}</div></div>
          ${field('บันทึก / ขอบเขต / เกณฑ์สำเร็จ',`<textarea name="note" rows="4" maxlength="10000" placeholder="เป้าหมาย ผู้ใช้ สิ่งที่ต้องทำ และเกณฑ์ที่บอกว่างานสำเร็จ">${esc(initNote)}</textarea>`)}
        </div>
        <div class="modal-subblock">
          <div class="section-heading"><h4>ฟิลด์เพิ่มเติมของโปรเจกต์</h4>${button('addField',icon('plus')+'เพิ่มฟิลด์','text')}</div>
          <div id="custom-fields"></div>
        </div>
      </div>
    </details>
    <div class="modal-actions">${p?button('deleteProject',icon('trash')+'ลบโปรเจกต์','danger-subtle',`data-id="${esc(p.id)}"`):''}<span class="modal-spacer"></span>${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">${icon('check')}${p?'บันทึกการเปลี่ยนแปลง':'สร้างโปรเจกต์'}</button></div>
  </form>`,true);
  renderFields();renderTrackingFields(p?.category||'general');renderPresetPreview();
}
function crystalCardModal(cardId=null, defaultProjectId=null, prefill=null) {
  const c=(crystalState.cards||[]).find(x=>x.id===cardId);
  const colors=CrystalUI?CrystalUI.COLORS:{sky:{label:'ฟ้าใส'},mint:{label:'มินต์'},amber:{label:'อำพัน'},rose:{label:'โรส'},violet:{label:'ไวโอเลต'},slate:{label:'สเลต'}};
  const initProject=c?c.projectId:(defaultProjectId||'');
  modal(c?'แก้ไขการ์ดไอเดีย':'การ์ดไอเดีย Crystal ใหม่',`<form id="crystal-card-form" data-id="${esc(c?.id||'')}">
    ${field('หัวข้อไอเดีย',input('title',c?c.title:(prefill?.title||''),'required maxlength="180" placeholder="เช่น ไอเดียปรับหน้าแชตหรือบทเรียนที่เจอ"'))}
    ${field('รายละเอียด',`<textarea name="content" rows="6" maxlength="20000" placeholder="จดไอเดีย ข้อสังเกต สิ่งที่ได้เรียนรู้ หรือบริบทที่ไม่อยากให้หาย">${esc(c?c.content:(prefill?.content||''))}</textarea>`)}
    <div class="form-grid">
      ${field('สีการ์ด',`<select name="color">${Object.entries(colors).map(([k,v])=>`<option value="${k}" ${(c?.color||'sky')===k?'selected':''}>${esc(v.label)}</option>`).join('')}</select>`)}
      ${field('เชื่อมกับโปรเจกต์ (ถ้ามี)',`<select name="projectId"><option value="">ยังไม่เชื่อมโปรเจกต์</option>${state.projects.map(p=>`<option value="${esc(p.id)}" ${initProject===p.id?'selected':''}>${esc(p.title)}</option>`).join('')}</select>`)}
    </div>
    ${field('แท็ก (คั่นด้วยลูกน้ำ ,)',input('tags',(c?.tags||prefill?.tags||[]).join(', '),'maxlength="400" placeholder="เช่น ui, lesson, cantry"'))}
    ${field('ที่มา / แหล่งอ้างอิง',input('source',c?c.source:(prefill?.source||''),'maxlength="300" placeholder="เช่น บทสนทนา, Moon, ทดสอบรอบ 2"'))}
    <div class="modal-actions">${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">${icon('check')}${c?'บันทึกการ์ด':'สร้างการ์ดไอเดีย'}</button></div>
  </form>`);
}
function crystalSummaryModal(summaryId=null, fromSelected=false) {
  const s=(crystalState.summaries||[]).find(x=>x.id===summaryId);
  const picked=fromSelected?(crystalState.cards||[]).filter(c=>crystalSelected.has(c.id)):[];
  const cardIds=s?s.cardIds:picked.map(c=>c.id);
  const draftContent=s?s.content:(CrystalUI?CrystalUI.synthesizeDraft(picked):'');
  const draftTitle=s?s.title:(picked.length===1?picked[0].title:picked.length?`สรุปไอเดีย (${picked.length} การ์ด)`:'');
  const inferredProject=s?s.projectId:(picked.find(c=>c.projectId)?.projectId||'');
  modal(s?'แก้ไขผลึกสรุป':'ตกผลึกสรุปจากการ์ดที่เลือก',`<form id="crystal-summary-form" data-id="${esc(s?.id||'')}" data-card-ids="${esc(JSON.stringify(cardIds))}">
    ${field('ชื่อผลึกสรุป',input('title',draftTitle,'required maxlength="180" placeholder="เช่น แผนตกผลึกฟีเจอร์ใหม่"'))}
    ${field('เชื่อมกับโปรเจกต์ (ถ้ามี)',`<select name="projectId"><option value="">ยังไม่เชื่อมโปรเจกต์</option>${state.projects.map(p=>`<option value="${esc(p.id)}" ${inferredProject===p.id?'selected':''}>${esc(p.title)}</option>`).join('')}</select>`)}
    ${field('เนื้อหาสรุป (จัดเรียงจากต้นฉบับในเครื่อง)',`<textarea name="content" rows="9" maxlength="40000">${esc(draftContent)}</textarea>`)}
    <label class="crystal-checkbox-field"><input type="checkbox" name="publishedMemory" ${(s?.publishedMemory)?'checked':''}><span>ปักเป็น “ความจำโปรเจกต์” (แสดงในหน้าโปรเจกต์และพร้อมคัดลอกให้ AI)</span></label>
    ${cardIds.length?`<p class="form-hint">${icon('sparkles')}อ้างอิงจากการ์ดต้นทาง ${cardIds.length} ใบ</p>`:''}
    <div class="modal-actions">${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">${icon('check')}บันทึกผลึกสรุป</button></div>
  </form>`,true);
}
function crystalTaskModal(kind, itemId) {
  const item=kind==='summary'?(crystalState.summaries||[]).find(x=>x.id===itemId):(crystalState.cards||[]).find(x=>x.id===itemId);
  if(!item)return toast('ไม่พบรายการ Crystal',true);
  if(!state.projects.length)return toast('สร้างโปรเจกต์ใน Sun ก่อนเพิ่มงานย่อย',true);
  const targetDefault=item.projectId&&state.projects.some(p=>p.id===item.projectId)?item.projectId:state.projects[0].id;
  modal('ส่งเข้าเป็นงานย่อยในโปรเจกต์',`<form id="crystal-task-form" data-kind="${esc(kind)}" data-id="${esc(itemId)}">
    ${field('เลือกโปรเจกต์ปลายทาง',`<select name="projectId">${state.projects.map(p=>`<option value="${esc(p.id)}" ${targetDefault===p.id?'selected':''}>${esc(p.title)}</option>`).join('')}</select>`)}
    ${field('ชื่องานย่อย',input('title',item.title.slice(0,500),'required maxlength="500"'))}
    ${field('ผู้รับผิดชอบ',`<select name="assignedTo"><option value="founder">ฉัน</option><option value="ai">AI</option></select>`)}
    <label class="crystal-checkbox-field"><input type="checkbox" name="appendNote" checked><span>แนบสรุป/รายละเอียดต่อท้ายบรีฟโปรเจกต์ด้วย</span></label>
    <div class="modal-actions">${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">${icon('plus')}เพิ่มงานย่อย</button></div>
  </form>`);
}
function cantrySendModal(taskId=null) {
  const p=state.projects.find(x=>x.id===projectId);if(!p)return;
  const task=taskId?(p.tasks||[]).find(t=>t.id===taskId):null;
  const repos=(cantryState.repositories&&cantryState.repositories.length)?cantryState.repositories:['pureekangraw-ops/myoffice','pureekangraw-ops/ygg-rider-map'];
  const owners=(cantryState.owners&&cantryState.owners.length)?cantryState.owners:['codex','agy'];
  const hasMemory=(crystalState.summaries||[]).some(s=>s.projectId===p.id)||(crystalState.cards||[]).some(c=>c.projectId===p.id);
  const initialPrompt=CantryPanel?CantryPanel.buildProjectPrompt({project:p,task,crystal:crystalState,includeMemory:hasMemory}):(task?.title||p.title);
  modal('ส่งงานเข้า CANTRY CLI',`<form id="cantry-send-form" data-project-id="${esc(p.id)}" data-task-id="${esc(taskId||'')}">
    <div class="form-grid">
      ${field('Repository',`<select name="repo">${repos.map(r=>`<option value="${esc(r)}">${esc(r)}</option>`).join('')}</select>`)}
      ${field('ทีม Agent',`<select name="owner">${owners.map(o=>`<option value="${esc(o)}">${o==='agy'?'AGY (Antigravity)':'Codex CLI'}</option>`).join('')}</select>`)}
    </div>
    ${field('โหมดการทำงาน (Lane)',`<select name="lane"><option value="code">Code — งานโค้ดทั่วไป (Worktree แยก, รอตรวจ/Draft PR)</option><option value="test">Test Lane — เส้นทดสอบแยก Sandbox (ไม่สร้าง staging ใหม่)</option></select>`)}
    ${hasMemory?`<label class="crystal-checkbox-field"><input type="checkbox" id="cantry-include-memory" name="includeMemory" checked><span>แนบ Crystal Memory ของโปรเจกต์นี้ในโจทย์</span></label>`:''}
    ${field('โจทย์ที่จะส่งให้ทีม CLI',`<textarea id="cantry-send-task" name="task" rows="8" maxlength="10000" required>${esc(initialPrompt)}</textarea>`)}
    <div class="modal-actions">${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">${icon('rocket')}ส่งเข้าคิว CANTRY</button></div>
  </form>`,true);
}
function cantryFollowupModal(jobId) {
  modal('สั่งงานต่อใน Worktree เดิม',`<form id="cantry-followup-form" data-job-id="${esc(jobId)}">
    <p class="form-hint">ใบงาน <code>${esc(jobId)}</code> · ใช้ Worktree เดิมต่อเนื่องโดยไม่ต้องเปิดห้องใหม่</p>
    ${field('สิ่งที่ต้องการให้ทำต่อหรือทดสอบเพิ่ม',`<textarea name="task" rows="5" maxlength="10000" required placeholder="เช่น แก้เคสทดสอบที่เพิ่มแล้วรันเทสต์ซ้ำ"></textarea>`)}
    <div class="modal-actions">${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">${icon('arrow')}ส่งคำสั่งต่อ</button></div>
  </form>`);
}
function cantryResultModal(result) {
  lastCantryResult=result;
  const body=CantryPanel?CantryPanel.renderResultModalBody({result,esc,icon,button}):'';
  modal('ผลลัพธ์และ Diff จาก CANTRY',body,true);
}
function renderTrackingFields(category) {
 const keys=trackingKeys[category]||[];
 $('#tracking-fields').innerHTML=keys.length?`<h3 class="tracking-form-title">หัวข้อติดตาม${category==='software'?'โปรแกรม':'สินค้าดิจิทัล'}</h3><div class="form-grid">${keys.map(key=>field(trackingLabels[key],`<textarea name="track_${key}" rows="2" maxlength="4000">${esc(trackingDraft[key]||'')}</textarea>`,key===keys.at(-1)?'span-2':'')).join('')}</div>`:'';
}
function resourceModal(id=null) {
 resourceBase=id?structuredClone(state.projects.find(p=>p.id===projectId).fields.find(f=>f.id===id)):null;
 resourceFile=resourceBase?.type==='file'?resourceBase.value:null;resourceDraftValues={url:resourceBase?.type==='url'?resourceBase.value:'',path:resourceBase?.type==='text'?resourceBase.value:''};
 const kind=resourceBase?(resourceBase.type==='file'?'file':resourceBase.type==='url'?'url':'path'):'file';
 modal(resourceBase?'แก้ไขไฟล์หรือดัชนี':'เพิ่มไฟล์หรือดัชนี',`<form id="resource-form" data-item-id="${resourceBase?.id||uid()}">${field('ชื่อรายการ',input('label',resourceBase?.label||'','required maxlength="100" placeholder="เช่น ชุดสติกเกอร์พร้อมส่ง"'))}${field('เก็บแบบไหน',`<select id="resource-kind" name="kind"><option value="file" ${kind==='file'?'selected':''}>แนบไฟล์เข้าแอป (ไม่เกิน10 MB)</option><option value="url" ${kind==='url'?'selected':''}>ลิงก์ไปยังไฟล์ / โฟลเดอร์</option><option value="path" ${kind==='path'?'selected':''}>ดัชนีตำแหน่งไฟล์ในเครื่อง</option></select>`)}<div class="form-grid">${field('รุ่น / เวอร์ชัน',input('assetVersion',resourceBase?.assetVersion||'','maxlength="80" placeholder="เช่น v2"'))}${field('สถานะไฟล์',`<select name="assetStage">${Object.entries(assetStages).map(([v,label])=>`<option value="${v}" ${(resourceBase?.assetStage||'source')===v?'selected':''}>${label}</option>`).join('')}</select>`)}</div><div id="resource-kind-fields"></div><div class="modal-actions">${resourceBase?button('resourceDelete',icon('trash')+'ลบ','danger-subtle',`data-id="${esc(resourceBase.id)}"`):''}<span class="modal-spacer"></span>${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">${icon('check')}บันทึกในดัชนี</button></div></form>`);renderResourceKind(kind);
}
function renderResourceKind(kind) {
 const selector=$('#resource-kind');const previous=selector.dataset.previous;const value=$('#resource-kind-fields [name=resourceValue]');if(previous&&value)resourceDraftValues[previous]=value.value;selector.dataset.previous=kind;
 $('#resource-kind-fields').innerHTML=kind==='file'?`<p class="form-hint">ไฟล์แนบเก็บในแอปและรวมในไฟล์สำรอง ไฟล์ใหญ่ใช้ลิงก์หรือตำแหน่งไฟล์แทนได้</p>${button('resourceChoose',icon('upload')+'เลือกไฟล์','secondary')}<p id="resource-filename">${esc(resourceFile?.name||'ยังไม่เลือกไฟล์')}</p>`:kind==='url'?field('ลิงก์ไฟล์ / โฟลเดอร์',input('resourceValue',resourceDraftValues.url||'','type="url" required maxlength="4000" placeholder="https://…"')):field('ตำแหน่งไฟล์จริง',input('resourceValue',resourceDraftValues.path||'','required maxlength="4000" placeholder="เช่น /home/…/ชุดพร้อมส่ง.zip"'));
}
function renderFields() {
  $('#custom-fields').innerHTML=draftFields.map((f,i)=>`<div class="custom-field-row" data-index="${i}"><div class="custom-field-header"><input aria-label="ชื่อฟิลด์" data-custom="label" value="${esc(f.label)}" placeholder="ชื่อฟิลด์" maxlength="100" required><select aria-label="ชนิดฟิลด์" data-custom="type">${Object.entries({text:'ข้อความ',url:'ลิงก์',number:'ตัวเลข',tag:'แท็ก',date:'วันที่',dropdown:'ตัวเลือก',file:'ไฟล์แนบ'}).map(([v,l])=>`<option value="${v}" ${f.type===v?'selected':''}>${l}</option>`).join('')}</select><button type="button" class="icon-btn" data-action="removeField" data-id="${i}" aria-label="ลบฟิลด์">${icon('close')}</button></div>${f.type==='file'?`<div class="file-picker">${button('chooseFile',icon('upload')+(f.value?esc(f.value.name):'เลือกไฟล์ในเครื่อง'),'secondary',`data-id="${i}"`)}${f.value?button('clearFile','เอาไฟล์ออก','text',`data-id="${i}"`):''}</div>`:f.type==='dropdown'?`<input data-custom="options" aria-label="ตัวเลือกคั่นด้วยจุลภาค" value="${esc(f.options.join(', '))}" placeholder="ตัวเลือก คั่นด้วยจุลภาค เช่น ร่าง, พร้อมใช้"><select data-custom="value" aria-label="ค่าที่เลือก"><option value="">เลือกค่า</option>${f.options.map(v=>`<option ${f.value===v?'selected':''}>${esc(v)}</option>`).join('')}</select>`:`<input data-custom="value" aria-label="ค่าฟิลด์" value="${esc(f.value)}" type="${{url:'url',number:'number',date:'date'}[f.type]||'text'}" ${f.type==='number'?'step="any" min="-10000000000" max="10000000000"':''} placeholder="ค่าของฟิลด์">`}</div>`).join('');
}
function productModal(id=null) {
  const p=state.products.find(p=>p.id===id);
  editorBase=p?structuredClone(p):null;
  modal(p?'ดูแลผลงานของคุณ':'ให้ผลงานมีพื้นที่เติบโต',`<form id="product-form" data-id="${esc(id||'')}"><div class="form-grid">${field('ชื่อผลงาน / สินค้า',input('name',p?.name,'required maxlength="180" placeholder="สิ่งที่คุณสร้าง"'),'span-2')}${field('ลิงก์หน้าร้าน / เว็บไซต์',input('url',p?.url,'type="url" placeholder="https://…"'),'span-2')}${field('โปรเจกต์ที่เกี่ยวข้อง',`<select name="projectId"><option value="">ไม่ระบุ</option>${state.projects.map(x=>`<option value="${esc(x.id)}" ${p?.projectId===x.id?'selected':''}>${esc(x.title)}</option>`).join('')}</select>`)}${field('สถานะ',`<select name="status">${Object.entries({live:'เปิดขายแล้ว',draft:'ฉบับร่าง',paused:'พักไว้ก่อน'}).map(([v,l])=>`<option value="${v}" ${(p?.status||'draft')===v?'selected':''}>${l}</option>`).join('')}</select>`)}${field('ยอดขายสะสม (บาท · บันทึกเอง)',input('revenue',p?.revenue??0,'type="number" min="0" max="10000000000" step="0.01" required'),'span-2')}</div><p class="form-hint">ยอดขายนี้มาจากข้อมูลที่คุณกรอก ยังไม่เชื่อมกับหน้าร้าน</p><div class="modal-actions">${p?button('deleteProduct',icon('trash'),'danger',`data-id="${esc(p.id)}" aria-label="ลบผลงาน"`):''}${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">บันทึกผลงาน ${icon('check')}</button></div></form>`);
}
function settingsModal() {
  settingsBase=structuredClone(state.settings);
  modal('พื้นที่ในจังหวะของคุณ',`<form id="settings-form"><div class="form-grid">${field('ชื่อที่อยากให้เรียก',input('name',state.settings.name,'required maxlength="80"'),'span-2')}${field('เป้าหมายเวลาที่อยากได้คืน (ชั่วโมง)',input('goalHours',state.settings.goalHours,'type="number" min="1" max="1000000" required step="0.1"'))}${field('มูลค่าเวลาของคุณต่อชั่วโมง (บาท)',input('hourlyRate',state.settings.hourlyRate,'type="number" min="0" max="1000000" step="0.01" required'))}</div><div class="settings-info"><h3>${icon('cloud')}ข้อมูลอยู่กับคุณ</h3><p>โปรเจกต์ บันทึก และไฟล์แนบเก็บในคอมเครื่องนี้ สำรองเป็นไฟล์เดียวเพื่อนำกลับมาใช้ได้</p><div class="button-row">${button('export',icon('download')+'สำรองข้อมูล','secondary')}${button('importPrompt',icon('upload')+'นำเข้าข้อมูล','secondary')}${button('openData',icon('folder')+'เปิดโฟลเดอร์ข้อมูล','text')}</div></div><div class="settings-info"><h3>${icon('sparkles')}โกผ่านหมึก</h3><p>สั่งโกในแชตที่เชื่อมหมึกได้เลย เช่น “อ่านโปรเจกต์ใน Dear My Future” หรือ “เพิ่มงานในโปรเจกต์นี้” โกอ่านและอัปเดตข้อมูลในแอปนี้ผ่านหมึกได้เมื่อคอมเปิดและต่ออินเทอร์เน็ต</p><p>${bridge.configured?'ตั้งค่าตัวเชื่อมแล้ว':'ยังไม่ได้ตั้งค่าตัวเชื่อม'}${bridge.lastVerifiedCall?' · ติดต่อสำเร็จล่าสุด '+esc(new Date(bridge.lastVerifiedCall*1000).toLocaleString('th-TH')):' · ยังไม่มีผลยืนยันจากหมึก'}</p></div><div class="modal-actions">${button('close','ยกเลิก','secondary')}<button class="btn primary" type="submit">บันทึก ${icon('check')}</button></div></form>`);
}
let confirmAction=null;
function confirmDialog(title,body,action,label='ยืนยัน',kind='primary') {
  confirmAction=action;
  modal(title,`<p class="confirm-copy">${esc(body)}</p><div class="modal-actions">${button('close','ยกเลิก','secondary')}${button('confirm',label,kind)}</div>`);
}
const actions = {
  projectView:el=>{if(!['roadmap','list','board'].includes(el.dataset.view))return;projectView=el.dataset.view;render();},
  copyRoadmapContext:async el=>{const id=el.dataset.id||projectId;const text=await getSharedContextFor(id);if(!text)return;await native('clipboard',{text});toast('คัดลอกบริบทโร้ดแมพให้ AI แล้ว — วางในแชต AI ได้เลย');},
  previewRoadmapContext:async el=>{const id=el.dataset.id||projectId;await roadmapContextModal(id);},
  downloadRoadmapMd:async el=>{const id=el.dataset.id||projectId;const text=await getSharedContextFor(id);if(!text)return;const meta=defaultMarkdownExportMeta(id);downloadMarkdownBlob(meta.filename,text);toast('ดาวน์โหลดไฟล์ '+meta.filename+' แล้ว');},
  openExportGithub:async el=>{await exportGithubModal(el.dataset.id||null);},
  downloadExportMarkdown:()=>{if(!exportModalMarkdown)return;const meta=defaultMarkdownExportMeta(exportModalTargetId);downloadMarkdownBlob(meta.filename,exportModalMarkdown);toast('ดาวน์โหลดไฟล์ '+meta.filename+' แล้ว');},
  copyExportMarkdown:async()=>{if(!exportModalMarkdown)return;await native('clipboard',{text:exportModalMarkdown.slice(0,50000)});toast('คัดลอกเนื้อหา Markdown แล้ว');},
  copyCallbackUrl:async el=>{const url=el.dataset.url||'';if(!url)return;await native('clipboard',{text:url});toast('คัดลอก Callback URL แล้ว');},
  githubConnect:async()=>{await startGithubOAuthConnect();},
  githubLogout:async()=>{await disconnectGithub();},
  githubRefreshRepos:async()=>{await fetchGithubRepos();},
  githubBranchMode:el=>{const mode=el.dataset.mode;if(mode!=='existing'&&mode!=='new')return;githubState.branchMode=mode;refreshExportGithubModalBody();},
  purposeEdit:()=>purposeModal(),workflowNew:()=>workflowModal(),workflowEdit:el=>workflowModal(el.dataset.id),
  workflowMove:el=>mutate(d=>{const p=d.projects.find(p=>p.id===projectId),steps=p.workflow||[],i=steps.findIndex(s=>s.id===el.dataset.id),next=i+Number(el.dataset.direction);if(i<0||next<0||next>=steps.length)return false;const step=steps.splice(i,1)[0];steps.splice(next,0,step);p.updatedAt=now();},'เรียงเส้นทางงานแล้ว'),
  workflowDelete:el=>{const id=el.dataset.id;confirmDialog('ลบขั้นตอนนี้?', 'เอาเฉพาะขั้นตอนนี้ออกจากเส้นทาง ประวัติที่บันทึกไว้ยังอยู่',async()=>{const ok=await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.workflow=(p.workflow||[]).filter(s=>s.id!==id);p.updatedAt=now();},'ลบขั้นตอนแล้ว');if(ok)closeModal();},'ลบขั้นตอน','danger');},
  go:()=>openGo(), goProject:el=>openGo(el.dataset.id),
  goCheck:async()=>{await native('goCheck');await loadGo();},
  goReconcile:async el=>{await native('goReconcile',{id:el.dataset.id});toast('กำลังตรวจคำสั่งเดิมในแชต โดยไม่ส่งซ้ำ');},
  resourceNew:()=>resourceModal(),resourceEdit:el=>resourceModal(el.dataset.id),resourceChoose:async()=>{const chosen=await native('chooseFile');if(chosen){resourceFile=chosen;$('#resource-filename').textContent=chosen.name;const label=$('#resource-form [name=label]');if(!label.value)label.value=chosen.name.slice(0,100);}},
  resourceDelete:el=>{const id=el.dataset.id;const p=state.projects.find(x=>x.id===projectId);const item=(p?.fields||[]).find(f=>f.id===id);if(!item)return;confirmDialog('ลบไฟล์หรือดัชนีนี้ไหม?',`“${item.label}” จะถูกลบออกจากโปรเจกต์นี้`,async()=>{const ok=await mutate(d=>{const proj=d.projects.find(x=>x.id===projectId);if(!proj)return false;proj.fields=(proj.fields||[]).filter(f=>f.id!==id);proj.updatedAt=now();},'ลบไฟล์/ดัชนีแล้ว');if(ok)closeModal();},'ลบรายการ','danger');},
  resourceCopy:async el=>{const p=state.projects.find(p=>p.id===projectId);await native('clipboard',{text:p.fields.find(f=>f.id===el.dataset.id).value});toast('คัดลอกตำแหน่งไฟล์แล้ว');},
  snapshotsNewer:()=>{snapshotOffset=Math.max(0,snapshotOffset-30);render();$('#snapshot-archive').open=true;},snapshotsOlder:()=>{snapshotOffset+=30;render();$('#snapshot-archive').open=true;},
  progressNew:()=>progressModal(),progressTask:el=>progressModal(el.dataset.id),
  journalOlder:async()=>{journalOffset+=20;await loadJournal();},journalNewer:async()=>{journalOffset=Math.max(0,journalOffset-20);await loadJournal();},
  journalAll:async()=>{journalTaskId=null;journalOffset=0;await loadJournal();},
  moveMoon:()=>moveModal(),moveSun:()=>moveTo('active'),
  moveUpcoming:async el=>{const id=el.dataset.id||projectId;if(!id)return;const ok=await mutate(d=>{const p=d.projects.find(x=>x.id===id);if(!p)return false;p.status='paused';p.pinnedToday=false;p.updatedAt=now();log(d,'พักกลับ Upcoming · '+p.title,id);},'พักโปรเจกต์กลับไป Upcoming แล้ว');if(ok&&!projectId)render();},
  moveOnPath:async el=>{const id=el.dataset.id||projectId;if(!id)return;const ok=await mutate(d=>{const p=d.projects.find(x=>x.id===id);if(!p)return false;p.status='active';p.updatedAt=now();log(d,'ย้ายเข้า On Path · '+p.title,id);},'ส่งโปรเจกต์เข้า On Path แล้ว');if(ok&&!projectId)route('on_path');},
  moveOnLight:async el=>{const id=el.dataset.id||projectId;if(!id)return;const ok=await mutate(d=>{const p=d.projects.find(x=>x.id===id);if(!p)return false;p.status='tracking';p.pinnedToday=false;p.updatedAt=now();log(d,'ย้ายเข้า On Light · '+p.title,id);},'ส่งโปรเจกต์เข้า On Light (ติดตามระยะยาว) แล้ว');if(ok&&projectId){detailTab='onlight';render();}else if(ok){route('on_light');}},
  togglePinToday:async el=>{
   const id=el.dataset.id||projectId;if(!id)return;
   const target=state.projects.find(x=>x.id===id);if(!target)return;
   const nextPinned=!target.pinnedToday;
   if(nextPinned&&projectZone(target)==='on_path'){
    const currentPinned=state.projects.filter(x=>x.id!==id&&projectZone(x)==='on_path'&&x.pinnedToday).length;
    if(currentPinned>=3)return toast('ปักหมุดโฟกัสวันนี้ครบ 3 โปรเจกต์แล้ว — ถอดหมุดอันเดิมก่อนเพื่อรักษาโฟกัส',true);
   }
   await mutate(d=>{
    const p=d.projects.find(x=>x.id===id);if(!p)return false;
    p.pinnedToday=nextPinned;p.updatedAt=now();
    log(d,(nextPinned?'ปักหมุดโฟกัสวันนี้: ':'ถอดหมุดโฟกัสวันนี้: ')+p.title,p.id);
   },nextPinned?`ปักหมุด “${target.title}” เป็นโฟกัสวันนี้แล้ว`:'ถอดหมุดโฟกัสวันนี้แล้ว');
  },
  handoverToggle:async el=>{
   const id=el.dataset.id||projectId;const target=el.dataset.target;
   if(!id||!['ai','founder','both'].includes(target))return;
   const ok=await mutate(d=>{
    const p=d.projects.find(x=>x.id===id);if(!p)return false;
    p.handoffOwner=target;
    const steps=Array.isArray(p.workflow)?p.workflow:[];
    const activeStep=steps.find(s=>s.status==='active')||steps.find(s=>s.status==='paused');
    if(activeStep)activeStep.owner=target;
    p.updatedAt=now();
    log(d,(target==='ai'?'ส่งไม้ต่อให้ AI: ':target==='founder'?'รับไม้ต่อกลับมาฝั่งฉัน: ':'ปรับเป็นทำร่วมกัน: ')+p.title,p.id);
   },target==='founder'?'รับไม้ต่อกลับมาฝั่งฉันแล้ว':target==='both'?'ปรับเป็นทำร่วมกันแล้ว':'');
   if(ok&&target==='ai'){
    const ctx=await getSharedContextFor(id);
    if(ctx){
     const prompt=`> [Handover → AI] ส่งไม้ต่อให้ AI ดำเนินการต่อในโปรเจกต์นี้ตามสถานะ โร้ดแมพ งานค้าง และจุดติดขัดด้านล่าง\n\n${ctx}`.slice(0,50000);
     await native('clipboard',{text:prompt});
     toast('ส่งไม้ต่อให้ AI และคัดลอกบริบทแล้ว — วางในแชต AI ได้เลย');
    }else{
     toast('ส่งไม้ต่อให้ AI แล้ว');
    }
   }
  },
  editBlocker:el=>{
   const id=el.dataset.id||projectId;if(!id)return;
   editingBlockerId=id;render();
   const inp=document.getElementById('blocker-input-'+id);
   if(inp){inp.focus();inp.setSelectionRange(inp.value.length,inp.value.length);}
  },
  cancelBlockerEdit:()=>{editingBlockerId=null;render();},
  clearBlocker:async el=>{
   const id=el.dataset.id||projectId;if(!id)return;
   editingBlockerId=null;
   await mutate(d=>{
    const p=d.projects.find(x=>x.id===id);if(!p)return false;
    p.blocker='';p.updatedAt=now();
    log(d,'ปลดล็อกจุดติดขัด: '+p.title,p.id);
   },'ปลดล็อกจุดติดขัดแล้ว');
  },
  pickUpcomingType:el=>{const t=el.dataset.type;if(!Object.hasOwn(PROJECT_TYPES,t))return;const form=$('#upcoming-creator-form');if(form){const fd=Object.fromEntries(new FormData(form));upcomingDraft={title:fd.title||'',description:fd.description||'',autonomy:fd.autonomy||'copilot_50',lead:fd.lead||'',trackingValue:fd.trackingValue||'',note:fd.note||''};}upcomingDraftType=t;render();},
  onPathHandoff:el=>{const h=el.dataset.handoff;if(!['all','pinned','founder','ai','both','blocked'].includes(h))return;onPathHandoffFilter=h;render();},
  zone:el=>{const z=el.dataset.zone;if(!['on_future','upcoming','on_path','on_light'].includes(z))return;route(z);},
  dashboardTab:el=>{const tab=el.dataset.tab;route(tab);},
  detailTab:el=>{const tab=el.dataset.tab;if(!['plan','execute','review','onlight','manage'].includes(tab))return;detailTab=tab;render();},
  taskOwnerFilter:el=>{const owner=el.dataset.owner;if(!['all','founder','ai'].includes(owner))return;taskOwnerFilter=owner;render();},
  pickRoadmapPreset:el=>{const key=el.dataset.id;if(!Object.hasOwn(roadmapPresets,key))return;draftRoadmapPreset=key;document.querySelectorAll('[data-action="pickRoadmapPreset"]').forEach(x=>{const on=x.dataset.id===key;x.classList.toggle('selected',on);x.setAttribute('aria-pressed',String(on));});renderPresetPreview();},
  deleteFeature:el=>mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.features=(p.features||[]).filter(f=>f.id!==el.dataset.id);p.updatedAt=now();},'ลบฟีเจอร์ออกแล้ว'),
  deleteSystem:el=>mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.systems=(p.systems||[]).filter(s=>s.id!==el.dataset.id);p.updatedAt=now();},'ลบระบบออกแล้ว'),
  deleteAcceptance:el=>mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.acceptance=(p.acceptance||[]).filter(a=>a.id!==el.dataset.id);p.updatedAt=now();},'ลบรายการตรวจรับแล้ว'),
  deleteRelease:el=>mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.releases=(p.releases||[]).filter(r=>r.id!==el.dataset.id);p.updatedAt=now();},'ลบประวัติเวอร์ชันแล้ว'),
  deleteBug:el=>mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.bugs=(p.bugs||[]).filter(b=>b.id!==el.dataset.id);p.updatedAt=now();},'ลบรายการบั๊กแล้ว'),
  deleteFeedback:el=>mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.feedbacks=(p.feedbacks||[]).filter(f=>f.id!==el.dataset.id);p.updatedAt=now();},'ลบฟีดแบ็กแล้ว'),
  feedbackToTask:el=>mutate(d=>{
    const p=d.projects.find(p=>p.id===projectId);if(!p)return false;
    const fb=(p.feedbacks||[]).find(f=>f.id===el.dataset.id);if(!fb)return false;
    p.tasks.push({id:uid(),title:('ฟีดแบ็ก: '+fb.message).slice(0,500),done:false,assignedTo:'ai'});
    if((fb.status||'new')==='new')fb.status='planned';
    p.updatedAt=now();log(d,'แปลงฟีดแบ็กเป็นงานย่อย: '+fb.message.slice(0,80),p.id);
  },'ส่งฟีดแบ็กเข้าเป็นงานย่อยแล้ว'),
  feedbackToBug:el=>mutate(d=>{
    const p=d.projects.find(p=>p.id===projectId);if(!p)return false;
    const fb=(p.feedbacks||[]).find(f=>f.id===el.dataset.id);if(!fb)return false;
    p.bugs=p.bugs||[];if(p.bugs.length>=200)throw new Error('เพิ่มบั๊กได้สูงสุด 200 รายการ');
    p.bugs.unshift({id:uid(),title:fb.message.slice(0,250),severity:'medium',status:'open',foundVersion:p.tracking?.version||(p.releases||[])[0]?.version||'',fixNote:fb.source?`รายงานจาก ${fb.source}`:'',updatedAt:now()});
    if((fb.status||'new')==='new')fb.status='planned';
    p.updatedAt=now();log(d,'สร้างบั๊กจากฟีดแบ็ก: '+fb.message.slice(0,80),p.id);
  },'ส่งฟีดแบ็กเข้า Bug Tracker แล้ว'),
  importAcceptanceFromRoadmap:()=>mutate(d=>{
    const p=d.projects.find(p=>p.id===projectId);if(!p)return false;
    const steps=p.workflow||[];if(!steps.length)return false;
    const existing=p.acceptance||[];const existingTitles=new Set(existing.map(a=>a.title.trim()));
    let added=0;
    for(const s of steps){
      const title=s.note?.trim()?`${s.title} — ${s.note.trim().slice(0,160)}`:`ผ่านขั้นตอน: ${s.title}`;
      const clean=title.slice(0,250);
      if(existingTitles.has(clean)||existing.length>=100)continue;
      existing.push({id:uid(),title:clean,passed:s.status==='done',evidence:String(s.evidence||'').slice(0,1000),note:''});
      existingTitles.add(clean);added++;
    }
    if(!added){toast('รายการตรวจรับมีขั้นตอนจากโร้ดแมพครบแล้ว');return false;}
    p.acceptance=existing;p.updatedAt=now();log(d,'ดึงรายการตรวจรับจากโร้ดแมพ '+added+' ข้อ',p.id);
  },'สร้างรายการตรวจรับจากโร้ดแมพแล้ว'),
  toggleFilters:()=>{filtersOpen=!filtersOpen;render();},
  dashboardFilter:el=>{filter=el.dataset.id;render();},
  quickProjectFilter:el=>{if(!['all','links','stale','no-next'].includes(el.dataset.quick))return;quickFilter=el.dataset.quick;refreshProjectResults();},
  sun:()=>route('on_path'), moon:()=>route('on_light'), crystal:()=>route('upcoming'), portfolio:()=>route('on_future'),
  crystalNewCard:()=>crystalCardModal(),
  crystalEditCard:el=>crystalCardModal(el.dataset.id),
  crystalDeleteCard:el=>{const c=(crystalState.cards||[]).find(x=>x.id===el.dataset.id);if(!c)return;confirmDialog('ลบการ์ดไอเดียนี้ไหม?',`“${c.title}” จะถูกลบออกจาก Crystal`,async()=>{const res=await native('crystalDeleteCard',{id:c.id});crystalState=res.crystal;crystalSelected.delete(c.id);closeModal();render();toast('ลบการ์ดไอเดียแล้ว');},'ลบการ์ด','danger');},
  crystalToggleSelect:el=>{const id=el.dataset.id;if(!id)return;if(crystalSelected.has(id))crystalSelected.delete(id);else crystalSelected.add(id);render();},
  crystalClearSelect:()=>{crystalSelected.clear();render();},
  crystalSynthesize:()=>{if(!crystalSelected.size)return toast('เลือกการ์ดอย่างน้อย 1 ใบก่อน',true);crystalSummaryModal(null,true);},
  crystalEditSummary:el=>crystalSummaryModal(el.dataset.id,false),
  crystalDeleteSummary:el=>{const s=(crystalState.summaries||[]).find(x=>x.id===el.dataset.id);if(!s)return;confirmDialog('ลบผลึกสรุปนี้ไหม?',`“${s.title}” จะถูกลบ (การ์ดต้นทางยังอยู่)`,async()=>{const res=await native('crystalDeleteSummary',{id:s.id});crystalState=res.crystal;closeModal();render();toast('ลบผลึกสรุปแล้ว');},'ลบผลึก','danger');},
  crystalToggleMemory:async el=>{const res=await native('crystalToggleMemory',{id:el.dataset.id,published:el.dataset.published==='true'});crystalState=res.crystal;render();toast(res.summary.publishedMemory?'ปักเป็นความจำโปรเจกต์แล้ว':'ถอนจากความจำโปรเจกต์แล้ว');},
  crystalCopySummary:async el=>{const s=(crystalState.summaries||[]).find(x=>x.id===el.dataset.id);if(!s)return;await native('clipboard',{text:`# ${s.title}\n\n${s.content}`.slice(0,50000)});toast('คัดลอกผลึกสรุปแล้ว');},
  crystalCardToSun:el=>{const c=(crystalState.cards||[]).find(x=>x.id===el.dataset.id);if(!c)return;pendingCrystalLink={kind:'card',id:c.id};upcomingDraft={title:c.title,description:c.content.slice(0,400),autonomy:'copilot_50',lead:'',trackingValue:'',note:c.content};upcomingNoteDirty=true;route('upcoming');toast('นำข้อมูลจากการ์ด Crystal มาใส่หน้าสร้างโปรเจกต์แล้ว');},
  crystalSummaryToSun:el=>{const s=(crystalState.summaries||[]).find(x=>x.id===el.dataset.id);if(!s)return;pendingCrystalLink={kind:'summary',id:s.id};upcomingDraft={title:s.title,description:s.content.slice(0,400),autonomy:'copilot_50',lead:'',trackingValue:'',note:s.content};upcomingNoteDirty=true;route('upcoming');toast('นำข้อมูลจากผลึกสรุป Crystal มาใส่หน้าสร้างโปรเจกต์แล้ว');},
  crystalToTask:el=>crystalTaskModal(el.dataset.kind,el.dataset.id),
  projectLessonToCrystal:()=>{const p=state.projects.find(x=>x.id===projectId);if(!p)return;crystalCardModal(null,p.id,{title:`บทเรียน: ${p.title}`,source:`โปรเจกต์ ${p.title}`,content:p.note||p.milestone||''});},
  crystalCopyProjectMemory:async()=>{const p=state.projects.find(x=>x.id===projectId);if(!p)return;const mems=(crystalState.summaries||[]).filter(s=>s.projectId===p.id);const cards=(crystalState.cards||[]).filter(c=>c.projectId===p.id);const text=[`# Crystal Memory — ${p.title}`,...mems.map(m=>`## ${m.title}${m.publishedMemory?' [ความจำหลัก]':''}\n${m.content}`),...(cards.length?['## การ์ดไอเดียที่เชื่อมไว้',...cards.map(c=>`- **${c.title}**: ${c.content}`)]:[])].join('\n\n').slice(0,50000);await native('clipboard',{text});toast('คัดลอกความจำโปรเจกต์ให้ AI แล้ว');},
  cantryRefresh:async()=>{await loadCantry();toast('อัปเดตสถานะ CANTRY แล้ว');},
  cantrySendProject:()=>cantrySendModal(null),
  cantrySendTask:el=>cantrySendModal(el.dataset.id),
  cantryInspectResult:async el=>{const result=await native('cantryResult',{jobId:el.dataset.id});cantryResultModal(result);},
  cantryFollowupModal:el=>cantryFollowupModal(el.dataset.id),
  cantrySaveResultToProgress:async()=>{if(!lastCantryResult||!projectId||!CantryPanel)return;const text=CantryPanel.formatResultForJournal(lastCantryResult);const taskId=cantryState.jobs?.find(j=>j.id===lastCantryResult.job?.id)?.taskId||null;const res=await native('progressAdd',{requestId:uid(),revision,projectId,text,taskId});state=res.loaded.data;revision=res.loaded.revision;closeModal();render();await loadJournal();toast('บันทึกผล CANTRY ลงประวัติแล้ว');},
  cantrySaveResultToCrystal:()=>{if(!lastCantryResult||!CantryPanel)return;const p=state.projects.find(x=>x.id===projectId);const prefill=CantryPanel.formatResultForCrystal(lastCantryResult,p);closeModal();crystalCardModal(null,projectId,prefill);},
  project:el=>route('on_future',el.dataset.id),
  projectOnLight:el=>route('on_light',el.dataset.id,'onlight'),
  new:()=>route('upcoming'),
  newWithStatus:()=>route('upcoming'),
  editProject:el=>projectModal(el.dataset.id),
  keepMyEdits:()=>{if(lastConflict){for(const k of lastConflict.keys)editorApproved[k]=structuredClone(lastConflict.current[k]);$('.modal form').requestSubmit();}},
  dismissConflict:()=>$('.edit-conflict')?.remove(),
  close:closeModal, settings:settingsModal, newProduct:()=>productModal(), editProduct:el=>productModal(el.dataset.id),
  clearFilter:()=>{query='';filter='all';categoryFilter='all';scopeFilter='all';quickFilter='all';projectSort='updated';onPathHandoffFilter='all';render();},
  pickIcon:el=>{draftIcon=el.dataset.id;document.querySelectorAll('.icon-option').forEach(x=>x.classList.toggle('selected',x.dataset.id===draftIcon));},
  addField:()=>{if(draftFields.length>=40)return toast('เพิ่มได้ไม่เกิน 40 ฟิลด์',true);draftFields.push({id:uid(),label:'',type:'text',value:'',options:[]});renderFields();$('#custom-fields').lastElementChild.querySelector('input').focus();},
  removeField:el=>{draftFields.splice(Number(el.dataset.id),1);renderFields();},
  chooseFile:async el=>{const i=Number(el.dataset.id);const value=await native('chooseFile');if(value){draftFields[i].value=value;renderFields();}},
  clearFile:el=>{draftFields[Number(el.dataset.id)].value=null;renderFields();},
  openFile:el=>native('openFile',{id:el.dataset.id}),openUrl:el=>native('openUrl',{url:el.dataset.url}),openData:()=>native('openData'),
  template:el=>{const note=$('[name="note"]');const templates={product:'เป้าหมาย: สร้างสินค้าดิจิทัลที่ช่วยแก้ปัญหาให้ผู้ใช้\nกลุ่มผู้ใช้:\nสิ่งที่จะส่งมอบ:\nเกณฑ์สำเร็จ:\nขั้นตอน: ค้นหาความต้องการ → สร้างต้นแบบ → ทดลองใช้ → เปิดขาย',website:'เป้าหมาย: สร้างเว็บไซต์ที่ใช้งานง่าย\nกลุ่มผู้ใช้:\nหน้าที่ต้องมี:\nเกณฑ์สำเร็จ:\nขั้นตอน: วางโครง → ออกแบบ → พัฒนา → ตรวจการใช้งาน → เปิดใช้',creative:'ความตั้งใจ: สร้างผลงานที่มีความหมาย\nแนวคิดและแรงบันดาลใจ:\nรูปแบบผลงาน:\nสิ่งที่จะส่งมอบ:\nขั้นตอน: ค้นหาไอเดีย → ร่าง → สร้าง → ทบทวน → เผยแพร่'};note.value=(note.value.trim()?note.value+'\n\n':'')+templates[el.dataset.id];note.focus();},
  deleteTask:el=>mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.tasks=p.tasks.filter(t=>t.id!==el.dataset.id);p.updatedAt=now();},'เอางานย่อยออกแล้ว'),
  deleteProject:el=>{const id=el?.dataset?.id||projectId;const p=state.projects.find(x=>x.id===id);if(!p)return;confirmDialog('ลบโปรเจกต์นี้ไหม?',`“${p.title}” และรายการทั้งหมดในโปรเจกต์จะถูกลบ (รายงานเดิมที่เก็บไว้ยังอยู่) แนะนำสำรองข้อมูลก่อนลบ`,async()=>{const wasViewing=projectId===id;const ok=await mutate(d=>{d.projects=d.projects.filter(x=>x.id!==id);d.products.forEach(prod=>{if(prod.projectId===id)prod.projectId=null;});log(d,'ลบโปรเจกต์ '+p.title);},'ลบโปรเจกต์แล้ว');if(ok){closeModal();if(wasViewing)route(projectListOrigin||'on_future');else render();}},'ลบโปรเจกต์','danger');},
  deleteProduct:el=>{const id=el.dataset.id;confirmDialog('ลบผลงานนี้ไหม?','ผลงานและยอดขายที่บันทึกของรายการนี้จะถูกลบ',async()=>{const ok=await mutate(d=>{d.products=d.products.filter(p=>p.id!==id);},'ลบผลงานแล้ว');if(ok)closeModal();},'ลบผลงาน','danger');},
  confirm:async()=>{const action=confirmAction;confirmAction=null;if(action)await action();},
  report:async()=>{
    const id=projectId,reportId=uid();
    const ok=await mutate(d=>{
      const p=d.projects.find(p=>p.id===id);
      if(!p)throw new Error('ไม่พบโปรเจกต์นี้แล้ว');
      const report={...makeReport(p,reportId,now()),actor:'คุณ'};
      const last=[...d.reports].reverse().find(r=>r.projectId===id);
      if(last&&['title','note','hoursSaved','progress'].every(k=>last[k]===report[k])){toast('ข้อมูลนี้ตรงกับรายงานล่าสุดใน Moon แล้ว');return false;}
      d.reports.push(report);p.moonAt=report.createdAt;log(d,'ส่งรายงาน '+p.title+' ไป Moon',p.id);
    },'เก็บรายงานในประวัติโปรเจกต์แล้ว');if(ok)render();
  },
  copyBrief:async()=>{const p=state.projects.find(p=>p.id===projectId);await native('clipboard',{text:`# ${p.title}\n${p.description}\n\nผู้ช่วย: ${p.lead}\nแผนการทำงาน: ${autonomy[p.autonomy]}\nก้าวถัดไป: ${p.milestone}\n\n${p.note}\n\nงานย่อย:\n${p.tasks.map(t=>`- [${t.done?'x':' '}] ${t.title} (${t.assignedTo==='ai'?'AI':'ฉัน'})`).join('\n')}`});toast('คัดลอกบรีฟแล้ว');},
  export:async()=>{await saveQueue;const path=await native('export');if(path)toast('สำรองข้อมูลและไฟล์แนบเรียบร้อยแล้ว');},
  importPrompt:()=>confirmDialog('นำเข้าไฟล์สำรองไหม?','ข้อมูลจากไฟล์จะมาแทนข้อมูลปัจจุบัน ควรสำรองข้อมูลปัจจุบันก่อน โปรแกรมจะตรวจไฟล์ให้ครบก่อนเปลี่ยนข้อมูล',async()=>{await saveQueue;const result=await native('import',{revision});if(result){state=result.data;revision=result.revision;crystalState=await native('crystalLoad');closeModal();route('portfolio');toast('นำเข้าข้อมูลและไฟล์แนบแล้ว');}},'เลือกไฟล์สำรอง')
};
document.addEventListener('click',async event=>{
  const el=event.target.closest('[data-action]');
  if(el){event.preventDefault();if(saving)return;try{await actions[el.dataset.action]?.(el);}catch(error){toast(error.message,true);}return;}
  if(event.target.classList.contains('modal-backdrop')&&!saving)closeModal();
});
document.addEventListener('input',event=>{
  const el=event.target;
  if(el.classList.contains('go-input')){goDrafts.set(el.dataset.projectId,el.value);goPending=null;}
  if(el.name?.startsWith('track_'))trackingDraft[el.name.slice(6)]=el.value;
  if(el.id==='project-search'){query=el.value;refreshProjectResults();}
  if(el.id==='github-file-path'){githubState.filePath=el.value;}
  if(el.id==='github-commit-message'){githubState.commitMessage=el.value;}
  if(el.id==='github-new-branch'){githubState.newBranchName=el.value;}
  if(el.id==='crystal-search'){crystalQuery=el.value;render();const inp=$('#crystal-search');if(inp){inp.focus();inp.setSelectionRange(inp.value.length,inp.value.length);}}
  if(el.id==='upcoming-brief-note'){upcomingNoteDirty=true;upcomingDraft.note=el.value;}
  if(el.closest('#upcoming-creator-form')&&['title','description','lead','trackingValue'].includes(el.name)){upcomingDraft[el.name]=el.value;}
  if(el.dataset.custom&&el.dataset.custom!=='type'&&el.dataset.custom!=='options'){
    const f=draftFields[Number(el.closest('[data-index]').dataset.index)];
    f[el.dataset.custom]=f.type==='number'&&el.dataset.custom==='value'&&el.value!==''?Number(el.value):el.value;
  }
});
document.addEventListener('change',async event=>{
  const el=event.target;
  if(el.id==='go-project'){captureGoDrafts();goProjectId=el.value;goJobs=[];render();await loadGo();}
  if(el.id==='upcoming-use-template'){upcomingUseTemplate=el.checked;render();}
  if(el.closest('#upcoming-creator-form')&&el.name==='autonomy'){upcomingDraft.autonomy=el.value;}
  if(el.id==='project-type-select'){const tpl=PROJECT_TYPES[el.value]||PROJECT_TYPES.ops_general;renderTrackingFields(tpl.category);}
  if(el.id==='project-category')renderTrackingFields(el.value);
  if(el.id==='resource-kind')renderResourceKind(el.value);
  if(el.id==='category-filter'){categoryFilter=el.value;refreshProjectResults();}
  if(el.id==='project-filter'){filter=el.value;refreshProjectResults();}
  if(el.id==='scope-filter'){scopeFilter=el.value;filter='all';render();}
  if(el.id==='project-sort'){projectSort=el.value;refreshProjectResults();}
  if(el.id==='crystal-color-filter'){crystalColor=el.value;render();}
  if(el.id==='crystal-project-filter'){crystalProjectFilter=el.value;render();}
  if(el.id==='github-repo-select'){githubState.selectedRepo=el.value;githubState.selectedBranch='';githubState.baseBranch='';await fetchGithubBranches(el.value);}
  if(el.id==='github-branch-select'){githubState.selectedBranch=el.value;}
  if(el.id==='github-base-branch'){githubState.baseBranch=el.value;}
  if(el.id==='cantry-include-memory'){
   const f=$('#cantry-send-form');const p=state.projects.find(x=>x.id===f?.dataset.projectId);
   const task=f?.dataset.taskId?(p?.tasks||[]).find(t=>t.id===f.dataset.taskId):null;
   if(p&&CantryPanel&&$('#cantry-send-task'))$('#cantry-send-task').value=CantryPanel.buildProjectPrompt({project:p,task,crystal:crystalState,includeMemory:el.checked});
  }
  if(el.dataset.custom==='type'){const f=draftFields[Number(el.closest('[data-index]').dataset.index)];f.type=el.value;f.value=el.value==='file'?null:'';renderFields();}
  if(el.dataset.custom==='options'){const f=draftFields[Number(el.closest('[data-index]').dataset.index)];f.options=[...new Set(el.value.split(',').map(v=>v.trim()).filter(Boolean))];if(!f.options.includes(f.value))f.value='';renderFields();}
  if(el.dataset.projectQuickStatus){const pid=el.dataset.projectQuickStatus,nextStatus=el.value;await mutate(d=>{const p=d.projects.find(x=>x.id===pid);if(!p||p.status===nextStatus)return false;p.status=nextStatus;p.updatedAt=now();log(d,p.title+' · '+statuses[nextStatus],p.id);},'อัปเดตสถานะเป็น '+statuses[nextStatus]+' แล้ว');}
  if(el.dataset.inlineProjectId&&el.dataset.inlineTaskId){const pid=el.dataset.inlineProjectId,tid=el.dataset.inlineTaskId,done=el.checked;await mutate(d=>{const p=d.projects.find(x=>x.id===pid);const t=(p?.tasks||[]).find(x=>x.id===tid);if(!t)return false;t.done=done;p.updatedAt=now();log(d,(done?'ทำสำเร็จ: ':'กลับมาทำต่อ: ')+t.title,p.id);},done?'ติ๊กงานย่อยเสร็จแล้ว':'กลับมาทำงานนี้ต่อ');}
  if(el.id==='status-select'){const status=el.value;await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.status=status;p.updatedAt=now();log(d,p.title+' · '+statuses[status],p.id);},'ปรับสถานะและพื้นที่แล้ว');page=projectArea(state.projects.find(p=>p.id===projectId));render();}
  if(el.dataset.stepStatus){const stepId=el.dataset.stepStatus,nextStatus=el.value;await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);const step=(p?.workflow||[]).find(s=>s.id===stepId);if(!step||step.status===nextStatus)return false;step.status=nextStatus;p.updatedAt=now();log(d,'ขั้นโร้ดแมพ '+step.title+' · '+stepStatuses[nextStatus],p.id);},'อัปเดตสถานะขั้นตอนโร้ดแมพแล้ว');}
  if(el.dataset.featureDone){const id=el.dataset.featureDone,done=el.checked;await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);const f=(p.features||[]).find(x=>x.id===id);if(!f)return false;f.done=done;p.updatedAt=now();},done?'ฟีเจอร์นี้พร้อมแล้ว':'ย้ายกลับไปกำลังวางแผน/พัฒนา');}
  if(el.dataset.acceptancePass){const id=el.dataset.acceptancePass,passed=el.checked;await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);const a=(p.acceptance||[]).find(x=>x.id===id);if(!a)return false;a.passed=passed;p.updatedAt=now();log(d,(passed?'ตรวจรับผ่าน: ':'ยกเลิกผ่านตรวจรับ: ')+a.title,p.id);},passed?'ตรวจรับผ่านแล้ว':'เปลี่ยนเป็นรอตรวจ');}
  if(el.dataset.bugStatus){const id=el.dataset.bugStatus,nextStatus=el.value;await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);const b=(p.bugs||[]).find(x=>x.id===id);if(!b||b.status===nextStatus)return false;b.status=nextStatus;b.updatedAt=now();p.updatedAt=now();log(d,'สถานะบั๊ก '+b.title+' · '+bugStatuses[nextStatus],p.id);},'อัปเดตสถานะบั๊กแล้ว');}
  if(el.dataset.feedbackStatus){const id=el.dataset.feedbackStatus,nextStatus=el.value;await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);const f=(p.feedbacks||[]).find(x=>x.id===id);if(!f||f.status===nextStatus)return false;f.status=nextStatus;p.updatedAt=now();log(d,'สถานะฟีดแบ็ก · '+feedbackStatuses[nextStatus],p.id);},'อัปเดตสถานะฟีดแบ็กแล้ว');}
  if(el.dataset.task){const id=el.dataset.task,done=el.checked;await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);const t=p.tasks.find(t=>t.id===id);t.done=done;p.updatedAt=now();log(d,(done?'ทำสำเร็จ: ':'กลับมาทำต่อ: ')+t.title,p.id);},done?'อีกหนึ่งก้าวที่ทำสำเร็จ':'กลับมาทำงานนี้ต่อ');}
});
document.addEventListener('submit',async event=>{
  event.preventDefault();if(saving)return;
  const form=event.target,values=Object.fromEntries(new FormData(form));
  if(!form.reportValidity())return;
  try{
    if(form.id==='purpose-form'){
      const edited={futurePurpose:values.futurePurpose.trim()};const base={futurePurpose:purposeBase};
      const ok=await mutate(d=>{d.settings={...d.settings,...mergeEditor(base,edited,{futurePurpose:d.settings.futurePurpose||''})};},'บันทึกเป้าหมายอนาคตแล้ว');if(ok)closeModal();
    }else if(form.id==='feature-form'){
      const title=values.title.trim();if(!title)return;
      const ok=await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.features=p.features||[];if(p.features.length>=100)throw new Error('เพิ่มฟีเจอร์ได้สูงสุด 100 รายการ');p.features.push({id:uid(),title,priority:values.priority||'must',done:false,note:(values.note||'').trim()});p.updatedAt=now();log(d,'เพิ่มฟีเจอร์: '+title,p.id);},'เพิ่มฟีเจอร์ในแผนแล้ว');
      if(ok){form.reset();$('#feature-form input[name="title"]')?.focus();}
    }else if(form.id==='system-form'){
      const name=values.name.trim();if(!name)return;
      const ok=await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.systems=p.systems||[];if(p.systems.length>=60)throw new Error('เพิ่มระบบได้สูงสุด 60 รายการ');p.systems.push({id:uid(),name,role:(values.role||'').trim(),note:(values.note||'').trim()});p.updatedAt=now();log(d,'เลือกระบบ: '+name,p.id);},'เพิ่มระบบที่เลือกใช้แล้ว');
      if(ok){form.reset();$('#system-form input[name="name"]')?.focus();}
    }else if(form.id==='acceptance-form'){
      const title=values.title.trim();if(!title)return;
      const ok=await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.acceptance=p.acceptance||[];if(p.acceptance.length>=100)throw new Error('เพิ่มรายการตรวจรับได้สูงสุด 100 ข้อ');p.acceptance.push({id:uid(),title,passed:false,evidence:(values.evidence||'').trim(),note:''});p.updatedAt=now();log(d,'เพิ่มเกณฑ์ตรวจรับ: '+title,p.id);},'เพิ่มรายการตรวจรับแล้ว');
      if(ok){form.reset();$('#acceptance-form input[name="title"]')?.focus();}
    }else if(form.id==='release-form'){
      const version=values.version.trim();if(!version)return;
      const ok=await mutate(d=>{
        const p=d.projects.find(p=>p.id===projectId);p.releases=p.releases||[];
        if(p.releases.length>=100)throw new Error('บันทึกประวัติเวอร์ชันได้สูงสุด 100 รายการ');
        p.releases.unshift({id:uid(),version,releasedAt:(values.releasedAt||'').trim(),addedFeatures:(values.addedFeatures||'').trim(),note:(values.note||'').trim()});
        p.tracking={...(p.tracking||{}),version};
        p.updatedAt=now();log(d,'บันทึกเวอร์ชัน '+version,p.id);
      },'บันทึกเวอร์ชันและฟีเจอร์ที่เพิ่มแล้ว');
      if(ok){form.reset();$('#release-form input[name="version"]')?.focus();}
    }else if(form.id==='bug-form'){
      const title=values.title.trim();if(!title)return;
      const ok=await mutate(d=>{
        const p=d.projects.find(p=>p.id===projectId);p.bugs=p.bugs||[];
        if(p.bugs.length>=200)throw new Error('เพิ่มรายการบั๊กได้สูงสุด 200 รายการ');
        p.bugs.unshift({id:uid(),title,severity:values.severity||'medium',status:'open',foundVersion:(values.foundVersion||'').trim(),fixNote:(values.fixNote||'').trim(),updatedAt:now()});
        p.updatedAt=now();log(d,'เพิ่มบั๊ก: '+title,p.id);
      },'เพิ่มรายการบั๊กใน On Light แล้ว');
      if(ok){form.reset();$('#bug-form input[name="title"]')?.focus();}
    }else if(form.id==='feedback-form'){
      const message=values.message.trim();if(!message)return;
      const ok=await mutate(d=>{
        const p=d.projects.find(p=>p.id===projectId);p.feedbacks=p.feedbacks||[];
        if(p.feedbacks.length>=200)throw new Error('เพิ่มฟีดแบ็กได้สูงสุด 200 รายการ');
        p.feedbacks.unshift({id:uid(),message,source:(values.source||'').trim(),status:'new',note:(values.note||'').trim(),createdAt:now()});
        p.updatedAt=now();log(d,'เก็บฟีดแบ็กจากหน้าเว็บ',p.id);
      },'บันทึกฟีดแบ็กจากหน้าเว็บแล้ว');
      if(ok){form.reset();$('#feedback-form input[name="message"]')?.focus();}
    }else if(form.id==='workflow-form'){
      const base=workflowBase?structuredClone(workflowBase):null,entry={id:form.dataset.id,title:values.title.trim(),status:values.status,note:values.note.trim(),owner:values.owner||'both',evidence:(values.evidence||'').trim(),keyValues:(values.keyValues||'').trim(),...(values.targetDate?{targetDate:values.targetDate}:{})},id=projectId;
      if(base&&!values.targetDate)delete entry.targetDate;
      const ok=await mutate(d=>{const p=d.projects.find(p=>p.id===id),steps=p.workflow||[];const i=steps.findIndex(s=>s.id===entry.id);if(base){if(i<0)throw new Error('ขั้นตอนนี้ถูกลบแล้ว ร่างของคุณยังอยู่');const merged=mergeEditor(base,entry,steps[i]);if(!values.targetDate)delete merged.targetDate;steps.splice(i,1,merged);}else{if(steps.length>=100)throw new Error('เส้นทางมีได้100ขั้นตอน');steps.push(entry);}if(entry.status==='active')p.handoffOwner=entry.owner;p.workflow=steps;p.updatedAt=now();},'บันทึกขั้นตอนโร้ดแมพและหลักฐานแล้ว');if(ok)closeModal();
    }else if(form.id==='resource-form'){
      const kind=values.kind,value=kind==='file'?resourceFile:values.resourceValue.trim();if(!value)throw new Error('เลือกไฟล์หรือระบุตำแหน่งก่อนบันทึก');
      const entry={...(resourceBase||{}),id:form.dataset.itemId,label:values.label.trim(),type:kind==='file'?'file':kind==='url'?'url':'text',value,options:[],assetIndex:true,assetVersion:values.assetVersion.trim(),assetStage:values.assetStage};
      const id=projectId;const ok=await mutate(d=>{const p=d.projects.find(p=>p.id===id);const index=p.fields.findIndex(f=>f.id===entry.id);if(resourceBase){if(index<0)throw new Error('รายการนี้ถูกลบแล้ว ร่างของคุณยังอยู่');p.fields.splice(index,1,mergeEditor(resourceBase,entry,p.fields[index]));p.updatedAt=now();return;}if(index>=0)return false;if(p.fields.length>=40)throw new Error('ข้อมูลเพิ่มเติมรวมดัชนีมีได้40รายการต่อโปรเจกต์');p.fields.push(entry);p.updatedAt=now();},resourceBase?'แก้ไขรายการในดัชนีแล้ว':'เพิ่มไฟล์ในดัชนีแล้ว');if(ok)closeModal();
    }else if(form.id==='progress-form'){await submitProgress(form,values);
    }else if(form.id==='move-form'){await moveTo(values.status);
    }else if(form.id==='go-form'){
      if(goSending)return;
      const prompt=values.prompt.trim();if(!prompt||!goProjectId)return;
      if(!goPending||goPending.prompt!==prompt||goPending.projectId!==goProjectId)goPending={id:uid(),projectId:goProjectId,prompt};
      const submitted={...goPending},submittedDraft=values.prompt;
      goSending=true;form.querySelector('button[type="submit"]').disabled=true;
      try{
        await native('goSend',submitted);
        if(goDrafts.get(submitted.projectId)===submittedDraft)goDrafts.set(submitted.projectId,'');
        if(goPending?.id===submitted.id)goPending=null;
        const area=$('#go-prompt');
        if(area&&area.dataset.projectId===submitted.projectId&&area.value===submittedDraft)area.value='';
        await loadGo();toast('เก็บคำสั่งแล้ว กำลังส่งถึง Codex');
      }finally{goSending=false;await loadGo();}
    }else if(form.id==='project-form'){
      const old=state.projects.find(p=>p.id===form.dataset.id),id=old?.id||uid();
      const linkToCrystal=pendingCrystalLink;
      const pickedType=PROJECT_TYPES[values.projectType]||resolveProjectType(old);
      const starterSteps=!old?(pickedType.workflow||[]).map(s=>({id:uid(),title:s.title,status:s.status,owner:s.owner,note:s.note})):(old.workflow||[]);
      const milestoneValue=values.milestone.trim()||(!old&&starterSteps.length?starterSteps[0].title:'');
      const p={id,projectType:pickedType.id,category:pickedType.category,tracking:structuredClone(trackingDraft),title:values.title.trim(),description:values.description.trim(),icon:draftIcon,status:values.status,lead:values.lead.trim(),autonomy:values.autonomy,hoursSaved:Number(values.hoursSaved),milestone:milestoneValue,blocker:(values.blocker||'').trim().slice(0,300),note:values.note.trim(),workflow:starterSteps,tasks:old?.tasks||[],fields:structuredClone(draftFields),createdAt:old?.createdAt||now(),updatedAt:now(),moonAt:old?.moonAt||null};
      const base=structuredClone(editorBase);
      const editable=['projectType','category','tracking','title','description','icon','status','lead','autonomy','hoursSaved','milestone','blocker','note','fields'];
      const edited=Object.fromEntries(editable.map(k=>[k,p[k]]));
      const ok=await mutate(d=>{const i=d.projects.findIndex(p=>p.id===id);
        if(base&&i<0)throw new Error('โปรเจกต์นี้ถูกลบแล้ว ร่างของคุณยังอยู่');
        if(i<0)d.projects.unshift(p);
        else{const merged=mergeEditor(base,edited,d.projects[i]);merged.updatedAt=now();d.projects.splice(i,1,merged);}
        log(d,(old?'อัปเดต ':'เริ่มโปรเจกต์ ')+p.title,id);
      },old?'บันทึกการเปลี่ยนแปลงแล้ว':'โปรเจกต์ใหม่พร้อมเทมเพลตเริ่มต้นแล้ว');
      if(ok){
        if(linkToCrystal&&!old){try{const linked=await native('crystalLinkProject',{kind:linkToCrystal.kind,id:linkToCrystal.id,projectId:id});crystalState=linked.crystal;}catch{}}
        closeModal();route(projectZone(state.projects.find(p=>p.id===id)),id);
      }
    }else if(form.id==='upcoming-creator-form'){
      const title=(values.title||'').trim();if(!title)return;
      const tpl=PROJECT_TYPES[upcomingDraftType]||PROJECT_TYPES.web_app;
      const targetStatus=event.submitter?.dataset?.status||'planning';
      const status=['planning','active','tracking'].includes(targetStatus)?targetStatus:'planning';
      const applyTpl=upcomingUseTemplate;
      const id=uid();
      const tracking={};
      const trackVal=(values.trackingValue||'').trim();
      if(trackVal&&tpl.trackingField)tracking[tpl.trackingField]=trackVal;
      if(status==='tracking'&&tpl.category==='software'&&!tracking.version)tracking.version='v1.0';
      const features=applyTpl?tpl.features.map(f=>({id:uid(),title:f.title,priority:f.priority,done:false,note:f.note})):[];
      const systems=applyTpl?tpl.systems.map(s=>({id:uid(),name:s.name,role:s.role,note:s.note})):[];
      const workflow=applyTpl?tpl.workflow.map(w=>({id:uid(),title:w.title,status:w.status,owner:w.owner,note:w.note})):[];
      const acceptance=applyTpl?tpl.acceptance.map(a=>({id:uid(),title:a.title,passed:false,evidence:a.evidence||'',note:a.note||''})):[];
      const releases=status==='tracking'&&tracking.version?[{id:uid(),version:tracking.version,releasedAt:new Date().toISOString().slice(0,10),addedFeatures:'เริ่มติดตามผลใน On Light',note:''}]:[];
      const noteText=(values.note||'').trim()||(applyTpl?tpl.briefTemplate:'');
      const linkToCrystal=pendingCrystalLink;
      const p={id,projectType:tpl.id,category:tpl.category,tracking,title,description:(values.description||'').trim(),icon:tpl.icon,status,lead:(values.lead||'').trim(),autonomy:values.autonomy||'copilot_50',hoursSaved:0,milestone:workflow[0]?.title||'',note:noteText,workflow,features,systems,acceptance,tasks:[],fields:[],releases,bugs:[],feedbacks:[],createdAt:now(),updatedAt:now(),moonAt:null};
      const destLabel=status==='active'?'ส่งเข้า On Path แล้ว':status==='tracking'?'ส่งเข้า On Light แล้ว':'เก็บไว้ใน Upcoming แล้ว';
      const ok=await mutate(d=>{d.projects.unshift(p);log(d,`สร้างโปรเจกต์ (${tpl.short}): ${title} · ${destLabel}`,id);},`สร้าง “${title}” และ${destLabel}`);
      if(ok){
        if(linkToCrystal){try{const linked=await native('crystalLinkProject',{kind:linkToCrystal.kind,id:linkToCrystal.id,projectId:id});crystalState=linked.crystal;}catch{} pendingCrystalLink=null;}
        upcomingDraft={title:'',description:'',autonomy:'copilot_50',lead:'',trackingValue:'',note:''};
        upcomingNoteDirty=false;
        if(status==='active')route('on_path');
        else if(status==='tracking')route('on_light');
        else render();
      }
    }else if(form.id==='crystal-card-form'){
      const tags=values.tags.split(',').map(v=>v.trim()).filter(Boolean);
      const res=await native('crystalSaveCard',{id:form.dataset.id||null,title:values.title,content:values.content,color:values.color,tags,source:values.source,projectId:values.projectId||null});
      crystalState=res.crystal;closeModal();render();toast(form.dataset.id?'บันทึกการ์ดไอเดียแล้ว':'สร้างการ์ดไอเดียแล้ว');
    }else if(form.id==='crystal-summary-form'){
      const cardIds=JSON.parse(form.dataset.cardIds||'[]');
      const publishedMemory=Boolean(form.elements.publishedMemory?.checked);
      const res=await native('crystalSaveSummary',{id:form.dataset.id||null,title:values.title,content:values.content,cardIds,projectId:values.projectId||null,publishedMemory});
      crystalState=res.crystal;if(!form.dataset.id)crystalSelected.clear();closeModal();render();toast('บันทึกผลึกสรุปแล้ว');
    }else if(form.id==='crystal-task-form'){
      const kind=form.dataset.kind,itemId=form.dataset.id,targetProjectId=values.projectId,title=values.title.trim();
      const item=kind==='summary'?(crystalState.summaries||[]).find(x=>x.id===itemId):(crystalState.cards||[]).find(x=>x.id===itemId);
      const appendNote=Boolean(form.elements.appendNote?.checked);
      const ok=await mutate(d=>{
        const p=d.projects.find(x=>x.id===targetProjectId);if(!p)throw new Error('ไม่พบโปรเจกต์ที่เลือก');
        p.tasks.push({id:uid(),title,done:false,assignedTo:values.assignedTo});
        if(appendNote&&item?.content){const extra=`[${item.title}]\n${item.content}`;p.note=(p.note?p.note+'\n\n':'')+extra.slice(0,Math.max(0,10000-(p.note?p.note.length+2:0)));}
        p.updatedAt=now();log(d,'รับงานจาก Crystal: '+title,p.id);
      },'เพิ่มงานย่อยจาก Crystal แล้ว');
      if(ok){
        try{const linked=await native('crystalLinkProject',{kind,id:itemId,projectId:targetProjectId});crystalState=linked.crystal;}catch{}
        closeModal();route(projectArea(state.projects.find(x=>x.id===targetProjectId)),targetProjectId);
      }
    }else if(form.id==='cantry-send-form'){
      const res=await native('cantrySend',{projectId:form.dataset.projectId,taskId:form.dataset.taskId||null,repo:values.repo,owner:values.owner,lane:values.lane,task:values.task});
      cantryState=res.status;closeModal();
      const p=state.projects.find(x=>x.id===projectId);
      if(p&&CantryPanel&&$('#cantry-project-slot'))$('#cantry-project-slot').innerHTML=CantryPanel.renderProjectPanel({project:p,cantry:cantryState,esc,icon,button,date});
      toast('ส่งงานเข้าคิว CANTRY แล้ว');
    }else if(form.id==='cantry-followup-form'){
      const res=await native('cantryFollowup',{jobId:form.dataset.jobId,projectId,task:values.task});
      cantryState=res.status;closeModal();
      const p=state.projects.find(x=>x.id===projectId);
      if(p&&CantryPanel&&$('#cantry-project-slot'))$('#cantry-project-slot').innerHTML=CantryPanel.renderProjectPanel({project:p,cantry:cantryState,esc,icon,button,date});
      toast('ส่งคำสั่งต่อให้ CANTRY แล้ว');
    }else if(form.id==='task-form'){
      const title=values.title.trim();if(!title)return;
      const ok=await mutate(d=>{const p=d.projects.find(p=>p.id===projectId);p.tasks.push({id:uid(),title,done:false,assignedTo:values.assignedTo});p.updatedAt=now();log(d,'เพิ่มก้าวถัดไป: '+title,p.id);});
      if(ok){taskDrafts.delete(projectId);$('#task-form')?.reset();}
      $('#task-form input')?.focus();
    }else if(form.id==='product-form'){
      const id=form.dataset.id||uid(),p={id,name:values.name.trim(),url:values.url.trim(),projectId:values.projectId||null,revenue:Number(values.revenue),status:values.status};
      const base=editorBase?structuredClone(editorBase):null;
      const ok=await mutate(d=>{const i=d.products.findIndex(p=>p.id===id);
        if(base&&i<0)throw new Error('ผลงานนี้ถูกลบแล้ว ร่างของคุณยังอยู่');
        i<0?d.products.push(p):d.products.splice(i,1,mergeEditor(base,p,d.products[i]));
        log(d,'อัปเดตผลงาน '+p.name,p.projectId);
      },'บันทึกผลงานแล้ว');if(ok)closeModal();
    }else if(form.id==='github-push-form'){
      if(githubState.pushing)return;
      const createNewBranch=githubState.branchMode==='new';
      const repo=(values.repo||githubState.selectedRepo||'').trim();
      const branch=createNewBranch?(values.newBranchName||'').trim():(values.branch||githubState.selectedBranch||'').trim();
      const baseBranch=createNewBranch?(values.baseBranch||githubState.baseBranch||''):'';
      const filePath=(values.filePath||'').trim();
      const commitMessage=(values.commitMessage||'').trim();
      githubState.filePath=filePath;githubState.commitMessage=commitMessage;
      if(createNewBranch)githubState.newBranchName=branch;
      githubState.pushing=true;githubState.error='';githubState.lastPush=null;
      refreshExportGithubModalBody();
      try{
        const res=await fetch('/api/github/push',{
          method:'POST',
          credentials:'include',
          headers:{'Content-Type':'application/json'},
          body:JSON.stringify({repo,branch,createNewBranch,baseBranch,filePath,commitMessage,content:exportModalMarkdown}),
        });
        const data=await res.json().catch(()=>({}));
        if(res.status===401){
          githubState.connected=false;githubState.user=null;githubState.repos=[];githubState.branches=[];
          githubState.error=data.error||'เซสชัน GitHub หมดอายุ กรุณาเชื่อมต่อใหม่';
          return;
        }
        if(!res.ok)throw new Error(data.error||'ส่ง Commit ขึ้น GitHub ไม่สำเร็จ');
        githubState.lastPush=data;
        if(createNewBranch){
          githubState.branchMode='existing';
          githubState.selectedBranch=data.branch;
          await fetchGithubBranches(repo);
        }
        toast('Commit ไฟล์โร้ดแมพขึ้น GitHub แล้ว');
      }catch(pushErr){
        githubState.error=pushErr?.message||'ส่ง Commit ขึ้น GitHub ไม่สำเร็จ';
      }finally{
        githubState.pushing=false;
        refreshExportGithubModalBody();
      }
    }else if(form.classList.contains('onpath-blocker-form')){
      const id=form.dataset.projectId;
      const text=(values.blocker||'').trim().slice(0,300);
      editingBlockerId=null;
      await mutate(d=>{
        const p=d.projects.find(x=>x.id===id);if(!p)return false;
        p.blocker=text;p.updatedAt=now();
        log(d,text?'บันทึกจุดติดขัด: '+text.slice(0,80):'ปลดล็อกจุดติดขัด: '+p.title,p.id);
      },text?'บันทึกจุดติดขัด / สิ่งที่รอแล้ว':'ปลดล็อกจุดติดขัดแล้ว');
    }else if(form.id==='settings-form'){
      const base=structuredClone(settingsBase),edited={name:values.name.trim(),goalHours:Number(values.goalHours),hourlyRate:Number(values.hourlyRate)};
      const ok=await mutate(d=>{d.settings=mergeEditor(base,edited,d.settings);},'บันทึกพื้นที่ของคุณแล้ว');if(ok)closeModal();
    }
  }catch(error){toast(error.message,true);}
});
window.addEventListener('message',async event=>{
  if(!isTrustedOAuthOrigin(event.origin))return;
  if(!githubPopupRef||event.source!==githubPopupRef)return;
  if(event.data?.type==='OAUTH_AUTH_SUCCESS'){
    stopGithubPolling();
    githubPopupRef=null;
    githubState.connecting=false;
    githubState.error='';
    toast('เชื่อมต่อบัญชี GitHub เรียบร้อยแล้ว');
    await fetchGithubStatus();
  }else if(event.data?.type==='OAUTH_AUTH_ERROR'){
    stopGithubPolling();
    githubPopupRef=null;
    githubState.connecting=false;
    githubState.error=event.data.error||'เชื่อมต่อ GitHub ไม่สำเร็จ';
    refreshExportGithubModalBody();
  }
});
document.addEventListener('compositionstart',()=>{composing=true;});
document.addEventListener('compositionend',()=>{composing=false;});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!saving){if($('.modal'))closeModal();else if(editingBlockerId){editingBlockerId=null;render();}}
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='n'&&!$('.modal')){event.preventDefault();projectModal();}
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!$('.modal')){event.preventDefault();if(projectId||page!=='portfolio'||dashboardTab==='crystal')route('portfolio');$('#project-search')?.focus();}
  if(event.key==='Tab'&&$('.modal')){
    const focusable=[...$('.modal').querySelectorAll('button,input,textarea,select,a[href]')].filter(el=>!el.disabled&&el.getClientRects().length);
    const first=focusable[0],last=focusable.at(-1);
    if(event.shiftKey&&document.activeElement===first){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }
});
try{const loaded=await native('load');bridge=loaded.bridge||{};state=loaded.data;revision=loaded.revision;crystalState=await native('crystalLoad');render();setInterval(refreshFromAgents,1200);}
catch(error){$('#app').innerHTML=`<div class="fatal"><img src="icon.svg" alt=""><h1>เปิดพื้นที่ของคุณไม่ได้</h1><p>${esc(error.message)}</p><p>ปิดแล้วเปิดโปรแกรมใหม่ ข้อมูลเดิมยังอยู่ในเครื่อง</p></div>`;}
})();
