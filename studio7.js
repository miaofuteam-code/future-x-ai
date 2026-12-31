'use strict';
(function(){
const KEY='fx7-knowledge-v1', LOG='fx7-local-stats-v1';
let data=FX7.decodeState(readLocal(KEY,{})),stats=readLocal(LOG,{});if(!stats||typeof stats!=='object')stats={};
let tab='knowledge',editId=null,selected=[],busy=false,runId=0;
const el=id=>document.getElementById(id);
function make(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node}
function button(text,fn,cls=''){const b=make('button',text,cls);b.type='button';b.onclick=fn;return b}
function status(text){if(el('fx7status'))el('fx7status').textContent=text}
function persist(next){if(!saveLocal(KEY,next)){status('浏览器存储不足，未保存更改。');return false}data=next;return true}
function metric(kind){stats[kind]=Math.min(99999,(Number(stats[kind])||0)+1);saveLocal(LOG,stats)}
function root(){return el('fx7body')}
function label(id,text,node){const l=make('label',text);l.htmlFor=id;node.id=id;root().append(l,node);return node}
function input(id,max,placeholder){const n=make('input');n.maxLength=max;n.placeholder=placeholder||'';return label(id,placeholder,n)}
function area(id,max,placeholder,rows=4){const n=make('textarea');n.maxLength=max;n.rows=rows;n.placeholder=placeholder||'';return label(id,placeholder,n)}
function controls(...buttons){const r=make('div',undefined,'tools fx7-tools');r.append(...buttons);root().append(r);return r}
function info(message){root().append(make('p',message,'muted'))}
function output(id){const n=make('div',undefined,'report fx7-output');n.id=id;n.setAttribute('aria-live','polite');root().append(n);return n}
function navigate(next){if(busy){status('请等待当前 AI 请求完成。');return}tab=next;runId++;selected=[];editId=null;render()}
window.openStudio7=function(){activeTool='studio7';panel('FUTURE X CORE · 智能工作台','<div class="fx7-tabs" id="fx7tabs"></div><p id="fx7status" class="work-status" role="status"></p><div id="fx7body"></div>');render()};
function render(){const bar=el('fx7tabs');if(!bar)return;bar.replaceChildren();for(const [id,name] of [['knowledge','知识库'],['planner','任务规划'],['review','结果检查'],['dashboard','本机控制台']]){const b=button(name,()=>navigate(id),id===tab?'fx7-active':'');b.setAttribute('aria-pressed',String(id===tab));bar.append(b)}root().replaceChildren();status('');if(tab==='knowledge')knowledge();if(tab==='planner')planner();if(tab==='review')reviewer();if(tab==='dashboard')dashboard()}
function knowledge(){
 info('本地知识库 · 最多 40 条。仅在你点击发送并确认后，选中的片段和偏好才会发送给 AI。请勿保存密钥、银行客户明细或机密资料。');
 const profile=area('fx7profile',300,'长期偏好（可选，手动保存）',2);profile.value=data.profile;
 controls(button('保存偏好',()=>{if(persist({...data,profile:profile.value.trim()})){invalidate();status('偏好已保存在本机。')}}));
 const title=input('fx7title',80,'知识标题');const note=area('fx7note',1200,'知识内容（文本）');
 const file=make('input');file.type='file';file.accept='.txt,.md,text/plain,text/markdown';file.setAttribute('aria-label','导入文本知识');root().append(file);
 file.onchange=async()=>{const f=file.files?.[0];if(!f)return;if(f.size>16*1024){status('文件超过16KB。');return}try{const s=await f.text();if(!el('fx7note')||el('fx7note')!==note)return;title.value=f.name.replace(/\.[^.]+$/,'').slice(0,80);note.value=s.slice(0,1200);status(s.length>1200?'已截取前 1200 字，请检查后保存。':'已载入文本，确认后保存。')}catch{status('无法读取文件。')}};
 controls(button('保存知识',()=>{const t=title.value.trim(),v=note.value.trim();if(!t||!v){status('标题和内容不能为空。');return}if(!editId&&data.notes.length>=40){status('最多 40 条知识，请先删除旧条目。');return}const id=editId||('k'+crypto.randomUUID().replace(/-/g,''));const n={id,title:t,text:v};const list=editId?data.notes.map(x=>x.id===id?n:x):[n,...data.notes];if(persist({notes:list,profile:data.profile})){editId=null;title.value='';note.value='';invalidate();renderList();status('知识已保存。')}} ,'send'),button('取消编辑',()=>{editId=null;title.value='';note.value=''}));
 const list=make('div',undefined,'fx7-list');root().append(list);
 function renderList(){list.replaceChildren();if(!data.notes.length)list.append(make('p','还没有知识条目。','small'));for(const n of data.notes){const row=make('div',undefined,'fx7-note');row.append(make('strong',n.title),make('p',n.text.slice(0,100)+(n.text.length>100?'…':''),'small'));const c=make('div',undefined,'tools');c.append(button('编辑',()=>{editId=n.id;title.value=n.title;note.value=n.text;title.focus()}),button('删除',()=>{if(!confirm('删除这条本地知识？'))return;if(persist({...data,notes:data.notes.filter(x=>x.id!==n.id)})){if(editId===n.id){editId=null;title.value='';note.value=''}selected=[];matches.replaceChildren();request.value='';renderList();status('已删除。')}}));row.append(c);list.append(row)}} 
 const q=area('fx7query',400,'输入问题以搜索相关知识',3);
 const matches=make('div',undefined,'fx7-list'), request=make('textarea');request.rows=6;request.readOnly=true;request.id='fx7request';const use=make('input');use.type='checkbox';const useLabel=make('label',' 附带已保存偏好','work-check');useLabel.prepend(use);
 function invalidate(){selected=[];matches.replaceChildren();request.value='';status('内容已变更，请重新搜索及预览。')}
 controls(button('搜索相关知识',()=>{selected=FX7.retrieve(data.notes,q.value);matches.replaceChildren();if(!q.value.trim()){status('请输入问题。');return}if(!selected.length){matches.append(make('p','未找到关键词匹配。可以不附带资料，或修改问题。','small'))}selected.forEach((n,i)=>{const row=make('label',undefined,'fx7-note');const c=make('input');c.type='checkbox';c.checked=true;c.dataset.index=String(i);row.append(c,make('strong',n.title),make('p',n.snippet,'small'));c.onchange=()=>{request.value=''};matches.append(row)});request.value='';status('请检查并选择允许发送的片段。');}));
 root().append(matches,useLabel);q.oninput=invalidate;use.onchange=()=>{request.value=''};
 root().append(make('label','即将发送的完整内容'),request);
 controls(button('预览发送内容',()=>{try{const chosen=Array.from(matches.querySelectorAll('input:checked')).map(c=>selected[Number(c.dataset.index)]).filter(Boolean);request.value=FX7.knowledgePrompt(q.value,use.checked?data.profile:'',chosen);status('已生成预览，检查后点击发送。')}catch(e){status(e.message)}}),button('确认发送给 AI',()=>{if(!request.value){status('请先预览发送内容。');return}if(confirm('将预览中的文本发送给云端 AI？'))runAI(request.value,'fx7answer','knowledge')},'send'));
 output('fx7answer');renderList();
}
function planner(){
 info('先生成本地工作框架，或使用一次真实 AI 请求生成更具体的建议。任务不会自动执行，加入任务中心前必须由你确认。');
 const goal=area('fx7goal',400,'希望完成的目标',3);
 const time=input('fx7minutes',3,'可用时间（分钟，15–480）');time.type='number';time.min='15';time.max='480';time.value='60';
 const draft=make('textarea');draft.rows=8;draft.id='fx7draft';draft.maxLength=4000;
 controls(button('生成本地计划',()=>{try{draft.value=FX7.localPlan(goal.value,Number(time.value)).map((x,i)=>(i+1)+'. '+x.title+' | '+x.minutes+' 分钟').join('\n');metric('localPlans');status('本地模板已生成，请按实际情况编辑。')}catch(e){status(e.message)}}),button('AI 深度规划',()=>{try{const p=FX7.planPrompt(goal.value,Number(time.value));if(confirm('把目标及时间预算发送给云端 AI？'))runAI(p,'fx7draft','plan')}catch(e){status(e.message)}},'send'));
 root().append(make('label','可编辑任务草稿（每行一项，最多12项）'),draft);
 controls(button('确认加入任务中心',()=>{if(!draft.value.trim()){status('请先生成或输入任务。');return}const next=FX7.appendTasks(tasks,draft.value);if(!next.added){status('没有可添加的新任务，或已达100项上限。');return}if(!confirm('将 '+next.added+' 项任务加入本机任务中心？不会自动执行。'))return;if(!saveLocal('fx3-tasks',next.tasks)){status('无法保存任务。');return}tasks=next.tasks;metric('approved');status('已加入 '+next.added+' 项任务。');},'send'),button('打开任务中心',()=>openWorkflow()));
}
function reviewer(){
 info('本地检查仅统计数字、链接、占位符和不确定性提示；AI 复核仅提供建议，不代表真实事实已核验。');
 const content=area('fx7review',1300,'粘贴待检查的内容或 AI 回复',7);
 controls(button('使用上次 AI 回复',()=>{content.value=(lastAnswer||'').slice(0,1300);status(content.value?'已复制前1300字，请检查。':'尚无回复。')}),button('本地检查',()=>{try{const r=FX7.review(content.value);el('fx7checks').textContent='字符：'+r.chars+'\n发现数字 '+r.numbers+' 处：需核对原始数据\n发现链接 '+r.links+' 个：未访问或验证\n'+(r.uncertainty?'包含不确定性提示':'未发现不确定性提示，请检查是否过于肯定')+'\n'+(r.placeholder?'存在疑似占位符或引用标记，需检查':'未发现常见占位符')+'\n结论：这些只属于表面检查，不证明内容正确。';metric('localReviews');status('本地检查完成。')}catch(e){status(e.message)}}),button('AI 复核建议',()=>{try{const p=FX7.reviewPrompt(content.value);if(confirm('将这段待审内容发送给云端 AI？'))runAI(p,'fx7reviewAnswer','review')}catch(e){status(e.message)}},'send'));
 output('fx7checks');output('fx7reviewAnswer');
}
function dashboard(){
 info('以下只统计当前设备的数据，不是全体用户、商业收入、Cloudflare 使用量或会员后台。');
 const grid=make('div',undefined,'fx7-metrics');
 const done=tasks.filter(t=>t.done).length;for(const [name,value] of [['知识条目',data.notes.length],['任务进度',done+' / '+tasks.length],['本地计划',Number(stats.localPlans)||0],['本地检查',Number(stats.localReviews)||0],['工作台 AI 成功请求',Number(stats.aiOk)||0],['工作台 AI 失败请求',Number(stats.aiFail)||0]]){const card=make('div',undefined,'fx7-metric');card.append(make('strong',String(value)),make('small',name));grid.append(card)}root().append(grid);
 controls(button('检查 AI 连接',async()=>{status('正在检查后端…');try{const d=await checkEngine();status('已连接 '+d.engine+' · 后端 '+d.version+'（不代表会员已获授权）')}catch(e){status('连接失败：'+e.message)}}),button('清除本地知识与偏好',()=>{if(confirm('永久删除本机全部知识和偏好？不会删除原本的任务及聊天记忆。')&&persist({notes:[],profile:''})){render();status('本机知识已清除。')}}),button('重置本机统计',()=>{if(confirm('清除工作台本机统计？')){if(saveLocal(LOG,{})){stats={};render()}else status('无法保存。')}}));
}
async function runAI(prompt,target,kind){
 if(busy){status('当前请求尚未完成。');return}if(prompt.length>2000){status('请求过长。');return}
 const id=++runId, targetNode=el(target);busy=true;status('正在等待云端 AI，不自动重试…');if(targetNode&&targetNode.tagName!=='TEXTAREA')targetNode.textContent='';
 try{const reply=await ask('/api/chat',{message:prompt});metric('aiOk');if(activeTool==='studio7'&&id===runId&&el(target)===targetNode){if(targetNode.tagName==='TEXTAREA')targetNode.value=reply.slice(0,4000);else targetNode.textContent=reply;status('AI 返回建议，请人工审核。')}}catch(e){metric('aiFail');if(activeTool==='studio7'&&id===runId)status('请求失败：'+e.message)}finally{busy=false}
}
})();
