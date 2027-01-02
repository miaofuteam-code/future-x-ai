import {CHANNELS,count,validate,summarize,csv,restore} from "./report-core.mjs";
const $=id=>document.getElementById(id),fields=[...document.querySelectorAll("[data-channel]")],key="fx-growth-report-v21";
const status=$("reportStatus"),raw=()=>Object.fromEntries(fields.map(x=>[x.dataset.channel,x.value]));
const fmt=n=>new Intl.NumberFormat("en-MY").format(n);
function render(){try{const vals=Object.fromEntries(fields.map(x=>{if(x.validity.badInput)throw Error("無效數值");return [x.dataset.channel,count(x.value)]})),s=summarize(vals);$("coverage").textContent=s.known+" / 10";$("total").textContent=s.total===null?"—":fmt(s.total);$("top").textContent=s.top.join("、")||"—";for(const [id] of CHANNELS){const n=s.shares[id],el=document.querySelector('[data-share="'+id+'"]'),m=document.querySelector('[data-meter="'+id+'"]');el.textContent=n==null?"—":n.toFixed(1)+"%";m.hidden=n==null;m.value=n??0;}}catch{ $("coverage").textContent=$("total").textContent=$("top").textContent="—";for(const e of document.querySelectorAll("[data-share]"))e.textContent="—";for(const m of document.querySelectorAll("[data-meter]"))m.hidden=true;status.textContent="請修正無效數值。";}}
function current(){if(fields.some(x=>x.validity.badInput))throw Error("請修正無效數值");return validate($("from").value,$("to").value,raw());}
function action(fn){try{fn()}catch(e){status.textContent=e.message||"操作未完成";}}
$("reportForm").addEventListener("submit",e=>e.preventDefault());for(const f of fields)f.addEventListener("input",()=>{status.textContent="";render()});
$("saveReport").onclick=()=>action(()=>{const report=current();localStorage.setItem(key,JSON.stringify(report));status.textContent="已儲存至此瀏覽器。";});
$("exportReport").onclick=()=>action(()=>{const r=current(),url=URL.createObjectURL(new Blob([csv(r)],{type:"text/csv;charset=utf-8"})),a=document.createElement("a");a.href=url;a.download="future-x-growth-"+r.from+"_"+r.to+".csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status.textContent="已準備 CSV 下載。";});
$("resetReport").onclick=()=>{if(!confirm("清除此瀏覽器的報表及未儲存數字？"))return;action(()=>{localStorage.removeItem(key);$("reportForm").reset();render();status.textContent="已清除。";});};
try{const old=localStorage.getItem(key);if(old){const r=restore(old);$("from").value=r.from;$("to").value=r.to;for(const f of fields)f.value=r.values[f.dataset.channel]??"";status.textContent="已載入此瀏覽器儲存的報表。";}}catch{status.textContent="無法讀取本機報表；可重新填寫。";}
render();
