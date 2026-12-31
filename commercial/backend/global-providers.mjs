// Server-only provider verification. No credentials or payment links in client.
export function providerDecision(provider,data,env,email){
 const same=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.trim().toLowerCase()===b.trim().toLowerCase();
 if(provider==='lemon'){const m=data?.meta,k=data?.license_key;return Boolean(env.LEMON_STORE_ID&&env.LEMON_PRODUCT_ID&&env.LEMON_VARIANT_ID&&data?.valid===true&&k?.status==='active'&&String(m?.store_id)===env.LEMON_STORE_ID&&String(m?.product_id)===env.LEMON_PRODUCT_ID&&String(m?.variant_id)===env.LEMON_VARIANT_ID&&same(m?.customer_email,email)&&(!k.expires_at||Date.parse(k.expires_at)>Date.now()))}
 if(provider==='gumroad'){const p=data?.purchase;return Boolean(env.GUMROAD_PRODUCT_ID&&env.GUMROAD_SELLER_ID&&data?.success===true&&p?.product_id===env.GUMROAD_PRODUCT_ID&&p?.seller_id===env.GUMROAD_SELLER_ID&&same(p?.email,email)&&p?.refunded===false&&p?.disputed===false&&p?.chargebacked===false&&!p?.subscription_ended_at&&!p?.subscription_failed_at&&!p?.subscription_cancelled_at)}
 return false;
}
export async function verifyProvider(provider,key,email,env,fetcher=fetch){
 if(env.GLOBAL_BILLING_ENABLED!=='true'||typeof key!=='string'||key.length<8||key.length>256||typeof email!=='string'||email.length>254||!email.includes('@'))return false;
 let url,body;
 if(provider==='lemon'&&env.LEMON_STORE_ID&&env.LEMON_PRODUCT_ID&&env.LEMON_VARIANT_ID){url='https://api.lemonsqueezy.com/v1/licenses/validate';body={license_key:key}}
 else if(provider==='gumroad'&&env.GUMROAD_PRODUCT_ID&&env.GUMROAD_SELLER_ID){url='https://api.gumroad.com/v2/licenses/verify';body={license_key:key,product_id:env.GUMROAD_PRODUCT_ID,increment_uses_count:'false'}}
 else return false;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),8000);
 try{const response=await fetcher(url,{method:'POST',headers:{Accept:'application/json','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(body),signal:controller.signal,redirect:'error'});return response.ok&&providerDecision(provider,await response.json(),env,email)}catch{return false}finally{clearTimeout(timer)}
}
