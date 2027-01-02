(() => {
"use strict";
const base="https://miaofuteam-code.github.io/future-x-ai/";
for (const box of document.querySelectorAll("[data-fx-share]")) {
  const field=box.querySelector("[data-link]"), status=box.querySelector("[data-result]");
  const url=field.value;
  if (!url.startsWith(base) || /[?#]/.test(url)) continue;
  const manual=()=>{field.focus();field.select();status.textContent=status.dataset.manual;};
  const copy=async()=>{try{await navigator.clipboard.writeText(url);status.textContent="✓ "+url;}catch{manual();}};
  box.querySelector("[data-copy]").addEventListener("click",copy);
  box.querySelector("[data-share]").addEventListener("click",async()=>{
    if(typeof navigator.share!=="function"){await copy();return;}
    try{await navigator.share({title:"FUTURE X AI",url});status.textContent="";}
    catch(e){if(e?.name!=="AbortError")await copy();}
  });
}
})();
