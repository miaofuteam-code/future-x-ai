-- Apply schema.sql FIRST, only to independent test D1.
CREATE TABLE IF NOT EXISTS staging_members(account_id TEXT PRIMARY KEY,tier TEXT NOT NULL CHECK(tier IN ('free','pro')),expiry INTEGER NOT NULL,disabled INTEGER NOT NULL CHECK(disabled IN (0,1)));
CREATE TABLE IF NOT EXISTS staging_usage(account_id TEXT NOT NULL,day TEXT NOT NULL,used INTEGER NOT NULL CHECK(used BETWEEN 0 AND 4),PRIMARY KEY(account_id,day));
CREATE TABLE IF NOT EXISTS staging_global(day TEXT PRIMARY KEY,used INTEGER NOT NULL CHECK(used BETWEEN 0 AND 8));
CREATE TRIGGER IF NOT EXISTS staging_delete AFTER INSERT ON deleted_accounts BEGIN DELETE FROM staging_members WHERE account_id=NEW.account_id; DELETE FROM staging_usage WHERE account_id=NEW.account_id; END;
CREATE TRIGGER IF NOT EXISTS staging_block_insert BEFORE INSERT ON staging_members WHEN EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.account_id) BEGIN SELECT RAISE(ABORT,'account deleted'); END;
CREATE TRIGGER IF NOT EXISTS staging_block_update BEFORE UPDATE ON staging_members WHEN EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.account_id) BEGIN SELECT RAISE(ABORT,'account deleted'); END;
CREATE TRIGGER IF NOT EXISTS staging_usage_block_insert BEFORE INSERT ON staging_usage WHEN EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.account_id) BEGIN SELECT RAISE(ABORT,'account deleted'); END;
CREATE TRIGGER IF NOT EXISTS staging_usage_block_update BEFORE UPDATE ON staging_usage WHEN EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.account_id) BEGIN SELECT RAISE(ABORT,'account deleted'); END;
-- The reservation and global counter update are one SQLite statement. An
-- unsuccessful reservation fires neither AFTER trigger. A global CHECK
-- violation rolls back the entire statement, even if callers bypass the API.
CREATE TRIGGER IF NOT EXISTS staging_global_after_insert AFTER INSERT ON staging_usage BEGIN
 INSERT INTO staging_global(day,used) VALUES(NEW.day,NEW.used) ON CONFLICT(day) DO UPDATE SET used=used+NEW.used;
END;
CREATE TRIGGER IF NOT EXISTS staging_global_after_update AFTER UPDATE OF used ON staging_usage BEGIN
 INSERT INTO staging_global(day,used) VALUES(NEW.day,NEW.used-OLD.used) ON CONFLICT(day) DO UPDATE SET used=used+NEW.used-OLD.used;
END;
