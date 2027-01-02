import {CHANNELS,validate,summarize,restore,csv} from './funnel-core.mjs';
const $=id=>document.getElementById(id), fields=[...document.querySelectorAll('[data-metric]')],key='fx-growth-funnel-v22',status=$('funnelStatus');
function raw(){const rows={};for(const f of fields){if(f.validity.badInput)throw Error('無效數值');(rows[f.dataset.channel]??={})[f.dataset.metric]=f.value;}return rows;}
const format=n=>n==null?'—':n.toFixed(1)+'%';
function render(){try{const r=validate('2000-01-01','2000-01-01',raw()),s=summarize(r.rows);$('complete').textContent=s.complete+' / 10';$('eligible').textContent=s.eligible+' / 10';$('ratio').textContent=format(s.ratio);for(const [id] of CHANNELS)document.querySelector('[data-ratio="'+id+'"]').textContent=format(s.ratios[id]);$('anomaly').textContent=s.anomalies?s.anomalies+' 個渠道意向頁瀏覽超過宣傳頁，請核對期間與路徑。':'';}catch{$('complete').textContent=$('eligible').textContent=$('ratio').textContent='—';for(const e of document.querySelectorAll('[data-ratio]'))e.textContent='—';$('anomaly').textContent='';status.textContent='請修正無效數值。';}}
function current(){return validate($('from').value,$('to').value,raw());}
function action(fn){try{fn()}catch(e){status.textContent=e.message||'操作未完成';}}
$('funnelForm').addEventListener('submit',e=>e.preventDefault());for(const f of fields)f.addEventListener('input',()=>{status.textContent='';render();});
$('save').onclick=()=>action(()=>{localStorage.setItem(key,JSON.stringify(current()));status.textContent='已儲存至此瀏覽器。';});
$('export').onclick=()=>action(()=>{const r=current(),u=URL.createObjectURL(new Blob([csv(r)],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='future-x-intent-'+r.from+'_'+r.to+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);status.textContent='已準備 CSV 下載。';});
$('reset').onclick=()=>{if(confirm('清除此瀏覽器的體驗意向報表？'))action(()=>{localStorage.removeItem(key);$('funnelForm').reset();render();status.textContent='已清除。';});};
try{const old=localStorage.getItem(key);if(old){const r=restore(old);$('from').value=r.from;$('to').value=r.to;for(const f of fields)f.value=r.rows[f.dataset.channel][f.dataset.metric]??'';status.textContent='已載入本機報表。';}}catch{status.textContent='無法讀取本機報表；可重新填寫。';}
render();
