'use strict';
(() => {
 const endpoint='https://future-x-ai-commercial-test.miaofuteam.workers.dev/membership/pilot';
 document.addEventListener('DOMContentLoaded',()=>{
  const input=document.getElementById('pilot-code'),button=document.getElementById('pilot-redeem'),out=document.getElementById('pilot-status');
  if(!input||!button||!out)return;
  button.onclick=async()=>{
   if(button.disabled)return;
   const code=input.value.trim().toLowerCase();
   if(!/^[a-f0-9]{48}$/.test(code)){out.textContent='請輸入管理員提供的有效邀請碼。';return;}
   if(!confirm('確認兌換此單次邀請，連結至目前測試帳戶？不收費，非正式訂閱。'))return;
   input.value='';button.disabled=true;out.textContent='驗證邀請中…';
   try{
    const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({code}),cache:'no-store',signal:AbortSignal.timeout(15000)});
    const result=await response.json();
    if(!response.ok||result.test!==true||result.tier!=='pro'||!Number.isFinite(result.expiry))throw Error('unavailable');
    out.textContent='邀請已兌換 · 7 日測試 Pro。';
    document.getElementById('member-refresh').click();
   }catch{out.textContent='未確認兌換。請刷新會員狀態；邀請可能已失效、已使用，或帳戶已開通。';}
   finally{button.disabled=false;}
  };
  window.addEventListener('futurex-membership',()=>{input.value='';out.textContent='';});
 });
})();
