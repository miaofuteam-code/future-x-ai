'use strict';
/* Local navigation only. No network, payments, storage or data changes. */
(() => {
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
  display('home');
  if(location.hash.length>1){const target=document.getElementById(location.hash.slice(1));if(target)window.fxStageReveal(target)}
})();
