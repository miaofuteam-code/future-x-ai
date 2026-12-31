const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const test = require('node:test');
const source = fs.readFileSync(require('node:path').join(__dirname,'../analytics.js'),'utf8');
const token='a'.repeat(32);
function run({configured=token, page='/future-x-ai/global.html', query='', hash='', initial='', gpc=false, dnt='', referrer='', origin='https://miaofuteam-code.github.io'}={}) {
 const elements=Object.fromEntries(['fxAnalyticsStatus','fxAnalyticsAllow','fxAnalyticsDeny'].map(k=>[k,{}]));
 let stored=initial, reloads=0; const loaded=[];
 const location={origin,pathname:page,search:query,hash,reload(){reloads++}};
 const document={documentElement:{lang:'en'},referrer,getElementById:k=>elements[k],createElement:()=>({dataset:{}}),body:{appendChild:s=>loaded.push(s)}};
 const sandbox={window:{FX_WEB_ANALYTICS_TOKEN:configured},document,location,navigator:{globalPrivacyControl:gpc,doNotTrack:dnt},localStorage:{getItem:()=>stored,setItem:(k,v)=>{stored=v}},URL};
 vm.runInNewContext(source,sandbox);
 return {elements,loaded,stored:()=>stored,reloads:()=>reloads};
}
test('missing token makes no network request',()=>{const x=run({configured:''}); assert.equal(x.loaded.length,0); assert.equal(x.elements.fxAnalyticsAllow.disabled,true)});
test('consent is off by default; opt in adds one official beacon; opting out reloads',()=>{const x=run(); assert.equal(x.loaded.length,0); x.elements.fxAnalyticsAllow.onclick(); assert.equal(x.loaded.length,1); assert.equal(x.loaded[0].type,'module'); assert.equal(x.loaded[0].src,'https://static.cloudflareinsights.com/beacon.min.js'); assert.equal(JSON.parse(x.loaded[0].dataset.cfBeacon).token,token); x.elements.fxAnalyticsAllow.onclick(); assert.equal(x.loaded.length,1); x.elements.fxAnalyticsDeny.onclick(); assert.equal(x.stored(),'no'); assert.equal(x.reloads(),1)});
test('saved consent permits a clean workspace page',()=>{assert.equal(run({page:'/future-x-ai/index.html',initial:'yes'}).loaded.length,1)});
test('private URL, referrer, GPC, DNT, admin page and wrong origin skip analytics',()=>{for(const opts of [{query:'?ref=invite'},{hash:'#private'},{referrer:'https://example.org/?q=private'},{gpc:true},{dnt:'1'},{page:'/future-x-ai/global-admin.html'},{origin:'https://other.example'}])assert.equal(run({...opts,initial:'yes'}).loaded.length,0)});
test('saved opt-out remains off',()=>assert.equal(run({initial:'no'}).loaded.length,0));

test('all ten campaign paths use the same opt-in rules',()=>{for(const slug of ["tiktok","facebook","instagram","youtube","reddit","product-hunt","linkedin","telegram","xiaohongshu","x"]){const page='/future-x-ai/campaign/'+slug+'.html';assert.equal(run({page}).loaded.length,0);assert.equal(run({page,initial:'yes'}).loaded.length,1);assert.equal(run({page,initial:'yes',query:'?private=test'}).loaded.length,0)}assert.equal(run({page:'/future-x-ai/campaign/unknown.html',initial:'yes'}).loaded.length,0)});
