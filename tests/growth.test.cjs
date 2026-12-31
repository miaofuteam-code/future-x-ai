const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const vm=require('node:vm');const {URL}=require('node:url');const test=require('node:test');const root=path.join(__dirname,'..');
const platforms=["tiktok","facebook","instagram","youtube","reddit","product-hunt","linkedin","telegram","xiaohongshu","x"];
const source=fs.readFileSync(path.join(root,'growth.js'),'utf8');
function setup(){
 const ids=['growthPlatform','growthLanguage','growthLink','growthMessage','growthPreview','growthStatus','growthCopyLink','growthCopyText'];
 const els=Object.fromEntries(ids.map(id=>[id,{value:'',focus(){},select(){}}]));
 els.growthPlatform.value='tiktok';els.growthLanguage.value='zh';let copied='';
 vm.runInNewContext(source,{document:{getElementById:id=>els[id]},navigator:{clipboard:{async writeText(v){copied=v}}}});
 return {els,copied:()=>copied};
}
test('each campaign link maps to a real public landing page and contains no query or fragment',()=>{
 const x=setup();for(const p of platforms){x.els.growthPlatform.value=p;x.els.growthPlatform.onchange();const url=new URL(x.els.growthLink.value);assert.equal(url.pathname,'/future-x-ai/campaign/'+p+'.html');assert.equal(url.search,'');assert.equal(url.hash,'');const html=fs.readFileSync(path.join(root,'campaign',p+'.html'),'utf8');assert(html.includes('../index.html'));assert(html.includes('../analytics-config.js?v=3'));assert(html.includes('id="fxAnalyticsAllow"'));assert(html.includes('id="fxAnalyticsDeny"'));assert(html.includes('noindex,follow'));assert.equal(x.els.growthPreview.href,url.href)}
});
test('all three messages contain the selected clean URL; text copy is exact',async()=>{const x=setup();x.els.growthPlatform.value='linkedin';for(const language of ['zh','en','ms']){x.els.growthLanguage.value=language;x.els.growthLanguage.onchange();assert(x.els.growthMessage.value.includes(x.els.growthLink.value))}await x.els.growthCopyText.onclick();assert.equal(x.copied(),x.els.growthMessage.value);await x.els.growthCopyLink.onclick();assert.equal(x.copied(),x.els.growthLink.value)});
test('unknown campaign names never enter generated link',()=>{const x=setup();x.els.growthPlatform.value='../admin?token=private';x.els.growthPlatform.onchange();assert.equal(x.els.growthLink.value,'https://miaofuteam-code.github.io/future-x-ai/campaign/tiktok.html')});
