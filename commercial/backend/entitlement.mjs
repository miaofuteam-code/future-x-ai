export const PRODUCT="futurex_pro_monthly";
export const PACKAGE="com.miaofuteam.futurexai";
export const ORIGIN="https://appassets.androidplatform.net";
export const DAILY_LIMIT=20;
const enc=new TextEncoder();
export const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,"0")).join("");
export const sha=async s=>hex(await crypto.subtle.digest("SHA-256",enc.encode(s)));
export const b64u=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=/g,"").replace(/\+/g,"-").replace(/\//g,"_");
const from64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
export function accountSecret(request){const m=/^Bearer ([a-f0-9]{64})$/.exec(request.headers.get("Authorization")||"");return m?.[1]||null}
export function verifiedState(data,account,now=Date.now(),allowTest=false){
 if(data?.testPurchase&&!allowTest)return null;
 if(typeof account!=="string"||!/^[a-f0-9]{64}$/.test(account)||data?.externalAccountIdentifiers?.obfuscatedExternalAccountId!==account)return null;
 if(!["SUBSCRIPTION_STATE_ACTIVE","SUBSCRIPTION_STATE_IN_GRACE_PERIOD","SUBSCRIPTION_STATE_CANCELED"].includes(data.subscriptionState))return null;
 if(!Array.isArray(data.lineItems)||!Number.isFinite(now))return null;
 let expiry=0;
 for(const x of data.lineItems){
  if(x?.productId!==PRODUCT||x.offerDetails?.basePlanId!=="monthly"||typeof x.expiryTime!=="string")continue;
  const parsed=Date.parse(x.expiryTime);
  if(Number.isFinite(parsed)&&parsed>expiry)expiry=parsed;
 }
 if(expiry<=now)return null;
 if(!["ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED","ACKNOWLEDGEMENT_STATE_PENDING"].includes(data.acknowledgementState))return null;
 return {expiry,acknowledged:data.acknowledgementState==="ACKNOWLEDGEMENT_STATE_ACKNOWLEDGED"};
}
async function encryptionKey(env){return crypto.subtle.importKey("raw",from64(env.TOKEN_ENCRYPTION_KEY),{name:"AES-GCM"},false,["encrypt","decrypt"])}
export async function seal(env,token,account){const iv=crypto.getRandomValues(new Uint8Array(12));const body=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:enc.encode(account)},await encryptionKey(env),enc.encode(token));return JSON.stringify([btoa(String.fromCharCode(...iv)),btoa(String.fromCharCode(...new Uint8Array(body)))])}
export async function unseal(env,value,account){const [iv,body]=JSON.parse(value);return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:from64(iv),additionalData:enc.encode(account)},await encryptionKey(env),from64(body)))}
export function configured(env){return env.BILLING_ENABLED==="true"&&!!env.MEMBERS&&!!env.MEMBER_LIMIT&&!!env.GOOGLE_SERVICE_ACCOUNT_EMAIL&&!!env.GOOGLE_PRIVATE_KEY&&!!env.TOKEN_ENCRYPTION_KEY}
let cached=null;
async function accessToken(env){
 if(cached&&cached.email===env.GOOGLE_SERVICE_ACCOUNT_EMAIL&&cached.expires>Date.now()+60000)return cached.token;
 const now=Math.floor(Date.now()/1000);
 const head=b64u(enc.encode(JSON.stringify({alg:"RS256",typ:"JWT"})));
 const payload=b64u(enc.encode(JSON.stringify({iss:env.GOOGLE_SERVICE_ACCOUNT_EMAIL,scope:"https://www.googleapis.com/auth/androidpublisher",aud:"https://oauth2.googleapis.com/token",iat:now,exp:now+3600})));
 const unsigned=head+"."+payload;
 const keyBytes=from64(env.GOOGLE_PRIVATE_KEY.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g,""));
 const key=await crypto.subtle.importKey("pkcs8",keyBytes,{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"},false,["sign"]);
 const sig=b64u(await crypto.subtle.sign("RSASSA-PKCS1-v1_5",key,enc.encode(unsigned)));
 const r=await fetch("https://oauth2.googleapis.com/token",{method:"POST",body:new URLSearchParams({grant_type:"urn:ietf:params:oauth:grant-type:jwt-bearer",assertion:unsigned+"."+sig}),signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("Google authorization unavailable");const d=await r.json();if(typeof d.access_token!=="string")throw Error("Google authorization unavailable");
 cached={email:env.GOOGLE_SERVICE_ACCOUNT_EMAIL,token:d.access_token,expires:Date.now()+Math.min(3600,Number(d.expires_in)||0)*1000};return cached.token;
}
const root="https://androidpublisher.googleapis.com/androidpublisher/v3/applications/"+PACKAGE+"/purchases/";
export async function googleSubscription(env,token){
 const r=await fetch(root+"subscriptionsv2/tokens/"+encodeURIComponent(token),{headers:{Authorization:"Bearer "+await accessToken(env)},signal:AbortSignal.timeout(10000)});
 if([400,404,410].includes(r.status))return null;
 if(!r.ok)throw Error("Google verification unavailable");
 return r.json();
}
export async function acknowledge(env,token){
 const r=await fetch(root+"subscriptions/"+PRODUCT+"/tokens/"+encodeURIComponent(token)+":acknowledge",{method:"POST",headers:{Authorization:"Bearer "+await accessToken(env),"Content-Type":"application/json"},body:"{}",signal:AbortSignal.timeout(10000)});
 if(!r.ok)throw Error("Google acknowledgement failed");
}
