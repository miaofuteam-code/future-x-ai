import {CHANNELS,count,isoDate} from './report-core.mjs';
export {CHANNELS};
export function validate(from,to,raw){
 if(!isoDate(from)||!isoDate(to)||from>to)throw Error('請輸入有效的統計期間');
 const rows=Object.fromEntries(CHANNELS.map(([id])=>[id,{landing:count(raw[id]?.landing??''),intent:count(raw[id]?.intent??'')}]));
 return {from,to,rows};
}
export function summarize(rows){
 const ratios={},paired=[];let complete=0,anomalies=0;
 for(const [id] of CHANNELS){
  const {landing:l,intent:i}=rows[id]||{};
  if(l!=null&&i!=null){complete++;if(i>l)anomalies++;if(l>0)paired.push([l,i]);}
  ratios[id]=l>0&&i!=null?i/l*100:null;
 }
 const landing=paired.reduce((a,r)=>a+r[0],0),intent=paired.reduce((a,r)=>a+r[1],0);
 return {complete,eligible:paired.length,landing:paired.length?landing:null,intent:paired.length?intent:null,ratio:landing?intent/landing*100:null,ratios,anomalies};
}
export function restore(raw){
 const r=JSON.parse(raw);if(!r||!r.rows)throw Error('Invalid saved report');
 const values={};for(const [id] of CHANNELS){const v=r.rows[id];if(!v)throw Error('Invalid saved row');values[id]={};for(const k of ['landing','intent']){if(v[k]===null)values[id][k]='';else if(Number.isSafeInteger(v[k])&&v[k]>=0&&v[k]<=1e9)values[id][k]=String(v[k]);else throw Error('Invalid count');}}
 return validate(r.from,r.to,values);
}
export function csv(r){
 const s=summarize(r.rows),rows=[['period_start','period_end','channel','landing_path','intent_path','landing_page_views','intent_page_views','page_view_ratio_percent','status']];
 for(const [id,name] of CHANNELS){const {landing,intent}=r.rows[id];rows.push([r.from,r.to,name,'/future-x-ai/campaign/'+id+'.html','/future-x-ai/campaign/launch-'+id+'.html',landing??'',intent??'',s.ratios[id]?.toFixed(2)??'',landing==null||intent==null?'unknown':landing===0?'zero denominator':intent>landing?'above 100%':'entered']);}
 return '\uFEFF'+rows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n';
}
