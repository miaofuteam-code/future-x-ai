import {sha} from './entitlement.mjs';
export const PILOT_LIMIT=5,PILOT_TTL=7*86400000,INVITE_TTL=86400000;
const codePattern=/^[a-f0-9]{48}$/;
const idPattern=/^[a-f0-9-]{36}$/;
const activeSQL=`(i.redeemed_at IS NULL AND i.revoked=0 AND i.redeem_by>?) OR
 (i.redeemed_at IS NOT NULL AND i.redeemed_at+604800000>? AND EXISTS(SELECT 1 FROM staging_members m WHERE m.account_id=i.redeemed_account AND m.tier='pro' AND m.disabled=0 AND m.expiry>?))`;
export async function createPilotInvite(db,now){
 const code=Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('');
 const id=crypto.randomUUID(),redeemBy=now+INVITE_TTL;
 const row=await db.prepare(`INSERT INTO staging_pilot_invites(id,code_hash,created_at,redeem_by)
 SELECT ?,?,?,? WHERE (SELECT count(*) FROM staging_pilot_invites i WHERE ${activeSQL})<? RETURNING id`).bind(id,await sha(code),now,redeemBy,now,now,now,PILOT_LIMIT).first();
 return row?{id,code,redeemBy,days:7,test:true}:null;
}
export async function listPilotInvites(db,now){
 const rows=(await db.prepare(`SELECT id,created_at,redeem_by,revoked,redeemed_at,
 CASE WHEN ${activeSQL} THEN 1 ELSE 0 END AS occupies_slot FROM staging_pilot_invites i ORDER BY created_at DESC LIMIT 100`).bind(now,now,now).all()).results;
 return rows;
}
export async function revokePilotInvite(db,id){
 if(typeof id!=='string'||!idPattern.test(id))return false;
 return !!await db.prepare('UPDATE staging_pilot_invites SET revoked=1 WHERE id=? AND redeemed_at IS NULL AND revoked=0 RETURNING id').bind(id).first();
}
export async function redeemPilotInvite(db,account,code,now){
 if(typeof code!=='string'||!codePattern.test(code))return null;
 const row=await db.prepare(`UPDATE staging_pilot_invites SET redeemed_account=?,redeemed_at=?
 WHERE code_hash=? AND revoked=0 AND redeemed_at IS NULL AND created_at<=? AND redeem_by>?
 AND NOT EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=?)
 AND NOT EXISTS(SELECT 1 FROM staging_members WHERE account_id=?)
 AND NOT EXISTS(SELECT 1 FROM staging_pilot_invites WHERE redeemed_account=?)
 RETURNING id`).bind(account,now,await sha(code),now,now,account,account,account).first();
 return row?{tier:'pro',expiry:now+PILOT_TTL,test:true}:null;
}
