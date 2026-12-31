'use strict';
(() => {
 const el=id=>document.getElementById(id), native=window.FutureXNative&&typeof window.FutureXNative.postMessage==='function';
 const speech=window.speechSynthesis, send=el('sendButton'), voice=el('voice'), speak=el('speak'), auto=el('fxAutoSpeak192');
 const stop=el('fxLunaStopSpeech')||[...el('chat').querySelectorAll('button')].find(b=>b.textContent==='停止浏览器朗读');
 if(stop){stop.id='fxLunaStopSpeech';stop.textContent='停止朗讀';stop.disabled=true;stop.onclick=stopPlayback}
 let phase='idle', speechGeneration=0, timer;
 const strip=document.createElement('div');strip.className='luna-live-presence';strip.innerHTML='<span class="luna-presence-dot" aria-hidden="true"></span><span id="lunaSpeechState" role="status">準備就緒</span><span class="luna-equalizer" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>';el('modeLabel').after(strip);
 const quota=document.createElement('p');quota.className='small luna-quota-note';quota.id='lunaQuotaHint';quota.textContent='測試額度：每帳戶每日最多 4 次 AI 推理（UTC 每日重置）；亦受共用額度限制。不代表目前剩餘次數。';el('chatStatus').after(quota);
 function phaseSet(state,error=''){if(!['idle','preparing','speaking','listening','error'].includes(state))return;clearTimeout(timer);phase=state;document.body.dataset.lunaSpeech=state;el('lunaSpeechState').textContent=error||({idle:'準備就緒',preparing:'準備朗讀…',speaking:'Luna 正在朗讀',listening:'正在聆聽',error:'語音暫不可用'})[state];if(stop)stop.disabled=!['preparing','speaking'].includes(state);if(state==='preparing'){timer=setTimeout(()=>{if(phase==='preparing'){phaseSet('error','未收到裝置語音狀態，請重試。')}},15000)}if(state==='speaking'){timer=setTimeout(()=>{if(phase==='speaking')stopPlayback()},300000)}}
 function stopPlayback(){speechGeneration++;if(native)window.FutureXNative.postMessage(JSON.stringify({action:'stopSpeech'}));else speech?.cancel();phaseSet('idle')}
 function speakCurrent(){if(!lastAnswer){setStatus('尚未有可朗讀的 AI 回覆。');return}if(phase==='listening'){setStatus('請先完成語音輸入。');return}const generation=++speechGeneration;const text=lastAnswer.slice(0,4000),lang=el('voiceLang').value;phaseSet('preparing');if(native){window.FutureXNative.postMessage(JSON.stringify({action:'speak',text,lang}));return}if(!speech||!window.SpeechSynthesisUtterance){phaseSet('error','此瀏覽器沒有朗讀引擎。');return}speech.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=lang;u.onstart=()=>{if(generation===speechGeneration)phaseSet('speaking')};u.onend=()=>{if(generation===speechGeneration)phaseSet('idle')};u.onerror=()=>{if(generation===speechGeneration)phaseSet('error','語音朗讀未完成。')};speech.speak(u)}
 window.addEventListener('futurex-native',e=>{const d=e.detail;if(d?.action==='speech')phaseSet(d.state,d.error);else if(d?.action==='voice'&&phase==='listening')phaseSet('idle')});
 window.readAnswer=speakCurrent;speak.onclick=speakCurrent;
 if(auto){auto.disabled=false;auto.checked=false;auto.parentElement.title='本次開啟才會自動朗讀新回覆；每次重新啟動預設關閉。';const label=auto.nextSibling;if(label?.nodeType===3)label.nodeValue=' 自動朗讀新回覆';auto.onchange=()=>{if(auto.checked&&!confirm('允許在收到新回覆時自動使用裝置語音朗讀？語音服務由 Android 裝置提供。'))auto.checked=false;if(!auto.checked)stopPlayback()}}
 const priorVoice=window.voiceInput;window.voiceInput=()=>{if(['preparing','speaking'].includes(phase))stopPlayback();return priorVoice()};voice.onclick=window.voiceInput;
 const priorClose=window.closeChat;window.closeChat=()=>{if(['preparing','speaking'].includes(phase))stopPlayback();return priorClose()};
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&['preparing','speaking'].includes(phase))stopPlayback()});
 // Preserve user messages verbatim. Only static controls and known error messages change locale.
 const translations={ '通用助手 · 测试后端':'通用助手 · 測試後端','测试后端 · 已收到回覆':'測試後端 · 已收到回覆','正在等待 Workers AI…':'正在等待 Luna…','本次请求未完成':'本次請求未完成','AI 连接尚未验证。':'AI 連線尚未驗證。','● 测试 AI 已连接':'● 測試 AI 已連線','● AI 未连接':'● AI 未連線','回复完成':'回覆完成','連線失敗：Account or global AI test quota exhausted':'AI 測試額度已用完，請在 UTC 每日重置後再試。','連線失敗：Test Pro required; free local tools remain available':'需要有效測試 Pro；本機工具仍可使用。','連線失敗：Test account not enrolled or disabled':'測試帳戶未開通或已停用，請刷新會員狀態。'};
 function localizeNode(node){const text=node.textContent;if(Object.hasOwn(translations,text))node.textContent=translations[text]}
 for(const node of [el('modeLabel'),el('chatStatus'),document.querySelector('.status')])if(node){localizeNode(node);new MutationObserver(()=>localizeNode(node)).observe(node,{childList:true,characterData:true,subtree:true})}
 new MutationObserver(()=>{const last=el('messages').lastElementChild;if(!last?.classList.contains('bot'))return;const node=last.firstChild;if(node?.nodeType===3&&Object.hasOwn(translations,node.nodeValue))node.nodeValue=translations[node.nodeValue]}).observe(el('messages'),{childList:true});
 phaseSet('idle');
})();
