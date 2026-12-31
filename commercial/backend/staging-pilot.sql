-- Additive migration for the independent staging D1 ONLY; do not apply to production.
CREATE TABLE IF NOT EXISTS staging_pilot_invites (
 id TEXT PRIMARY KEY,
 code_hash TEXT NOT NULL UNIQUE CHECK(length(code_hash)=64),
 created_at INTEGER NOT NULL,
 redeem_by INTEGER NOT NULL CHECK(redeem_by=created_at+86400000),
 revoked INTEGER NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)),
 redeemed_account TEXT UNIQUE,
 redeemed_at INTEGER,
 CHECK((redeemed_account IS NULL AND redeemed_at IS NULL) OR
       (length(redeemed_account)=64 AND redeemed_at>=created_at AND redeemed_at<redeem_by AND revoked=0))
);
-- A slot represents either a valid unused invitation or a live invited pilot.
-- Enforce the limit at SQLite, not merely in the route.
CREATE TRIGGER IF NOT EXISTS staging_pilot_cap BEFORE INSERT ON staging_pilot_invites BEGIN
 SELECT CASE WHEN (SELECT count(*) FROM staging_pilot_invites i
  WHERE (i.redeemed_at IS NULL AND i.revoked=0 AND i.redeem_by>NEW.created_at)
    OR (i.redeemed_at IS NOT NULL AND i.redeemed_at+604800000>NEW.created_at
        AND EXISTS(SELECT 1 FROM staging_members m WHERE m.account_id=i.redeemed_account AND m.tier='pro' AND m.disabled=0 AND m.expiry>NEW.created_at)))>=5
 THEN RAISE(ABORT,'pilot capacity reached') END;
END;
CREATE TRIGGER IF NOT EXISTS staging_pilot_redeem BEFORE UPDATE OF redeemed_account,redeemed_at ON staging_pilot_invites BEGIN
 SELECT CASE WHEN OLD.redeemed_at IS NOT NULL OR OLD.revoked<>0 OR NEW.redeemed_account IS NULL OR NEW.redeemed_at IS NULL
  OR EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.redeemed_account)
  OR EXISTS(SELECT 1 FROM staging_members WHERE account_id=NEW.redeemed_account)
 THEN RAISE(ABORT,'pilot unavailable') END;
END;
-- Redemption and activation are ONE atomic statement. A failed member insert
-- rolls back the redemption; existing accounts are never overwritten.
CREATE TRIGGER IF NOT EXISTS staging_pilot_activate AFTER UPDATE OF redeemed_account,redeemed_at ON staging_pilot_invites
WHEN OLD.redeemed_at IS NULL AND NEW.redeemed_at IS NOT NULL BEGIN
 INSERT INTO staging_members(account_id,tier,expiry,disabled) VALUES(NEW.redeemed_account,'pro',NEW.redeemed_at+604800000,0);
END;
CREATE TRIGGER IF NOT EXISTS staging_pilot_delete AFTER INSERT ON deleted_accounts BEGIN
 DELETE FROM staging_pilot_invites WHERE redeemed_account=NEW.account_id;
END;
