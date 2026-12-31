'use strict';
(() => {
 const api='https://future-x-ai-commercial.miaofuteam.workers.dev';
 const realFetch=window.fetch.bind(window);
 let secret='', resolveAccount;
 const accountReady=new Promise(resolve=>{resolveAccount=resolve});
 const native=command=>{if(window.FutureXNative?.postMessage)window.FutureXNative.postMessage(JSON.stringify({action:'membership',command}));else setStatus('请使用独立 Android 安装版。')};
 function setStatus(s){const element=document.getElementById('member-status');if(element)element.textContent=s;}
 function updateTier(s){const element=document.getElementById('member-tier');if(element)element.textContent=s;}
 window.addEventListener('futurex-membership',event=>{
  const d=event.detail;
  if(d?.type==='account'&&/^[a-f0-9]{64}$/.test(d.value)){secret=d.value;resolveAccount();refresh();}
  if(d?.type==='status')setStatus(d.value);
  if(d?.type==='refresh')refresh();
 });
 window.fetch=async function(input,init={}){
  const url=new URL(typeof input==='string'?input:input.url,location.href);
  if(url.origin!==api)return realFetch(input,init);
  if(url.pathname==='/'&&(!init.method||init.method==='GET'))return realFetch(input,init);
  await Promise.race([accountReady,new Promise((_,reject)=>setTimeout(()=>reject(Error('会员账户不可用')),5000))]);
  if(!secret)throw Error('会员账户尚未准备好');
  const headers=new Headers(init.headers);headers.set('Authorization','Bearer '+secret);
  return realFetch(input,{...init,headers});
 };
 let refreshing=false;
 async function refresh(){
  if(refreshing||!secret)return;refreshing=true;updateTier('等待验证');
  try{
   const health=await realFetch(api+'/',{signal:AbortSignal.timeout(8000),cache:'no-store'});
   const d=await health.json();
   if(!health.ok||d.billing?.enabled!==true){updateTier('未启用支付');setStatus('商业后端尚未配置，未启动付款。离线工具仍可使用。');return;}
   const r=await fetch(api+'/membership/status',{cache:'no-store',signal:AbortSignal.timeout(20000)});
   const state=await r.json();if(!r.ok)throw Error('不可验证');
   updateTier(state.tier==='pro'?'Pro · 已验证':'免费 · 本地工具');
   setStatus(state.tier==='pro'?'有效至 '+new Date(state.expiry).toLocaleString():'高级 AI 功能需要有效订阅。实际价格由 Google Play 显示。');
  }catch{updateTier('未连接');setStatus('暂时无法验证会员，AI 高级功能保持锁定。');}
  finally{refreshing=false}
 }
 document.addEventListener('DOMContentLoaded',()=>{
  for(const [id,command] of [['member-buy','buy'],['member-restore','restore'],['member-key','recover'],['member-import','import'],['member-manage','manage']])document.getElementById(id).onclick=()=>native(command);
  document.getElementById('member-refresh').onclick=refresh;
  native('account');
 });
})();
