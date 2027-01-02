import {importFunnel,fromSaved,compare,accountGrowth,CHANNELS} from './weekly-core.mjs';
const $=id=>document.getElementById(id), reports={previous:null,current:null};
const n=v=>v==null?'—':v.toLocaleString('zh-Hant'), delta=v=>v==null?'—':(v>0?'+':'')+n(v);
function add(body,items){const tr=document.createElement('tr');for(const item of items){const td=document.createElement('td');td.textContent=item;tr.append(td)}body.append(tr)}
function show(){const body=$('channelRows');body.replaceChildren();$('matched').textContent=$('delta').textContent='—';$('compareStatus').textContent='';
 for(const name of ['previous','current'])$(''+name+'Period').textContent=reports[name]?reports[name].from+' 至 '+reports[name].to:'未匯入';
 try{const r=compare(reports.previous,reports.current);if(!r){for(const [,name] of CHANNELS)add(body,[name,'—','—','—','—']);return;}
 $('matched').textContent=r.matched+' / 10';$('delta').textContent=delta(r.delta);$('compareStatus').textContent='比較相同 '+r.days+' 日；僅涵蓋兩期皆填的宣傳頁。';
 for(const row of r.rows)add(body,[row.name,n(row.previous),n(row.current),delta(row.delta),delta(row.intentDelta)]);
 }catch(e){$('compareStatus').textContent=e.message;}}
const versions={previous:0,current:0};
for(const id of ['previous','current'])$(id).addEventListener('change',async()=>{const version=++versions[id];reports[id]=null;show();const file=$(id).files[0];if(!file)return;try{if(file.size>65536)throw Error('CSV 大小超過限制');const r=importFunnel(await file.text());if(version!==versions[id])return;reports[id]=r;show();}catch(e){if(version===versions[id])$('compareStatus').textContent=e.message;}});
$('useLocal').onclick=()=>{versions.current++;reports.current=null;$('current').value='';try{const raw=localStorage.getItem('fx-growth-funnel-v22');if(!raw)throw Error('沒有儲存的體驗意向報表');reports.current=fromSaved(raw);show();}catch(e){show();$('compareStatus').textContent=e.message;}};
const api='https://future-x-global-account.miaofuteam.workers.dev';
const allowed=location.origin==='https://miaofuteam-code.github.io';
$('token').disabled=$('loadAccount').disabled=!allowed;
function clearAccount(){for(const k of ['registrations','logins','referrals'])$(k).textContent='—';$('accountWeeks').replaceChildren();$('accountDays').replaceChildren();$('accountRange').textContent='';}
$('loadAccount').onclick=async()=>{clearAccount();const token=$('token').value;$('token').value='';if(!allowed||!/^[a-f0-9]{64}$/.test(token)){$('accountStatus').textContent='請輸入有效的管理員 Token';return}
 $('token').disabled=$('loadAccount').disabled=true;$('accountStatus').textContent='查詢中…';const c=new AbortController(),timer=setTimeout(()=>c.abort(),15000);
 try{const res=await fetch(api+'/admin/growth',{headers:{Authorization:'Bearer '+token},credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',redirect:'error',signal:c.signal});if(!res.ok)throw Error(res.status===401?'管理員驗證失敗':res.status===429?'請稍後再試':'新版接口未部署或服務不可用（HTTP '+res.status+'）');const r=accountGrowth(await res.json());
 const last=r.weeks.at(-1);for(const k of ['registrations','logins','referrals'])$(k).textContent=n(last[k]);for(const w of r.weeks)add($('accountWeeks'),[w.from+' – '+w.to,n(w.registrations),n(w.logins),n(w.referrals)]);for(const day of r.rows)add($('accountDays'),[day.day,n(day.registrations),n(day.logins),n(day.referrals)]);
 $('accountRange').textContent=r.from+' 至 '+r.to+' UTC';$('accountStatus').textContent='已從伺服器確認；註冊 '+(r.registrationEnabled?'開放':'關閉');
 }catch(e){clearAccount();$('accountStatus').textContent=e.message||'無法確認數據';}finally{clearTimeout(timer);$('token').disabled=$('loadAccount').disabled=false;}};
show();
