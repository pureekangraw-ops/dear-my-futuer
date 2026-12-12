import test from 'node:test';
import assert from 'node:assert/strict';
import '../ui/model.js';
const M=globalThis.FutureModel;
test('Sun and Moon split by work phase including legacy review without completing tasks',()=>{
 const cases={planning:'sun',active:'sun',paused:'sun',completed:'moon',tracking:'moon',developing:'moon',review:'moon'};
 for(const [status,expected] of Object.entries(cases)){
  const p={status,tasks:[{done:false}]};assert.equal(M.projectArea(p),expected);assert.equal(M.progress(p),0);
 }
});
test('dashboard counts all areas and pending tasks without depending on saved Moon snapshots',()=>{
 const projects=['active','developing','tracking','completed','paused'].map((status,i)=>({id:String(i),status,hoursSaved:0,tasks:[{done:i===3}]}));
 const result=M.dashboard({projects});
 assert.deepEqual(result,{total:5,sun:2,moon:3,pendingTasks:4,completed:1,tracking:1,developing:1});
});
