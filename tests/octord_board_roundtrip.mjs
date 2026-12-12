// Opt-in paired source check; synthetic SQLite → real Python API → real Octord response validation.
import '../ui/model.js';
import test from 'node:test';import assert from 'node:assert/strict';import {spawnSync} from 'node:child_process';import {pathToFileURL} from 'node:url';import {resolve} from 'node:path';
if(!process.env.OCTORD_SOURCE)throw Error('Set OCTORD_SOURCE to the paired Octord checkout.');
const {callFuture}=await import(pathToFileURL(resolve(process.env.OCTORD_SOURCE,'src/octord/router/future-app.mjs')));
const requests=[{tool:'future_start_here',arguments:{}},...[
 {},{limit:2,sort:'updated'},{board_column:'testing'},{board_column:'active',area:'moon'},{quick_filter:'links'},{quick_filter:'stale',status:'tracking',status_match:'exact'},{quick_filter:'no-next'},{sort:'name',offset:6,limit:2}
].map(arguments_=>({tool:'future_list_projects',arguments:arguments_})),{tool:'future_get_project',arguments:{project_id:'p-active',task_offset:1,task_limit:1}},{tool:'future_get_project',arguments:{project_id:'p-tracking',task_offset:2,task_limit:1}}];
test('paired Octord accepts fresh-session entry and all real API board pages without mutating the fixture',async t=>{
 const run=spawnSync('/usr/bin/python3',[new URL('future_board_fixture.py',import.meta.url).pathname],{input:JSON.stringify(requests),encoding:'utf8',timeout:10000});assert.equal(run.status,0,run.stderr);
 const fixture=JSON.parse(run.stdout);assert.equal(fixture.unchanged,true);let index=0;
 t.mock.method(globalThis,'fetch',async()=>Response.json(fixture.responses[index]));
 const owner='owner@example.test',context={owner,accessJwt:'synthetic-owner-token-'.repeat(8)};
 for(const request of requests){const r=await callFuture({OWNER_EMAIL:owner},context,request.tool,request.arguments);assert.equal(r.ok,true,JSON.stringify({request,result:r}));
  if(request.tool==='future_list_projects'){
   const a=request.arguments,m=globalThis.FutureModel;
   const selected=m.selectProjects(fixture.projects,{scope:a.area||'all',status:a.status||'all',query:a.query||'',quick:a.quick_filter||'all',sort:a.sort||'updated'}).filter(p=>!a.board_column||Object.entries(m.projectBoard([p])).some(([key,values])=>key===a.board_column&&values.length));
   assert.deepEqual(r.data.board.columns,Object.fromEntries(Object.entries(m.projectBoard(selected)).map(([k,v])=>[k,v.length])));
   if(a.sort)assert.deepEqual(r.data.projects.map(p=>p.id),selected.slice(a.offset||0,(a.offset||0)+(a.limit||20)).map(p=>p.id));
  }
  if(index===3)assert.equal(r.data.total,0);
  if(index===4)assert.equal(r.data.projects[0].id,'p-developing');
  if(index===5)assert.equal(r.data.projects[0].id,'p-active');
  if(index===6)assert.deepEqual(r.data.projects.map(p=>p.id),['p-tracking']);
  if(index===7)assert.deepEqual(r.data.projects.map(p=>p.id),['p-paused']);
  if(index===9){
   const original=fixture.projects.find(p=>p.id==='p-active');
   assert.deepEqual(r.data.board.links.map(l=>new URL(l.url).href),globalThis.FutureModel.projectLinks(original).map(l=>l.url));
  }
  if(index===10){assert.equal(r.data.project.tasks.length,0);assert.equal(r.data.board.next_work.task_id,'next-tracking');}
  index++;
 }
 console.log('Verified '+index+' paired calls; synthetic data unchanged.');
});
