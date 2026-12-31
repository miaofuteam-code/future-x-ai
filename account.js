(() => {
  'use strict';
  const ACCOUNT = 'https://future-x-global-account.miaofuteam.workers.dev';
  const CORE = 'https://future-x-ai-core.miaofuteam.workers.dev';
  const get = id => document.getElementById(id);
  const copy = {
    title: ['Services & account','服務狀態與帳戶','服务状态与账户'],
    ai: ['AI connection','AI 連線','AI 连接'],
    db: ['Account database','帳戶資料庫','账户数据库'],
    access: ['Sign-in & registration','登入與註冊','登录与注册'],
    online: ['Online','已連線','已连接'],
    available: ['Available','已開放','已开放'],
    closed: ['Closed','未開放','未开放'],
    unknown: ['Unverified','未能確認','未能确认'],
    checking: ['Checking…','檢查中…','检查中…'],
    paused: ['Sign-in and registration are closed. You can still use the workspace as a guest.','登入與註冊尚未開放。你可以直接以訪客身分使用工作台。','登录与注册尚未开放。你可以直接以访客身份使用工作台。'],
    offline: ['Account access could not be verified. Try again or continue as a guest.','無法確認帳戶服務，請重試或以訪客身分繼續。','无法确认账户服务，请重试或以访客身份继续。'],
    guest: ['Open workspace','進入工作台','进入工作台'],
    refresh: ['Check again','重新檢查','重新检查'],
    note: ['Local time · Checks connectivity only. No AI request is generated.','本機時間 · 僅檢查連線，不呼叫 AI 模型。','本机时间 · 仅检查连接，不调用 AI 模型。'],
    user: ['Username (4–32 letters A–Z, digits or _)','帳號（4–32 個英文字母、數字或底線）','账号（4–32 个英文字母、数字或下划线）'],
    pass: ['Password (12–128 characters)','密碼（12–128 字元）','密码（12–128 个字符）'],
    invite: ['Invitation code (optional)','邀請碼（選填）','邀请码（选填）'],
    login: ['Sign in','登入','登录'], register: ['Register','註冊','注册'],
    copy: ['Copy invitation','複製邀請連結','复制邀请链接'],
    copied: ['Invitation copied','已複製邀請連結','已复制邀请链接'],
    logout: ['Sign out','登出','退出登录'],
    signed: ['Signed in on this page','已在此頁登入','已在此页登录'],
    referrals: ['Referrals','成功邀請','成功邀请'],
    expired: ['Session ended. Please sign in again.','連線已到期，請重新登入。','会话已过期，请重新登录。'],
    failed: ['Request failed. Check your details and try again.','操作失敗，請檢查資料後再試。','操作失败，请检查资料后再试。'],
    limited: ['Too many requests. Try again in a minute.','操作太頻繁，請稍後再試。','操作太频繁，请稍后再试。'],
    local: ['Signed out locally. Server sign-out was not confirmed.','已在本機登出，伺服器未確認。','已在本机退出，服务器未确认。']
  };
  const t = key => copy[key][({'zh-Hant':1,'zh-Hans':2})[get('lang').value] || 0];
  let ai='checking', db='checking', access='checking', status='checking', busy=false;
  let session=null, expiry, checked=null, referralChecked=null, referralState='';
  const form=get('accountForm');
  function render(){
    document.querySelectorAll('[data-fx]').forEach(el => el.textContent=t(el.dataset.fx));
    for(const [id,key] of [['coreState',ai],['dbState',db],['accessState',access]]){
      get(id).textContent=t(key);
      get(id).dataset.tone=['online','available'].includes(key)?'ok':key==='checking'?'wait':'hold';
    }
    get('accountStatus').textContent=t(status);
    get('checkedAt').textContent=checked ? checked.toLocaleTimeString(get('lang').value)+' ·' : '';
    form.hidden=!!session || access!=='available';
    get('accountFields').disabled=form.hidden || busy;
    get('accountMember').hidden=!session;
    get('accountRefresh').disabled=busy;
    get('accountLogout').disabled=busy;
    get('accountShare').disabled=busy;
    get('accountProfile').textContent=session ? session.username+
      (Number.isSafeInteger(session.referrals)?' · '+t('referrals')+' '+session.referrals:'') : '';
    renderReferral();
    renderRanking();
    renderAchievements();
    renderTier();
    renderPoints();
    renderDashboard();
  }
  function referralLink(){const url=new URL(location.pathname,location.origin);url.searchParams.set('ref',session.invite);url.hash='account';return url.href}
  function renderReferral(){
    const link=get('fxMemberLink');if(!link)return;
    const zh=get('lang').value;
    const w=zh==='zh-Hant'?['個人推薦中心','專屬邀請連結','分享個人邀請','成功推薦：','推薦人數尚未確認','請手動複製連結']:zh==='zh-Hans'?['个人推荐中心','专属邀请链接','分享个人邀请','成功推荐：','推荐人数尚未确认','请手动复制链接']:['Personal referral center','Personal invitation link','Share personal invitation','Verified referrals: ','Referral count not verified','Copy the link manually'];
    get('fxMemberTitle').textContent=w[0];get('fxMemberLabel').textContent=w[1];get('fxMemberNative').textContent=w[2];
    link.value=session?referralLink():'';
    get('fxMemberCount').textContent=session&&Number.isSafeInteger(session.referrals)&&session.referrals>=0?w[3]+session.referrals:w[4];
    get('fxMemberNative').disabled=!session||busy;
    const refreshButton=get('fxMemberRefresh');
    if(refreshButton){
      const labels=zh==='zh-Hant'?['更新推薦數據','最後確認：','尚未確認','更新失敗，顯示上次確認數據','更新中…']:zh==='zh-Hans'?['更新推荐数据','最后确认：','尚未确认','更新失败，显示上次确认数据','更新中…']:['Refresh referral data','Last verified: ','Not verified yet','Refresh failed; showing last verified data','Refreshing…'];
      refreshButton.textContent=labels[0];refreshButton.disabled=!session||busy;
      refreshButton.onclick=refreshReferrals;
      get('fxMemberChecked').textContent=(referralState==='loading'?labels[4]:referralState==='error'?labels[3]+' · ':'')+(referralChecked?labels[1]+referralChecked.toLocaleString(zh):labels[2]);
    }
    get('fxMemberStatus').textContent='';
    get('fxMemberNative').onclick=async()=>{if(!session||busy)return;const url=referralLink();try{if(navigator.share)await navigator.share({title:'FUTURE X AI',url});else{await navigator.clipboard.writeText(url);get('fxMemberStatus').textContent=t('copied')}}catch(e){if(e.name!=='AbortError'){link.focus();link.select();get('fxMemberStatus').textContent=w[5]}}};
  }
  let ranking=null, rankingState='';
  function renderRanking(){
    const button=get('fxRankLoad');if(!button)return;
    const zh=get('lang').value;
    const w=zh==='zh-Hant'?['匿名推薦排行榜','查詢排名','我的排名：','尚未排名','暫無排名資料','查詢失敗或服務未開放','查詢中…','推薦人數：']:zh==='zh-Hans'?['匿名推荐排行榜','查询排名','我的排名：','尚未排名','暂无排名数据','查询失败或服务未开放','查询中…','推荐人数：']:['Anonymous referral ranking','Load ranking','My rank: ','Not ranked','No ranking data yet','Ranking unavailable','Loading…','Referrals: '];
    get('fxRankTitle').textContent=w[0];button.textContent=w[1];button.disabled=!session||busy;button.onclick=loadRanking;
    get('fxRankStatus').textContent=rankingState==='loading'?w[6]:rankingState==='error'?w[5]:ranking?w[2]+(ranking.myRank??w[3]):w[4];
    const list=get('fxRankList');list.replaceChildren();
    if(session&&ranking&&rankingState==='')ranking.top.forEach((row,i)=>{const li=document.createElement('li');li.textContent=w[7]+row.referrals;list.appendChild(li)});
  }
  function renderDashboard(){
    const root=get('fxDashboard');if(!root)return;
    const lang=get('lang').value,l=lang==='zh-Hant'?1:lang==='zh-Hans'?2:0;
    const labels=[['Member dashboard','智能會員控制台','智能会员控制台'],['Verified referrals','確認推薦','确认推荐'],['Growth points','成長積分','成长积分'],['Membership tier','會員等級','会员等级'],['Global rank','全球排名','全球排名'],['Last verified snapshot; refresh below.','上次確認的資料，請於下方更新。','上次确认的数据，请于下方更新。']];
    ['fxDashTitle','fxDashRefLabel','fxDashPointsLabel','fxDashTierLabel','fxDashRankLabel','fxDashNote'].forEach((id,i)=>get(id).textContent=labels[i][l]);
    const n=session&&referralChecked&&Number.isSafeInteger(session.referrals)&&session.referrals>=0?session.referrals:null;
    get('fxDashRef').textContent=n===null?'—':n.toLocaleString(lang);
    get('fxDashPoints').textContent=session?get('fxPointsValue').textContent:'—';
    get('fxDashTier').textContent=session?get('fxTierName').textContent:'—';
    get('fxDashRank').textContent=session&&ranking&&rankingState===''&&ranking.myRank!==null?String(ranking.myRank):'—';
  }
  function renderPoints(){
    const panel=get('fxPointsValue');if(!panel)return;
    const lang=get('lang').value,l=lang==='zh-Hant'?1:lang==='zh-Hans'?2:0;
    const labels=[['X Points · Growth score','X Points · 成長積分','X Points · 成长积分'],['100 points per verified referral','每次確認推薦計 100 積分','每次确认推荐计 100 积分'],['Awaiting verified data','等待確認數據','等待确认数据'],['Calculated from last verified referral count. No cash value, transfer or redemption.','依上次確認推薦人數計算，無現金價值，不可轉讓或兌換。','依上次确认推荐人数计算，无现金价值，不可转让或兑换。']];
    const n=session&&referralChecked&&Number.isSafeInteger(session.referrals)&&session.referrals>=0&&Number.isSafeInteger(session.referrals*100)?session.referrals:null;
    get('fxPointsTitle').textContent=labels[0][l];panel.textContent=n===null?'—':(n*100).toLocaleString(lang);
    get('fxPointsRule').textContent=n===null?labels[2][l]:labels[1][l];get('fxPointsNote').textContent=labels[3][l];
  }
  function renderTier(){
    const panel=get('fxTierName');if(!panel)return;
    const lang=get('lang').value,l=lang==='zh-Hant'?1:lang==='zh-Hans'?2:0;
    const tiers=[[0,'🥉','BRONZE','青銅','青铜'],[5,'🥈','SILVER','白銀','白银'],[20,'🥇','GOLD','黃金','黄金'],[50,'💎','DIAMOND','鑽石','钻石'],[100,'👑','LEGEND','傳奇','传奇']];
    const labels=[['Referral membership tier','推薦會員等級','推荐会员等级'],['Awaiting verified data','等待確認數據','等待确认数据'],['Referrals to next tier: ','距離下一級還需推薦：','距离下一级还需推荐：'],['Highest tier reached','已達最高等級','已达最高等级'],['Recognition only; no paid benefits or cash value.','僅為榮譽等級，無付費權益或現金價值。','仅为荣誉等级，无付费权益或现金价值。'],['Last verified data','上次確認數據','上次确认数据']];
    const n=session&&referralChecked&&Number.isSafeInteger(session.referrals)&&session.referrals>=0?session.referrals:null;
    get('fxTierTitle').textContent=labels[0][l];get('fxTierNote').textContent=labels[4][l];
    const progress=get('fxTierProgress');progress.hidden=n===null;
    if(n===null){panel.textContent='—';get('fxTierNext').textContent=labels[1][l];progress.value=0;return}
    let i=0;while(i+1<tiers.length&&n>=tiers[i+1][0])i++;
    const tier=tiers[i],next=tiers[i+1];panel.textContent=tier[1]+' '+tier[2+l];
    get('fxTierNext').textContent=(next?labels[2][l]+(next[0]-n):labels[3][l])+' · '+labels[5][l];
    progress.max=next?next[0]-tier[0]:1;progress.value=next?n-tier[0]:1;
  }
  function renderAchievements(){
    const list=get('fxAchievementList');if(!list)return;
    const lang=get('lang').value, l=lang==='zh-Hant'?1:lang==='zh-Hans'?2:0;
    const labels=[['Referral achievements','推薦成就','推荐成就'],['Awaiting verified data','等待已確認數據','等待已确认数据'],['Next milestone: ','下一里程碑：','下一里程碑：'],['All milestones reached','已達成全部里程碑','已达成全部里程碑'],['Unlocked','已解鎖','已解锁'],['Locked','未解鎖','未解锁']];
    const milestones=[[1,'🌱',['First referral','首次推薦','首次推荐']],[5,'🥈',['Connector','白銀推廣者','白银推广者']],[20,'🥇',['Ambassador','黃金大使','黄金大使']],[50,'💎',['Diamond','鑽石大使','钻石大使']],[100,'👑',['Legend','傳奇大使','传奇大使']]];
    const n=session&&referralChecked&&Number.isSafeInteger(session.referrals)&&session.referrals>=0?session.referrals:null;
    get('fxAchievementTitle').textContent=labels[0][l];list.replaceChildren();
    const next=n===null?null:milestones.find(m=>m[0]>n);
    const progress=get('fxAchievementProgress');progress.hidden=n===null;progress.max=next?next[0]:100;progress.value=n===null?0:Math.min(n,progress.max);
    get('fxAchievementStatus').textContent=n===null?labels[1][l]:next?labels[2][l]+n+' / '+next[0]:labels[3][l];
    milestones.forEach(([threshold,icon,names])=>{const li=document.createElement('li');li.textContent=icon+' '+names[l]+' · '+threshold+' · '+(n===null?labels[1][l]:labels[n>=threshold?4:5][l]);list.appendChild(li)});
  }
  async function loadRanking(){
    if(!session||busy)return;
    const current=session;busy=true;ranking=null;rankingState='loading';render();
    try{
      const d=await request(ACCOUNT+'/referral-ranking',null,current.token);
      if(session!==current)return;
      const valid=n=>Number.isSafeInteger(n)&&n>=0;
      if(!valid(d.myReferrals)||!(d.myRank===null||(valid(d.myRank)&&d.myRank>0))||!Array.isArray(d.top)||d.top.length>10||!d.top.every(x=>valid(x.referrals)&&x.referrals>0))throw Error('Invalid ranking');
      ranking=d;rankingState='';
    }catch(e){if(session===current){if(e.status===401){forget();status='expired'}else rankingState='error'}}
    finally{busy=false;render()}
  }
  async function refreshReferrals(){
    if(!session||busy)return;
    const current=session;
    busy=true;referralState='loading';render();
    try{
      const me=await request(ACCOUNT+'/me',null,current.token);
      if(session!==current)return;
      if(!Number.isSafeInteger(me.referrals)||me.referrals<0)throw Error('Invalid referral count');
      session.referrals=me.referrals;referralChecked=new Date();referralState='';
    }catch(e){if(session===current){if(e.status===401){forget();status='expired'}else referralState='error'}}
    finally{busy=false;render()}
  }
  async function request(url,body,token){
    const c=new AbortController(), timer=setTimeout(()=>c.abort(),15000);
    try{
      const headers={};
      if(token) headers.Authorization='Bearer '+token;
      if(body) headers['Content-Type']='application/json';
      const r=await fetch(url,{headers,method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,
        credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:c.signal});
      if(!r.ok) throw Object.assign(new Error('Request failed'),{status:r.status});
      return await r.json();
    } finally { clearTimeout(timer); }
  }
  function forget(){
    clearTimeout(expiry);
    session=null;
    ranking=null;rankingState='';
    referralChecked=null;referralState='';
    form.reset();
  }
  async function refresh(){
    if(busy) return;
    busy=true;
    checked=null;
    get('accountPass').value='';
    ai=db=access=status='checking';
    render();
    await Promise.all([
      request(CORE+'/').then(d=>{
        ai=d?.status==='online' && d.engine==='Cloudflare Workers AI' ? 'online':'unknown';
      }).catch(()=>ai='unknown').finally(render),
      request(ACCOUNT+'/health').then(d=>{
        db=d?.database===true?'online':'unknown';
        if(db==='online' && d.registrationEnabled===false) access='closed';
        else if(db==='online' && d.ready===true && d.registrationEnabled===true) access='available';
        else access='unknown';
      }).catch(()=>db=access='unknown').finally(render)
    ]);
    if(access==='closed') forget();
    status=access==='available'?(session?'signed':'login'):access==='closed'?'paused':'offline';
    checked=new Date();
    busy=false;
    render();
  }
  async function auth(path){
    if(busy || session || access!=='available' || !form.reportValidity()) return;
    const payload={username:get('accountUser').value,password:get('accountPass').value};
    if(path==='/register') payload.invite=get('accountInvite').value.trim();
    get('accountPass').value='';
    busy=true;
    status='checking';
    render();
    try{
      const data=await request(ACCOUNT+path,payload);
      if(!/^[a-f0-9]{64}$/.test(data.token) || !/^[a-f0-9]{24}$/.test(data.invite) ||
        data.username!==payload.username.toLowerCase()) throw Error('Unexpected response');
      session=data;
      delete session.referrals;
      referralChecked=null;referralState='';
      form.reset();
      expiry=setTimeout(()=>{forget();status='expired';render()},86400000);
      status='signed';
      try {
        const me=await request(ACCOUNT+'/me',null,data.token);
        if(!Number.isSafeInteger(me.referrals)||me.referrals<0)throw Error('Invalid referral count');
        session.referrals=me.referrals;referralChecked=new Date();
      } catch(e) {
        if(e.status===401){forget();status='expired'}else referralState='error';
      }
    } catch(e){ status=e.status===429?'limited':'failed'; }
    finally {busy=false;render()}
  }
  get('lang').addEventListener('change',render);
  get('accountRefresh').onclick=refresh;
  form.onsubmit=e=>{e.preventDefault();auth('/login')};
  get('accountRegister').onclick=()=>auth('/register');
  get('accountShare').onclick=async()=>{
    if(!session || busy) return;
    const url=new URL(location.pathname,location.origin);
    url.searchParams.set('ref',session.invite);
    url.hash='account';
    try{await navigator.clipboard.writeText(url.href);status='copied'}catch{status='failed'}
    render();
  };
  get('accountLogout').onclick=async()=>{
    if(!session || busy) return;
    const token=session.token;
    forget();
    busy=true;
    status='checking';
    render();
    try{
      const result=await request(ACCOUNT+'/logout',{},token);
      status=result?.ok===true?'login':'local';
    }catch(e){status=e.status===401?'expired':'local'}
    finally{busy=false;render()}
  };
  const ref=new URLSearchParams(location.search).get('ref');
  if(/^[a-f0-9]{24}$/.test(ref)) get('accountInvite').defaultValue=ref;
  refresh();
})();
