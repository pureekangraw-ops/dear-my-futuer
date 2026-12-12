import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import '../ui/model.js';
const source=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8');
const marker="}else if(form.id==='settings-form'){",start=source.indexOf(marker)+marker.length;
const branch=source.slice(start,source.indexOf('\n    }\n  }catch',start));
function run(values){
 const state={settings:{name:'BIG',goalHours:120,hourlyRate:300,futurePurpose:'เป้าหมายของบิ๊ก'}};
 const ctx=vm.createContext({values,state,settingsBase:{name:'BIG',goalHours:100,hourlyRate:300,futurePurpose:'เป้าหมายของบิ๊ก'},structuredClone,closeModal(){},
  mergeEditor(base,edited,current){const merged=FutureModel.mergeEdits(base,edited,current);if(merged.conflicts.length)throw Error('conflict:'+merged.conflicts.join(','));return merged.value;},
  async mutate(change){const next=structuredClone(state);change(next);state.settings=next.settings;return true;}});
 return {state,result:vm.runInContext('(async()=>{'+branch+'})()',ctx)};
}
test('Settings name-only save retains concurrent GO goal and future-purpose text',async()=>{
 const {state,result}=run({name:'ชื่อใหม่',goalHours:'100',hourlyRate:'300'});await result;
 assert.equal(state.settings.name,'ชื่อใหม่');assert.equal(state.settings.goalHours,120);assert.equal(state.settings.futurePurpose,'เป้าหมายของบิ๊ก');
});
test('Settings overlapping goal edits surface conflict without saving stale values',async()=>{
 const {state,result}=run({name:'BIG',goalHours:'130',hourlyRate:'300'});await assert.rejects(result,/conflict:goalHours/);assert.equal(state.settings.goalHours,120);
});
