import test from 'node:test';import assert from 'node:assert/strict';import '../ui/model.js';
const M=globalThis.FutureModel,now=Date.parse('2026-11-28T12:00:00Z');
const projects=[{id:'a',title:'ซี',status:'active',category:'software',description:'',lead:'',milestone:'ทำต่อ',updatedAt:'2026-11-20T00:00:00Z',tasks:[],fields:[]},{id:'b',title:'เอ',status:'review',category:'general',description:'',lead:'',milestone:'',updatedAt:'2026-11-19T00:00:00Z',tasks:[],fields:[],tracking:{environment:'https://example.com/test'}},{id:'c',title:'บี',status:'tracking',category:'software',description:'',lead:'',milestone:'',updatedAt:'2026-11-27T00:00:00Z',tasks:[{title:'งานย่อย',done:false}],fields:[]},{id:'d',title:'ดี',status:'paused',category:'general',description:'',lead:'',milestone:'',updatedAt:'invalid',tasks:[],fields:[]}];
test('quick filters use actual links, pending work and last update without rewriting statuses',()=>{
 assert.equal(typeof M.selectProjects,'function');const before=structuredClone(projects);
 assert.deepEqual(M.selectProjects(projects,{quick:'links',now}).map(p=>p.id),['b']);assert.deepEqual(M.selectProjects(projects,{quick:'stale',now}).map(p=>p.id),['b']);assert.deepEqual(M.selectProjects(projects,{quick:'no-next',now}).map(p=>p.id),['b','d']);assert.deepEqual(projects,before);
});
test('scope, category, raw legacy review status and sorting compose across both views',()=>{
 assert.deepEqual(M.selectProjects(projects,{scope:'moon',category:'software',now}).map(p=>p.id),['c']);assert.deepEqual(M.selectProjects(projects,{status:'review',now}).map(p=>p.id),['b']);assert.deepEqual(M.selectProjects(projects,{sort:'name',now}).map(p=>p.id),['a','d','c','b']);assert.deepEqual(M.selectProjects(projects,{scope:'sun',query:'ทำต่อ',now}).map(p=>p.id),['a']);
});
test('waiting age is explicitly time since last update and never invented for missing or future dates',()=>{
 assert.equal(typeof M.projectUpdateAge,'function');assert.equal(M.projectUpdateAge(projects[1],now),9);assert.equal(M.projectUpdateAge(projects[3],now),null);assert.equal(M.projectUpdateAge({...projects[1],updatedAt:'2026-12-01T00:00:00Z'},now),null);
});
test('Stitch header renders live revision and keeps existing settings and purpose reachable',async()=>{
 const {readFileSync}=await import('node:fs');const {default:vm}=await import('node:vm');const s=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8'),fragment=s.slice(s.indexOf('function shell('),s.indexOf('function projectCard('));const ctx=vm.createContext({state:{settings:{name:'BIG'},projects:[]},revision:99,page:'portfolio',projectId:null,metrics:()=>({tasks:0,done:0}),icon:()=>'',button:(action,label)=>`<button data-action="${action}">${label}</button>`,esc:v=>String(v??'')});vm.runInContext(fragment+';globalThis.html=shell("content");',ctx);assert.ok(ctx.html.includes('rev 99'));assert.ok(ctx.html.includes('data-action="purposeEdit"'));assert.ok(ctx.html.includes('data-action="settings"'));assert.ok(ctx.html.includes('aria-current="page"'));assert.ok(!ctx.html.includes('class="sidebar"'));
});
