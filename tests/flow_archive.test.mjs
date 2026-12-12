import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8');
test('Moon archive keeps orphan snapshot title, original author and recorded hours accessible',()=>{
 const start=source.indexOf('function snapshotCard(');
 const fragment=source.slice(start>=0?start:source.indexOf('function moonView('),source.indexOf('function portfolioView('));
 const ctx=vm.createContext({state:{projects:[],reports:[{id:'old',projectId:'deleted',title:'ชื่อ ณ วันบันทึก',actor:'GO',hoursSaved:2.5,progress:30,note:'รายงานเดิม',createdAt:'2026-11-24'}]},snapshotOffset:0,boardView:()=>'',esc:v=>String(v??''),date:v=>v,num:String,icon:()=>'',button:()=>''});
 vm.runInContext(fragment+';globalThis.html=moonView();',ctx);
 assert.ok(ctx.html.includes('ชื่อ ณ วันบันทึก'));assert.ok(ctx.html.includes('GO'));assert.ok(ctx.html.includes('2.5'));assert.ok(ctx.html.includes('30%'));
});
