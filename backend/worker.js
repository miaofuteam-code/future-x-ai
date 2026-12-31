const MODEL = "@cf/zai-org/glm-4.7-flash";
const ORIGIN = "https://miaofuteam-code.github.io";
const headers = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "Vary": "Origin"
};
const json = (data, status = 200) => new Response(JSON.stringify(data), {status, headers});
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("Origin");
    if (origin && origin !== ORIGIN) return json({error:"Origin not allowed"},403);
    if (request.method === "OPTIONS") return new Response(null,{status:204,headers});
    if (url.pathname === "/" && request.method === "GET") {
      return json({name:"FUTURE X AI",status:env.AI?"online":"binding_missing",version:"2.0.0",engine:"Cloudflare Workers AI",model:MODEL},env.AI?200:503);
    }
    if (url.pathname !== "/api/chat" || request.method !== "POST") return json({error:"Not found"},404);
    if (!env.AI) return json({error:"Workers AI binding missing"},503);
    try {
      const raw = await request.text();
      if (raw.length > 24000) return json({error:"Request too large"},413);
      let body;
      try { body = JSON.parse(raw); } catch { return json({error:"Invalid JSON"},400); }
      if (!body || typeof body.message !== "string" || !body.message.trim() || body.message.length > 2000)
        return json({error:"Message is required (max 2000 characters)"},400);
      const past = Array.isArray(body.messages) ? body.messages.slice(-11,-1) : [];
      const history = past.filter(m=>m && ["user","assistant"].includes(m.role) && typeof m.content==="string").map(m=>({role:m.role, content:m.content.slice(0,2000)}));
      const result = await env.AI.run(MODEL,{
        messages:[{role:"system",content:"You are FUTURE X AI, a helpful and honest multilingual assistant. Reply in the user's language. Be clear and concise. Do not claim access to tools or live information you do not have."},...history,{role:"user",content:body.message.trim()}],
        max_completion_tokens:700,
        stream:false,
        temperature:0.6,
        chat_template_kwargs:{enable_thinking:false}
      });
      const reply = result?.choices?.[0]?.message?.content ?? result?.response;
      if(typeof reply!=="string" || !reply.trim())return json({error:"AI returned no text"},502);
      return json({success:true,assistant:"FUTURE X AI",engine:"Cloudflare Workers AI",model:MODEL,reply});
    } catch(error) {
      console.error("Workers AI request failed",String(error));
      return json({success:false,error:"Workers AI unavailable. Check daily allowance or try again later."},503);
    }
  }
};
