'use strict';
const teamRoles5=[
 ["finance","财务 AI","核对财务事实与数据差异"],
 ["research","研究 AI","基于已有信息分析、列出待验证项"],
 ["business","商业 AI","客户与商业方案"],
 ["customer","客服 AI","拟定沟通与回复"],
 ["risk","风控 AI","识别异常、隐私和运营风险"],
 ["execution","执行规划 AI","制定人工可执行的任务"]
];
let teamState5={message:"",roles:["finance","risk"],result:null,busy:false,error:"",draftTasks:""};
function openTeam5(){
 activeTool="team5";
 panel("多智能体协作中心 · 5.0",'<div class="team-core"><div class="team-orb" aria-hidden="true">✦</div><div><h4>FUTURE X CORE</h4><p>专家独立分析 → 核心协调员综合 → 人工确认任务</p></div></div><p class="muted">选择 1–3 名专家，每名进行一次真实模型调用，成功后由核心协调员再调用一次。最多 4 次 AI 调用，共享免费额度。研究 AI 无实时联网；系统不会自动转账、发消息或操作任何账户。不要输入银行凭证、客户隐私或密钥。</p><label for="teamPrompt">你希望 AI 团队完成什么？</label><textarea id="teamPrompt" maxlength="1200" rows="4" placeholder="例如：设计每日对账流程，列出风险与人工复核任务。" oninput="changePrompt5()"></textarea><div class="tools"><button id="teamExample" onclick="exampleTeam5()">试用财务协作示例</button><button onclick="autoTeam112()">自动推荐专家</button></div><p class="work-heading">选择专家（最多 3 名）</p><div id="teamRoles" class="team-roles"></div><p id="teamBudget" class="small"></p><div class="tools"><button id="teamStart" class="send" onclick="startTeam5()">启动协作</button></div><p id="teamStatus" class="work-status" role="status" aria-live="polite"></p><div id="teamResults"></div>');
 $("teamPrompt").value=teamState5.message;
 const roles=$("teamRoles");for(const [id,name,desc] of teamRoles5){
   const label=document.createElement("label");label.className="team-role";const input=document.createElement("input");input.type="checkbox";input.value=id;input.checked=teamState5.roles.includes(id);input.disabled=teamState5.busy;input.onchange=()=>{if(input.checked&&teamState5.roles.length>=3){input.checked=false;return}if(input.checked)teamState5.roles.push(id);else teamState5.roles=teamState5.roles.filter(x=>x!==id);teamSelection5()};const copy=document.createElement("span"),strong=document.createElement("strong"),small=document.createElement("small");strong.textContent=name;small.textContent=desc;copy.append(strong,small);label.append(input,copy);roles.append(label)
 }
 teamSelection5();renderTeam5();
}
function changePrompt5(){teamState5.message=$("teamPrompt").value}
function teamSelection5(){
 if(!$("teamBudget"))return;
 $("teamBudget").textContent="已选 "+teamState5.roles.length+" / 3 名专家 · 预计最多 "+(teamState5.roles.length?teamState5.roles.length+1:0)+" 次 AI 调用";
 $("teamStart").disabled=teamState5.busy||teamState5.roles.length===0;
 $("teamPrompt").disabled=teamState5.busy;$("teamExample").disabled=teamState5.busy;
 for(const c of $("teamRoles").querySelectorAll("input")){c.checked=teamState5.roles.includes(c.value);c.disabled=teamState5.busy||(!c.checked&&teamState5.roles.length>=3)}
}
function exampleTeam5(){if(teamState5.busy)return;teamState5.message="请设计一份每日银行流水对账流程。使用模拟情景：入金差额 0.89，出款差额 0.00。列出财务复核步骤与运营风险，不推测具体交易原因。";teamState5.roles=["finance","risk"];$("teamPrompt").value=teamState5.message;teamSelection5()}
function appendText5(parent,tag,text,cls){const el=document.createElement(tag);el.textContent=text;if(cls)el.className=cls;parent.append(el);return el}
function renderTeam5(){
 if(activeTool!=="team5"||!$("teamStatus"))return;
 teamSelection5();
 const r=teamState5.result,status=$("teamStatus"),out=$("teamResults");out.replaceChildren();
 if(teamState5.busy){status.textContent="正在调用所选专家；全部返回后由核心协调员综合。请等待，系统不会自动重试。";return}
 if(!r){status.textContent=teamState5.error||"等待启动。仅在你点击按钮后调用 AI。";return}
 status.textContent=(r.status==="complete"?"协作完成":r.status==="partial"?"部分完成":"本轮失败")+" · 实际发起 "+r.calls+" 次 AI 调用"+(r.error?" · "+r.error:"");
 appendText5(out,"p","本轮任务："+r.taskMessage,"muted");appendText5(out,"h4","专家分析","work-heading");
 for(const s of r.specialists){const details=document.createElement("details");details.className="team-result";details.open=true;const summary=document.createElement("summary");summary.textContent=s.name+" · "+(s.status==="complete"?"已返回":"未完成");details.append(summary);appendText5(details,"div",s.text,"report");out.append(details)}
 if(r.summary){appendText5(out,"h4","核心协调报告","work-heading");appendText5(out,"div",r.summary,"report");appendText5(out,"p","AI 建议可能有误；请核对原始证据。没有执行任何外部操作。","muted")}
 const controls=document.createElement("div");controls.className="tools";const dl=document.createElement("button");dl.textContent="下载协作报告 TXT";dl.onclick=downloadTeam5;controls.append(dl);out.append(controls);
 if(r.status==="complete"){appendText5(out,"h4","待确认的本地任务","work-heading");appendText5(out,"p","可编辑任务，每行一项。点击确认才会加入本地任务中心，不会自动执行。","muted");const area=document.createElement("textarea");area.id="teamTaskDraft";area.rows=5;area.maxLength=1000;area.value=teamState5.draftTasks;area.oninput=()=>{teamState5.draftTasks=area.value};out.append(area);const row=document.createElement("div");row.className="tools";const add=document.createElement("button");add.textContent="确认加入任务中心";add.onclick=acceptTeamTasks5;const go=document.createElement("button");go.textContent="打开任务中心";go.onclick=openWorkflow;row.append(add,go);out.append(row);const msg=document.createElement("p");msg.id="teamTaskStatus";msg.className="small";msg.setAttribute("role","status");out.append(msg)}
}
async function startTeam5(){
 if(teamState5.busy)return;changePrompt5();const message=teamState5.message.trim(),roles=teamState5.roles.slice();if(!message||message.length>1200||roles.length<1||roles.length>3){$("teamStatus").textContent="请输入任务并选择 1–3 名专家。";return}
 teamState5.busy=true;teamState5.result=null;teamState5.error="";teamState5.draftTasks="";renderTeam5();
 try{
  const health=await checkEngine();if(health.version!=="5.0.0"||!health.team?.enabled)throw Error("5.0 协作后端尚未就绪，请稍后再试。");
  const {r:response,d:r}=await timedFetch(API+"/api/team",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({message,roles})},120000);
  if(!Array.isArray(r.specialists)||!["complete","partial","failed"].includes(r.status)||!Number.isInteger(r.calls)||r.calls<1||r.calls>4)throw Error(r.error||"协作没有返回有效结果");
  if(!response.ok&&r.status!=="failed")throw Error(r.error||"协作请求失败");
  teamState5.result={...r,taskMessage:message};teamState5.draftTasks=Array.isArray(r.tasks)?r.tasks.filter(x=>typeof x==="string").slice(0,5).join("\n"):"";
  if(r.specialists.some(x=>x.status==="complete"))document.querySelector(".status").textContent="● AI CONNECTED";
 }catch(e){teamState5.error="协作未完成："+e.message+"；不会自动重试。"}finally{teamState5.busy=false;renderTeam5()}
}
function downloadTeam5(){const r=teamState5.result;if(!r)return;const content=["FUTURE X AI 5.0 协作报告","任务："+r.taskMessage,"状态："+r.status+" / AI 调用 "+r.calls,...r.specialists.map(s=>s.name+" ["+s.status+"]\n"+s.text),"核心协调报告\n"+(r.summary||"未完成"),"AI 输出仅为建议，未执行外部任务。"].join("\n\n");download4(content,"text/plain;charset=utf-8","FUTURE-X-team-"+day4()+".txt")}
function acceptTeamTasks5(){
 const draft=$("teamTaskDraft").value;const lines=[...new Set(draft.split(/\r?\n/).map(s=>s.trim().slice(0,160)).filter(Boolean))].slice(0,5);if(!lines.length){$("teamTaskStatus").textContent="请输入至少一项任务。";return}
 let added=0;for(const text of lines){if(tasks.length>=100)break;if(!tasks.some(t=>t.text===text)){tasks.push({text,done:false});added++}}
 const saved=saveLocal("fx3-tasks",tasks);$("teamTaskStatus").textContent="已新增 "+added+" 项（跳过重复或超过 100 项上限）"+(saved?"；保存在本浏览器。":"；浏览器存储不可用，仅当前页面保留。");
}

function recommendTeam112(message){const q=String(message).toLowerCase();const rules=[['finance',/财务|对账|入金|出款|金额|finance|debit|credit|payment/],['risk',/风险|安全|异常|欺诈|risk|security|fraud/],['research',/研究|调查|比较|分析|research|compare|analysis/],['business',/商业|营销|收入|产品|business|marketing|revenue/],['customer',/客服|客户|商户|通知|customer|merchant|support/],['execution',/任务|计划|步骤|执行|task|plan|workflow/]];const selected=rules.filter(x=>x[1].test(q)).map(x=>x[0]);return [...new Set([...selected,'research','execution'])].slice(0,3)}
function autoTeam112(){if(teamState5.busy)return;changePrompt5();if(!teamState5.message.trim()){$('teamStatus').textContent='请先输入任务';return}teamState5.roles=recommendTeam112(teamState5.message);teamSelection5();$('teamStatus').textContent='已推荐专家，请确认后启动；尚未调用 AI。'}
