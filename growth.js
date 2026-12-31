(function() {
  "use strict";
  const $=id=>document.getElementById(id);
  const base="https://miaofuteam-code.github.io/future-x-ai/campaign/";
  const valid=new Set(["tiktok","facebook","instagram","youtube","reddit","product-hunt","linkedin","telegram","xiaohongshu","x"]);
  const copy={
    zh:"FUTURE X AI 11.3 免費網頁體驗｜AI 對話、翻譯、財務對帳、知識整理與任務規劃。立即體驗：",
    en:"Try FUTURE X AI 11.3, a free web preview for chat, translation, financial reconciliation, notes and planning:",
    ms:"Cuba FUTURE X AI 11.3, pratonton web percuma untuk sembang AI, terjemahan, penyelarasan kewangan, nota dan perancangan:"
  };
  function render() {
    const platform=$("growthPlatform").value;
    const url=base+(valid.has(platform)?platform:"tiktok")+".html";
    $("growthLink").value=url;
    $("growthMessage").value=(copy[$("growthLanguage").value]||copy.zh)+"\n"+url;
    $("growthPreview").href=url;
    $("growthStatus").textContent="";
  }
  async function copyValue(id) {
    const field=$(id);
    try { await navigator.clipboard.writeText(field.value); $("growthStatus").textContent="Copied / 已複製"; }
    catch { field.focus(); field.select(); $("growthStatus").textContent="Select and copy manually / 請手動複製"; }
  }
  $("growthPlatform").onchange=render; $("growthLanguage").onchange=render;
  $("growthCopyLink").onclick=()=>copyValue("growthLink"); $("growthCopyText").onclick=()=>copyValue("growthMessage"); render();
})();
