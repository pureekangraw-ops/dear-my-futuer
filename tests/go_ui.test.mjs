import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../ui/app.js',import.meta.url),'utf8');
const submit=src.slice(src.indexOf("document.addEventListener('submit'"),src.indexOf("document.addEventListener('compositionstart'"));

test('switching projects during send preserves the other project draft',async()=>{
  let resolve,handler;
  const area={value:'send original',dataset:{projectId:'a'}};
  const form={id:'go-form',reportValidity:()=>true,querySelector:()=>({disabled:false})};
  const context=vm.createContext({saving:false,goSending:false,goPending:null,goProjectId:'a',
    goDrafts:new Map([['a','send original'],['b','B unsent draft']]),uid:()=> 'command-a',
    FormData:class{*[Symbol.iterator](){yield ['prompt','send original'];}},
    document:{addEventListener(name,fn){if(name==='submit')handler=fn;}},
    $:()=>area,native:()=>new Promise(r=>{resolve=r;}),loadGo:async()=>{},toast(){}});
  vm.runInContext(submit,context);
  const pending=handler({preventDefault(){},target:form});
  context.goProjectId='b';area.dataset.projectId='b';area.value='B unsent draft';
  resolve({id:'command-a',state:'queued'});await pending;
  assert.equal(context.goDrafts.get('b'),'B unsent draft');
  assert.equal(context.goDrafts.get('a'),'');
  assert.equal(area.value,'B unsent draft');
});
