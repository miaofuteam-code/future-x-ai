import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
const source=await readFile(new URL("../backend/team.js",import.meta.url),"utf8");
const {validateTeam,runTeam}=await import("data:text/javascript;base64,"+Buffer.from(source).toString("base64"));

test("only 1–3 distinct allowed specialists and bounded task",()=>{
  for(const roles of [[],["finance","finance"],["finance","risk","business","research"],["__proto__"],["unknown"]])
    assert.equal(validateTeam({message:"test",roles}),null);
  assert.equal(validateTeam({message:"x".repeat(1201),roles:["finance"]}),null);
  assert.deepEqual(validateTeam({message:" test ",roles:["finance","risk"]}),{message:"test",roles:["finance","risk"]});
});
test("two actual specialist calls feed one coordinator",async()=>{
  const prompts=[];
  const ai={run:async(model,opts)=>{prompts.push(opts.messages);return {response:prompts.length===3?"summary\nTASK: review\nTASK: verify":"specialist finding"}}};
  const r=await runTeam(ai,{message:"test",roles:["finance","risk"]});
  assert.equal(r.calls,3);assert.equal(r.status,"complete");assert.equal(r.specialists.length,2);
  assert.match(prompts[2][1].content,/specialist finding/);assert.deepEqual(r.tasks,["review","verify"]);
});
test("failed specialist stops further synthesis and keeps successful output",async()=>{
  let calls=0;const ai={run:async()=>{if(++calls===2)throw Error("quota");return {response:"completed"}}};
  const r=await runTeam(ai,{message:"test",roles:["finance","risk"]});
  assert.equal(r.calls,2);assert.equal(r.status,"partial");assert.equal(r.summary,"");assert.equal(r.specialists[0].text,"completed");
});
test("coordinator failure retains completed specialists without fabricating summary",async()=>{
  let calls=0;const ai={run:async()=>{if(++calls===3)throw Error("quota");return {response:"completed"}}};
  const r=await runTeam(ai,{message:"test",roles:["finance","risk"]});
  assert.equal(r.calls,3);assert.equal(r.status,"partial");assert.equal(r.summary,"");assert.equal(r.specialists.filter(s=>s.status==="complete").length,2);
});
