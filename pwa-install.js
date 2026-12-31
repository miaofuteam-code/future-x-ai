/* Website-only app installation and connectivity UI. */
(function(){
  "use strict";
  const $=id=>document.getElementById(id);
  const button=$("fxInstallButton"),status=$("fxInstallStatus"),help=$("fxInstallHelp"),network=$("fxNetworkState"),offline=$("fxOfflineState");
  if(!button||!status||!help||!network||!offline)return;
  let promptEvent=null;
  const zh=document.documentElement.lang.toLowerCase().startsWith("zh");
  const say=(en,cn)=>{status.textContent=zh?cn:en};
  const connected=()=>{network.textContent=navigator.onLine?(zh?"網路：已連接（不是 AI 服務狀態）":"Network: connected (not an AI health check)"):(zh?"網路：離線，AI 需要網路":"Network: offline; AI needs a connection")};
  function installed(){
    return (typeof window.matchMedia==="function" && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone===true;
  }
  function render(){
    if(installed()) {button.hidden=true;help.hidden=true;say("Running in installed app mode.","正在使用已安裝的網頁應用程式。");}
    else {button.hidden=false;say(promptEvent?"Ready to install on this device.":"Install via your browser, or tap for instructions.",promptEvent?"可以安裝到本機桌面。":"可透過瀏覽器安裝，或點擊查看指引。");}
    connected();
  }
  window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();promptEvent=e;render()});
  window.addEventListener("appinstalled",()=>{promptEvent=null;button.hidden=true;help.hidden=true;say("Installation reported by the browser.","瀏覽器已回報安裝完成。")});
  window.addEventListener("online",connected);window.addEventListener("offline",connected);
  button.onclick=async()=>{
    if(promptEvent){
      const e=promptEvent;promptEvent=null;button.disabled=true;
      try { await e.prompt();const result=await e.userChoice; say(result?.outcome==="accepted"?"Install accepted; check your home screen.":"Installation cancelled; you can still use the website.",result?.outcome==="accepted"?"已接受安裝，請查看手機桌面。":"已取消安裝，仍可使用網站。"); }
      catch { help.hidden=false;say("The browser could not open the install prompt.","瀏覽器無法顯示安裝提示。") }
      finally {button.disabled=false;}
    }else{help.hidden=!help.hidden;}
  };
  render();
  const expected=location.origin==="https://miaofuteam-code.github.io"&&["/future-x-ai/","/future-x-ai/index.html","/future-x-ai/global.html"].includes(location.pathname);
  const local=location.origin==="http://127.0.0.1:8877"&&["/","/index.html","/global.html"].includes(location.pathname);
  if((expected||local)&&window.isSecureContext&&"serviceWorker" in navigator){
    offline.textContent=zh?"正在準備基本離線工具…":"Preparing basic offline utility…";
    navigator.serviceWorker.register("./sw.js").then(()=>navigator.serviceWorker.ready).then(()=>{
      offline.textContent=zh?"基本離線工具已準備；AI 仍需連線。":"Basic offline utility ready; AI still requires a connection.";
    }).catch(()=>{offline.textContent=zh?"離線功能未準備完成。":"Offline utility is unavailable."});
  }else {offline.textContent=zh?"此環境未提供網頁離線功能。":"Offline utility is unavailable in this environment.";}
})();
