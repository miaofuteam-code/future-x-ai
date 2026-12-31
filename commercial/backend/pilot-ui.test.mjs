import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../web/pilot-invite.js',import.meta.url),'utf8');
test('pilot UI submits only confirmed valid code, clears it, refreshes membership, and does not persist it',async()=>{
 const fields={};
 for(const id of ['pilot-code','pilot-redeem','pilot-status','member-refresh'])fields[id]={value:'',textContent:'',disabled:false};
 let clicks=0,consent=false;
 fields['member-refresh'].click=()=>clicks++;
 const requests=[];
 const ctx={document:{getElementById:id=>fields[id],addEventListener:(event,fn)=>fn()},
  addEventListener(){},confirm:()=>consent,AbortSignal,fetch:async(path,options)=>{requests.push({path,options});return Response.json({tier:'pro',test:true,expiry:Date.now()+604800000})}};
 ctx.window=ctx;runInNewContext(source,ctx);
 fields['pilot-code'].value='invalid';await fields['pilot-redeem'].onclick();assert.equal(requests.length,0);
 fields['pilot-code'].value='a'.repeat(48);await fields['pilot-redeem'].onclick();assert.equal(requests.length,0);
 consent=true;await fields['pilot-redeem'].onclick();
 assert.equal(requests.length,1);assert.equal(fields['pilot-code'].value,'');assert.equal(clicks,1);
 assert.equal(requests[0].options.cache,'no-store');
 assert.match(requests[0].path,/commercial-test.*\/membership\/pilot$/);
 assert.equal(JSON.parse(requests[0].options.body).code,'a'.repeat(48));
});
