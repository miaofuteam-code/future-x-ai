import {CHANNELS,validate as funnelValidate,restore as funnelRestore} from './funnel-core.mjs';
import {isoDate} from './report-core.mjs';
export {CHANNELS};
const DAY=86400000, ms=d=>Date.parse(d+'T00:00:00Z'), date=n=>new Date(n).toISOString().slice(0,10);
export function parseCsv(text){
 if(typeof text!=='string'||text.length>65536)throw Error('CSV 大小超過限制');
 const out=[];let row=[],v='',quote=false,closed=false;
 text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){const c=text[i];if(quote){if(c==='"'){if(text[i+1]==='"'){v+='"';i++;}else{quote=false;closed=true}}else{v+=c}continue;}
 if(c==='"'&&!v&&!closed){quote=true;continue}
 if(c===','||c==='\n'||c==='\r'){row.push(v);v='';closed=false;if(c!==','){if(c==='\r'&&text[i+1]==='\n')i++;out.push(row);row=[];}continue;}
 if(c==='"'||closed)throw Error('CSV 格式錯誤');v+=c;
 }
 if(quote)throw Error('CSV 引號未關閉');if(v||row.length||closed){row.push(v);out.push(row)}return out;
}
const header=['period_start','period_end','channel','landing_path','intent_path','landing_page_views','intent_page_views','page_view_ratio_percent','status'];
export function importFunnel(text){
 const [h,...rows]=parseCsv(text);if(!h||h.length!==header.length||!header.every((a,i)=>a===h[i])||rows.length!==10)throw Error('請使用體驗意向報表匯出的完整 CSV');
 const [from,to]=rows[0];const values={};
 for(const r of rows){const [a,b,name,landing,intent,lv,iv]=r;const pair=CHANNELS.find(([id,n])=>n===name&&landing==='/future-x-ai/campaign/'+id+'.html'&&intent==='/future-x-ai/campaign/launch-'+id+'.html');
 if(r.length!==9||a!==from||b!==to||!pair||Object.hasOwn(values,pair[0]))throw Error('CSV 日期、渠道或路徑不一致');
 values[pair[0]]={landing:lv,intent:iv};}
 return funnelValidate(from,to,values);
}
export function compare(previous,current){
 if(!previous||!current)return null;
 const days=r=>(ms(r.to)-ms(r.from))/DAY+1;
 if(days(previous)!==days(current)||previous.to>=current.from)throw Error('請使用天數相同且互不重疊的期間，較早期間在左');
 const rows=CHANNELS.map(([id,name])=>{const a=previous.rows[id],b=current.rows[id];return {id,name,previous:a.landing,current:b.landing,delta:a.landing==null||b.landing==null?null:b.landing-a.landing,previousIntent:a.intent,currentIntent:b.intent,intentDelta:a.intent==null||b.intent==null?null:b.intent-a.intent}});
 const matched=rows.filter(r=>r.delta!==null),sum=(list,k)=>list.reduce((a,r)=>a+r[k],0);
 return {days:days(current),rows,matched:matched.length,delta:matched.length?sum(matched,'delta'):null};
}
export function fromSaved(raw){return funnelRestore(raw)}
const valid=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e12;
export function accountGrowth(d){
 if(!d||d.version!==1||d.timezone!=='UTC'||typeof d.registrationEnabled!=='boolean'||!isoDate(d.from)||!isoDate(d.to)||!Array.isArray(d.daily)||d.daily.length!==28||ms(d.to)-ms(d.from)!==27*DAY)throw Error('伺服器統計格式未確認');
 const rows=d.daily.map((r,i)=>{if(r.day!==date(ms(d.from)+i*DAY)||!['registrations','logins','referrals'].every(k=>valid(r[k])))throw Error('伺服器統計格式未確認');return {day:r.day,registrations:r.registrations,logins:r.logins,referrals:r.referrals}});
 const weeks=Array.from({length:4},(_,i)=>{const week=rows.slice(i*7,i*7+7);return {from:week[0].day,to:week[6].day,...Object.fromEntries(['registrations','logins','referrals'].map(k=>[k,week.reduce((s,r)=>s+r[k],0)]))}});
 return {rows,weeks,registrationEnabled:d.registrationEnabled,from:d.from,to:d.to};
}

export function cloudflareTraffic(payload){
 if(!payload||payload.version!==1||payload.source!=='cloudflare-rum'||payload.timezone!=='UTC')throw Error('無法確認 Cloudflare 統計格式');
 const {previous,current}=payload;const a=funnelRestore(JSON.stringify(previous)),b=funnelRestore(JSON.stringify(current));
 const c=compare(a,b);if(c.days!==7||ms(b.from)-ms(a.to)!==DAY)throw Error('Cloudflare 統計期間不一致');
 return {previous:a,current:b};
}
