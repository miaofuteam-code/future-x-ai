import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const base='https://miaofuteam-code.github.io/future-x-ai/';
const locales='en zh-hans zh-hant ms th id ja ko es ar'.split(' ');
const channels='tiktok facebook instagram youtube reddit product-hunt linkedin telegram xiaohongshu x'.split(' ');
const share=read('growth/share.js'), analytics=read('analytics.js');
test('10 reciprocal indexed locales and sitemap',()=>{
 for(const l of locales){
   const path='growth/'+l+'.html', h=read(path);
   assert.ok(h.includes('href="'+base+path+'"'));
   assert.equal((h.match(/rel="alternate" hreflang=/g)||[]).length,11);
   for(const other of locales)assert.ok(h.includes('href="'+base+'growth/'+other+'.html"'));
   assert.ok(h.includes('class="orb"')&&h.includes('href="../index.html"'));
   assert.ok(!h.includes('undefined')&&!h.includes('noindex'));
   assert.ok(read('sitemap.xml').includes('<loc>'+base+path+'</loc>'));
 }
 assert.ok(read('growth/ar.html').includes('dir="rtl"'));
});
test('10 stable campaign paths and hub',()=>{
 const hub=read('campaign/index.html');
 for(const ch of channels){
  const h=read('campaign/'+ch+'.html'),url=base+'campaign/'+ch+'.html';
  assert.ok(h.includes('noindex,follow')&&h.includes('value="'+url+'"'));
  assert.ok(hub.includes('value="'+url+'"')&&hub.includes('href="./'+ch+'.html"'));
  assert.ok(!read('sitemap.xml').includes(url));
 }
 assert.ok(read('global.html').includes('href="./campaign/index.html"'));
 assert.ok(read('global.html').includes('class="orb"'));
});
function mockShare({native,clipboard}={}){
 const button=()=>({addEventListener(_,f){this.click=f}});
 const s=button(), c=button(), field={value:base+'campaign/tiktok.html',focus(){this.focused=true},select(){this.selected=true}}, status={dataset:{manual:'Manual copy'}};
 const box={querySelector(k){return {'[data-share]':s,'[data-copy]':c,'[data-link]':field,'[data-result]':status}[k]}};
 vm.runInNewContext(share,{document:{querySelectorAll:()=>[box]},navigator:{share:native,clipboard}});
 return {s,c,field,status};
}
test('native share, clipboard fallback, manual fallback and cancel',async()=>{
 let got;let m=mockShare({native:async x=>{got=x}});await m.s.click();assert.equal(got.url,m.field.value);
 m=mockShare({clipboard:{writeText:async x=>{got=x}}});await m.s.click();assert.equal(got,m.field.value);
 m=mockShare({clipboard:{writeText:async()=>{throw Error()}}});await m.c.click();assert.equal(m.status.textContent,'Manual copy');assert.ok(m.field.selected);
 m=mockShare({native:async()=>{throw {name:'AbortError'}},clipboard:{writeText:async()=>{throw Error('unexpected fallback')}}});await m.s.click();assert.ok(!m.field.selected);
});
function mockAnalytics(path,{pref='',search='',hash='',privacy=false,referrer=''}={}){
 let inserted=0,stored=pref;const status={},allow={},deny={};
 vm.runInNewContext(analytics,{URL,location:{origin:'https://miaofuteam-code.github.io',pathname:path,search,hash,reload(){}},navigator:{globalPrivacyControl:privacy},window:{FX_WEB_ANALYTICS_TOKEN:'0123456789abcdef0123456789abcdef'},localStorage:{getItem:()=>stored,setItem:(_,v)=>stored=v},document:{documentElement:{lang:'en'},getElementById:id=>({'fxAnalyticsStatus':status,'fxAnalyticsAllow':allow,'fxAnalyticsDeny':deny}[id]),referrer,createElement:()=>({dataset:{}}),body:{appendChild(){inserted++}}}});
 return {get inserted(){return inserted},allow,deny};
}
test('consent and privacy gates for every campaign and locale',()=>{
 for(const path of [...locales.map(l=>'growth/'+l+'.html'),...channels.map(c=>'campaign/'+c+'.html'),...channels.map(c=>'campaign/launch-'+c+'.html')]){
 const p='/future-x-ai/'+path;
 let m=mockAnalytics(p);assert.equal(m.inserted,0);m.deny.onclick();assert.equal(m.inserted,0);m.allow.onclick();assert.equal(m.inserted,1);
 for(const options of [{search:'?private=1'},{hash:'#private'},{privacy:true},{referrer:'https://example.com/?private=1'}]){
 m=mockAnalytics(p,{pref:'yes',...options});assert.equal(m.inserted,0);assert.equal(m.allow.disabled,true);
 }
 }
 assert.equal(mockAnalytics('/future-x-ai/global-admin.html',{pref:'yes'}).inserted,0);
});

test('canonical workspace and public discovery sitemap',()=>{
 const h=read('index.html'),s=read('sitemap.xml');
 assert.ok(h.includes('rel="canonical" href="'+base+'"'));
 assert.ok(h.includes('name="google-site-verification"'));
 assert.ok(h.includes('name="description"'));
 assert.ok(s.includes('<loc>'+base+'</loc>'));
 const urls=[...s.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
 assert.equal(urls.length,12);assert.equal(new Set(urls).size,12);
 assert.ok(urls.every(u=>u.startsWith(base)&&!/[?#]/.test(u)));
 assert.ok(!urls.includes(base+'index.html'));
});
