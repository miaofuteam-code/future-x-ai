"use strict";
(() => {
 const f=document.getElementById("delete-form"),key=document.getElementById("recovery"),status=document.getElementById("status"),button=document.getElementById("submit"),understood=document.getElementById("understood");
 f.addEventListener("submit",async e=>{
  e.preventDefault();
  // Only the explicitly approved published deletion page may issue requests.
  if(location.origin!=="https://miaofuteam-code.github.io"||location.pathname!=="/future-x-ai/commercial/delete-account.html"){status.textContent="Preview only. No request sent.";return;}
  if(!/^[a-f0-9]{64}$/.test(key.value)||!understood.checked)return;
  if(!confirm("Permanently delete the commercial account? This does not cancel Google Play billing."))return;
  button.disabled=true;const secret=key.value;key.value="";
  try{const r=await fetch("https://future-x-ai-commercial.miaofuteam.workers.dev/account/delete",{method:"POST",redirect:"error",cache:"no-store",credentials:"omit",headers:{"Content-Type":"application/json",Authorization:"Bearer "+secret},body:JSON.stringify({confirm:"DELETE_ACCOUNT",subscriptionUnderstood:true}),signal:AbortSignal.timeout(20000)}),d=await r.json();if(!r.ok||d.deleted!==true)throw Error("Not confirmed");status.textContent="Server deletion confirmed. Cancel subscriptions separately and clear local data on your devices.";}catch{status.textContent="Deletion not confirmed. Retry or contact support. No success has been claimed.";}finally{button.disabled=false;understood.checked=false;}
 });
})();
