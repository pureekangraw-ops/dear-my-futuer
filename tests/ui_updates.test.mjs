import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import '../ui/model.js';

// Exercise the real production handlers at their native-bridge boundary.
const source=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8');
const mutateSource=source.slice(source.indexOf('function mutate('),source.indexOf('async function refreshFromAgents'));
const actionsSource=source.slice(source.indexOf('const actions = {'),source.indexOf("document.addEventListener('click'"));
function harness(native) {
  const project={id:'p',title:'งานจริง',note:'before GO',hoursSaved:0,tasks:[{id:'t',done:false}]};
  const ctx=vm.createContext({state:{projects:[project],reports:[],events:[]},revision:1,projectId:'p',
    saveQueue:Promise.resolve(),saving:false,writeUncertain:false,structuredClone,
    document:{body:{classList:{add(){},remove(){}},append(){}},createElement(){return {setAttribute(){},textContent:''};}},
    native,render(){},toast(){},route(){},closeModal(){},settingsModal(){},
    uid:()=> 'stable-report-id',now:()=> '2026-11-24T00:00:00Z',log(){},makeReport:FutureModel.makeReport});
  vm.runInContext(mutateSource+actionsSource+';globalThis.reportAction=actions.report;',ctx);
  return ctx;
}

test('a known conflict retry reports the fresh GO result instead of an old Moon snapshot',async()=>{
  let attempts=0,saved;
  const updated={projects:[{id:'p',title:'งานจริง',note:'GO result',hoursSaved:0,tasks:[{id:'t',done:true}]}],reports:[],events:[]};
  const ctx=harness(async(method,args)=>{
    if(method==='load')return {data:structuredClone(updated),revision:2};
    attempts++;
    if(attempts===1){const error=new Error('revision conflict');error.code='CONFLICT';throw error;}
    saved=structuredClone(args.data);return {data:saved,revision:3};
  });
  await ctx.reportAction();
  assert.equal(attempts,2);
  assert.equal(saved.projects[0].tasks[0].done,true);
  assert.equal(saved.reports[0].progress,100);
  assert.equal(saved.reports[0].note,'GO result');
  assert.equal(saved.reports[0].id,'stable-report-id');
});

test('an uncertain save blocks a second manual submission rather than duplicating effects',async()=>{
  let attempts=0;
  const ctx=harness(async()=>{attempts++;const e=new Error('reply was lost');e.code='UNKNOWN';throw e;});
  await ctx.mutate(d=>{d.events.push({id:'first'});});
  await ctx.mutate(d=>{d.events.push({id:'duplicate'});});
  assert.equal(attempts,1);
  assert.equal(ctx.writeUncertain,true);
});
