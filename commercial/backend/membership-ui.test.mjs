import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../web/membership.js',import.meta.url),'utf8');
const A='a'.repeat(64),B='b'.repeat(64);
const wait=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
function harness(handle){
 const fields=new Map(),listeners=new Map(),requests=[];
 const field=id=>{if(!fields.has(id))fields.set(id,{value:'',textContent:''});return fields.get(id);};
 const context={
  document:{getElementById:field,addEventListener(){}},
  addEventListener(name,fn){listeners.set(name,fn);},
  location:{href:'https://appassets.androidplatform.net/assets/index.html'},
  URL,Headers,Request,Response,AbortSignal,
  setTimeout:(fn,ms)=>setTimeout(fn,ms).unref(),
  fetch(input,init={}){const url=new URL(input);const key=new Headers(init.headers).get('Authorization');requests.push({path:url.pathname,key});return handle(url.pathname,key);}
 };
 context.window=context;runInNewContext(source,context);
 return {field,requests,account(value){listeners.get('futurex-membership')({detail:{type:'account',value}});}};
}
const health=()=>Response.json({billing:{enabled:true}});
const member=tier=>Response.json({tier,expiry:Date.now()+60000});

test('account switch during an outstanding health request refreshes the new account only',async()=>{
 const old=deferred();let healthCalls=0;
 const ui=harness((path,key)=>path==='/'?(++healthCalls===1?old.promise:health()):member(key==='Bearer '+B?'pro':'free'));
 ui.account(A);await wait();ui.account(B);old.resolve(health());await wait();await wait();
 assert.deepEqual(ui.requests.filter(r=>r.path==='/membership/status').map(r=>r.key),['Bearer '+B]);
 assert.equal(ui.field('member-tier').textContent,'Pro · 已验证');
});

test('a delayed old-account membership response cannot overwrite the new account',async()=>{
 const old=deferred();
 const ui=harness((path,key)=>path==='/'?health():key==='Bearer '+A?old.promise:member('free'));
 ui.account(A);await wait();
 assert.equal(ui.requests.at(-1).key,'Bearer '+A);
 ui.account(B);old.resolve(member('pro'));await wait();await wait();
 assert.deepEqual(ui.requests.filter(r=>r.path==='/membership/status').map(r=>r.key),['Bearer '+A,'Bearer '+B]);
 assert.equal(ui.field('member-tier').textContent,'免费 · 本地工具');
});
