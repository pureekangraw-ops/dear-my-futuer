import {test} from 'node:test';
import assert from 'node:assert/strict';
import '../ui/model.js';
const {progress, metrics, makeReport} = globalThis.FutureModel;
const {mergeEdits} = globalThis.FutureModel;

test('progress reflects completed tasks including empty and partial projects', () => {
  assert.equal(progress({tasks:[]}), 0);
  assert.equal(progress({tasks:[{done:true},{done:false},{done:false}]}), 33);
  assert.equal(progress({tasks:[{done:true}]}), 100);
});
test('Moon metrics use current project values without counting report snapshots again', () => {
  const state = {projects:[{status:'active',hoursSaved:2.5,tasks:[{done:true},{done:false}]},
    {status:'completed',hoursSaved:1,tasks:[{done:true}]}], products:[{revenue:100},{revenue:50}],
    reports:[{hoursSaved:999}],settings:{goalHours:10,hourlyRate:200}};
  assert.deepEqual(metrics(state), {hours:3.5,value:700,revenue:150,freedom:35,active:1,review:0,done:2,tasks:3,progress:67});
});
test('reports are snapshots of real input and do not mutate project values', () => {
  const p = {id:'one',title:'งานแรก',hoursSaved:1.5,note:'พร้อมตรวจ',tasks:[{done:true},{done:false}]};
  const r = makeReport(p,'report-id','2026-11-24T00:00:00Z');
  assert.equal(r.progress,50);
  assert.equal(r.hoursSaved,1.5);
  assert.equal(r.projectId,'one');
  p.hoursSaved=9;
  assert.equal(r.hoursSaved,1.5);
});
test('user title edit merges with GO status update without reverting untouched fields', () => {
  const result=mergeEdits({title:'old',status:'planning',note:'original'},
    {title:'mine',status:'planning',note:'original'}, {title:'old',status:'active',note:'GO result'});
  assert.deepEqual(result,{value:{title:'mine',status:'active',note:'GO result'},conflicts:[]});
});
test('overlapping editor changes are reported without silently overwriting GO', () => {
  const result=mergeEdits({note:'old'},{note:'mine'},{note:'GO'});
  assert.deepEqual(result.conflicts,['note']);
  assert.equal(result.value.note,'GO');
});
test('an explicit conflict choice applies only while the observed remote value is unchanged', () => {
  assert.equal(mergeEdits({note:'old'},{note:'mine'},{note:'GO'},{note:'GO'}).value.note,'mine');
  assert.deepEqual(mergeEdits({note:'old'},{note:'mine'},{note:'GO newer'},{note:'GO'}).conflicts,['note']);
});
