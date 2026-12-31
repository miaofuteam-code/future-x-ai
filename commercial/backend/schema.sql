CREATE TABLE IF NOT EXISTS members(account_id TEXT PRIMARY KEY, purchase_hash TEXT NOT NULL UNIQUE, token_cipher TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS daily_usage(account_id TEXT NOT NULL, day TEXT NOT NULL, used INTEGER NOT NULL CHECK(used>=0 AND used<=20), PRIMARY KEY(account_id,day));

-- Staged privacy and reporting migration; apply before enabling SAFETY_ENABLED.
CREATE TABLE IF NOT EXISTS deleted_accounts(account_id TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS deleted_accounts_expiry ON deleted_accounts(expires_at);
CREATE TABLE IF NOT EXISTS content_reports(
 id TEXT PRIMARY KEY, account_id TEXT NOT NULL, category TEXT NOT NULL CHECK(category IN ('harmful','privacy','misleading','other')),
 payload_cipher TEXT NOT NULL, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS content_reports_expiry ON content_reports(expires_at);
CREATE INDEX IF NOT EXISTS content_reports_account ON content_reports(account_id);
-- Guard concurrent verification, quota and report writes after a deletion.
CREATE TRIGGER IF NOT EXISTS members_no_deleted_insert BEFORE INSERT ON members
 WHEN EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.account_id)
 BEGIN SELECT RAISE(ABORT,'account deleted'); END;
CREATE TRIGGER IF NOT EXISTS members_no_deleted_update BEFORE UPDATE ON members
 WHEN EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.account_id)
 BEGIN SELECT RAISE(ABORT,'account deleted'); END;
CREATE TRIGGER IF NOT EXISTS usage_no_deleted_insert BEFORE INSERT ON daily_usage
 WHEN EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.account_id)
 BEGIN SELECT RAISE(ABORT,'account deleted'); END;
CREATE TRIGGER IF NOT EXISTS usage_no_deleted_update BEFORE UPDATE ON daily_usage
 WHEN EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.account_id)
 BEGIN SELECT RAISE(ABORT,'account deleted'); END;
CREATE TRIGGER IF NOT EXISTS reports_no_deleted_insert BEFORE INSERT ON content_reports
 WHEN EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.account_id)
 BEGIN SELECT RAISE(ABORT,'account deleted'); END;
