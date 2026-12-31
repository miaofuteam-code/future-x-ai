'use strict';
(() => {
 const api='https://future-x-ai-commercial.miaofuteam.workers.dev';
 const realFetch=window.fetch.bind(window);
 let secret='', resolveAccount, epoch=0, latest='', reportBusy=false, deleted=false;
 const accountReady=new Promise(resolve=>{resolveAccount=resolve});
 const native=command=>{if(window.FutureXNative?.postMessage)window.FutureXNative.postMessage(JSON.stringify({action:'membership',command}));else setStatus('请使用独立 Android 安装版。')};
 function setStatus(s){const element=document.getElementById('member-status');if(element)element.textContent=s;}
 function updateTier(s){const element=document.getElementById('member-tier');if(element)element.textContent=s;}
 window.addEventListener('futurex-membership',event=>{
  const d=event.detail;
  if(d?.type==='account'&&/^[a-f0-9]{64}$/.test(d.value)){epoch++;deleted=false;secret=d.value;latest='';const field=document.getElementById('report-output');if(field)field.value='';resolveAccount();refresh();}
  if(d?.type==='deleted'){deleted=true;secret='';latest='';epoch++;let localOK=true;try{localStorage.clear();sessionStorage.clear();}catch{localOK=false;}alert(d.value+(localOK?'':' 本机清除失败，请在 Android 设置中清除应用数据。'));location.reload();}
  if(d?.type==='status')setStatus(d.value);
  if(d?.type==='refresh')refresh();
 });
 window.fetch=async function(input,init={}){
  const url=new URL(typeof input==='string'||input instanceof URL?input:input.url,location.href);
  if(url.origin!==api)return realFetch(input,init);
  if(url.pathname==='/'&&(!init.method||init.method==='GET'))return realFetch(input,init);
  await Promise.race([accountReady,new Promise((_,reject)=>setTimeout(()=>reject(Error('会员账户不可用')),5000))]);
  if(!secret||deleted)throw Error('会员账户尚未准备好');
  if(!['/membership/status','/api/chat','/api/vision','/api/team','/reports'].includes(url.pathname))throw Error('不支持该账户请求');
  const current=epoch, headers=new Headers(init.headers||(input instanceof Request?input.headers:undefined));headers.set('Authorization','Bearer '+secret);
  const result=await realFetch(input,{...init,headers,redirect:'error'});
  if(current!==epoch||deleted)throw Error('账户已切换');
  if(result.ok&&['/api/chat','/api/vision','/api/team'].includes(url.pathname)){try{const d=await result.clone().json();const output=typeof d.reply==='string'?d.reply:[...(Array.isArray(d.specialists)?d.specialists.map(x=>x?.text):[]),d.summary].filter(x=>typeof x==='string').join('\n');if(current===epoch&&!deleted&&output.trim())latest=output.slice(0,1500);}catch{}}
  return result;
 };
 let refreshing=false,refreshQueued=false;
 async function refresh(){
  if(!secret||deleted)return;
  if(refreshing){refreshQueued=true;return;}
  refreshing=true;const current=epoch;const active=()=>current===epoch&&!deleted;updateTier('等待验证');
  try{
   const health=await realFetch(api+'/',{signal:AbortSignal.timeout(8000),cache:'no-store'});
   const d=await health.json();
   if(!active())return;
   if(!health.ok||d.billing?.enabled!==true){updateTier('未启用支付');setStatus('商业后端尚未配置，未启动付款。离线工具仍可使用。');return;}
   const r=await fetch(api+'/membership/status',{cache:'no-store',signal:AbortSignal.timeout(20000)});
   const state=await r.json();if(!active())return;if(!r.ok)throw Error('不可验证');
   updateTier(state.tier==='pro'?'Pro · 已验证':'免费 · 本地工具');
   setStatus(state.tier==='pro'?'有效至 '+new Date(state.expiry).toLocaleString():'高级 AI 功能需要有效订阅。实际价格由 Google Play 显示。');
  }catch{if(active()){updateTier('未连接');setStatus('暂时无法验证会员，AI 高级功能保持锁定。');}}
  finally{refreshing=false;if(refreshQueued){refreshQueued=false;refresh();}}
 }
 document.addEventListener('DOMContentLoaded',()=>{
  for(const [id,command] of [['member-buy','buy'],['member-restore','restore'],['member-key','recover'],['member-import','import'],['member-manage','manage'],['member-delete','delete']])document.getElementById(id).onclick=()=>native(command);
  document.getElementById('member-refresh').onclick=refresh;
  const field=document.getElementById('report-output'),reason=document.getElementById('report-category'),message=document.getElementById('report-status'),submit=document.getElementById('report-send');
  document.getElementById('report-latest').onclick=()=>{if(latest){field.value=latest;message.textContent='请检查及删除敏感文字后再提交。';}else message.textContent='尚无本次会话 AI 回复，可手动粘贴。';};
  submit.onclick=async()=>{
   const output=field.value.trim(),category=reason.value;
   if(reportBusy||!output||!secret||deleted){message.textContent='请先准备账户及要舉報的文字。';return;}
   if(!confirm('确认将此段文字及所选类别发送给开发者审查？请确保不含密码或其他敏感资料。'))return;
   reportBusy=true;submit.disabled=true;const current=epoch;
   try{const r=await fetch(api+'/reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({output,category,consent:true}),signal:AbortSignal.timeout(15000)}),d=await r.json();
    if(current!==epoch||deleted)return;
    if(!r.ok||d.received!==true||typeof d.id!=='string')throw Error('not confirmed');
    field.value='';message.textContent='舉報已收到 · '+d.id;
   }catch{if(current===epoch)message.textContent='未确认收到舉報；服务可能尚未启用，请稍后重试。';}
   finally{reportBusy=false;submit.disabled=false;}
  };
  native('account');
 });
})();
