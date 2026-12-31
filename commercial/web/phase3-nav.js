'use strict';
/* Local navigation only. No network, payments, storage or data changes. */
(() => {
  // Local, short visual transition; never waits for an API and cannot block input.
  const splash=document.getElementById('lunaLaunch');
  if(splash){
    let seen=false;
    try{seen=sessionStorage.getItem('fx-luna-launch-v1')==='1';sessionStorage.setItem('fx-luna-launch-v1','1')}catch{}
    if(seen)splash.hidden=true;
    else setTimeout(()=>{splash.hidden=true},950);
  }
  const screens = [...document.querySelectorAll('[data-fx-screen]')];
  const nav = document.querySelector('.fx-stage-nav');
  const tabs = [...nav.querySelectorAll('[data-fx-go]')];
  const roots = new Set(['home','tools','account']);
  const routes = new Set(screens.map(s=>s.dataset.fxScreen));
  const stack = [];
  let current='home';
  function display(next, focus=false) {
    if(!routes.has(next))return;
    current=next;
    document.body.dataset.fxView=next;
    screens.forEach(s=>{s.hidden=s.dataset.fxScreen!==next});
    const active=roots.has(next)?next:([...stack].reverse().find(x=>roots.has(x))||'home');
    tabs.forEach(b=>{if(b.dataset.fxGo===active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
    window.scrollTo(0,0);
    if(focus){
      const selected=screens.find(s=>s.dataset.fxScreen===next);
      const target=selected.querySelector('h1, .fx-stage-back, .chathead h2');
      if(target){target.setAttribute('tabindex','-1');target.focus({preventScroll:true})}
    }
  }
  window.fxNavOpen = next => {
    if(!routes.has(next)||next===current)return;
    if(roots.has(next))stack.length=0;
    else stack.push(current);
    display(next);
  };
  window.fxNavBack = () => {
    const next=stack.pop()||'home';
    display(next,true);
  };
  window.fxStageReveal = target => {
    if(!target)return;
    const screen=target.closest('[data-fx-screen]');
    if(screen&&screen.dataset.fxScreen!==current)window.fxNavOpen(screen.dataset.fxScreen);
    for(let node=target;node;node=node.parentElement)if(node.tagName==='DETAILS')node.open=true;
  };
  document.addEventListener('click',e=>{
    const go=e.target.closest('[data-fx-go]');
    if(go){window.fxNavOpen(go.dataset.fxGo);return}
    if(e.defaultPrevented)return;
    const anchor=e.target.closest('a[href^="#"]');
    if(anchor&&anchor.getAttribute('href')!=='#'){
      const target=document.getElementById(anchor.getAttribute('href').slice(1));
      if(target){e.preventDefault();window.fxStageReveal(target);target.scrollIntoView({block:'start'})}
    }
  });
  // Only one category at a time; nested module details are independent.
  document.addEventListener('toggle',e=>{
    const details=e.target;
    if(!details.matches?.('details.fx-stage-category[open]'))return;
    for(const other of details.parentElement.children)if(other!==details&&other.matches('details.fx-stage-category'))other.open=false;
  },true);
  // Local appearance preference; no network or account information is involved.
  const look=document.getElementById('lunaAppearance');
  const styles=new Set(['realistic','hologram','classic','violet']);
  function applyLook(value){
    if(!styles.has(value))value='realistic';
    document.body.dataset.lunaLook=value;
    const asset=value==='realistic'?'luna-realistic.webp':value==='classic'?'luna-portrait.svg':'luna-hologram.svg';
    for(const img of document.querySelectorAll('.luna-portrait,.luna-chat-avatar img,.luna-account-banner img'))img.src=asset;
    if(look)look.value=value;
  }
  let savedLook='realistic';
  try{savedLook=localStorage.getItem('fx-luna-appearance-v2')||savedLook}catch{}
  applyLook(savedLook);
  look?.addEventListener('change',()=>{
    applyLook(look.value);
    try{localStorage.setItem('fx-luna-appearance-v2',look.value)}catch{}
  });
  // Visual feedback reflects existing request state only; never claims an online connection.
  const send=document.getElementById('sendButton'), messages=document.getElementById('messages');
  let resetTimer;
  function lunaState(state,label){
    document.body.dataset.lunaState=state;
    for(const node of document.querySelectorAll('.luna-state,.luna-chat-state'))node.textContent=label;
  }
  if(send&&messages){
    const sync=()=>{
      clearTimeout(resetTimer);
      if(send.disabled){lunaState('thinking','思考中');return}
      const last=messages.lastElementChild;
      if(last?.classList.contains('bot') && last.querySelector('.fx-chat-actions264')){
        const failed=/连接失败|連接失敗|連線失敗|AI 測試額度已用完|需要有效測試 Pro|測試帳戶未開通|此 App 的測試帳戶未開通/.test(last.textContent);
        lunaState(failed?'idle':'reply',failed?'待命':'回覆完成');
        resetTimer=setTimeout(()=>lunaState('idle','待命'),3000);
      }else lunaState('idle','待命');
    };
    new MutationObserver(sync).observe(send,{attributes:true,attributeFilter:['disabled']});
    new MutationObserver(sync).observe(messages,{childList:true});
  }
  lunaState('idle','待命');
  display('home');
  if(location.hash.length>1){const target=document.getElementById(location.hash.slice(1));if(target)window.fxStageReveal(target)}
})();
