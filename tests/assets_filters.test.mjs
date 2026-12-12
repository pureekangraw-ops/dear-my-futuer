import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import '../ui/model.js';
const source=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8');
test('asset index exposes an editor for the same existing file identity',()=>{
 const fragment=source.slice(source.indexOf('function assetPanel('),source.indexOf('function fieldDisplay('));
 const ctx=vm.createContext({esc:String,icon:()=>'',num:String,fieldDisplay:()=>'',assetStages:{working:'กำลังทำ'},button:(a,l,k,x)=>`<button data-action="${a}" ${x||''}>${l}</button>`});
 vm.runInContext(fragment+';globalThis.html=assetPanel({fields:[{id:"same-file",label:"ต้นฉบับ",type:"file",value:{name:"master.zip",size:20},assetVersion:"v1",assetStage:"working"}]});',ctx);
 assert.ok(ctx.html.includes('data-action="resourceEdit"'));assert.ok(ctx.html.includes('data-id="same-file"'));
});
test('empty category filter explains hidden projects and offers clear filters',()=>{
 const fragment=source.slice(source.indexOf('function projectList('),source.indexOf('function detailView('));
 const ctx=vm.createContext({state:{projects:[{id:'p',category:'digital_product',status:'active',title:'งานจริง',description:'',lead:'',updatedAt:'2026'}]},page:'portfolio',filter:'all',categoryFilter:'software',query:'',projectArea:FutureModel.projectArea,canonicalStatus:s=>s,icon:()=>'',button:(a,l)=>`<button data-action="${a}">${l}</button>`});
 vm.runInContext(fragment+';globalThis.html=projectList();',ctx);
 assert.ok(ctx.html.includes('clearFilter'));assert.ok(ctx.html.includes('ตัวกรอง'));assert.equal(ctx.html.includes('ยังไม่มีโปรเจกต์ที่กำลังดำเนินการ'),false);
});
