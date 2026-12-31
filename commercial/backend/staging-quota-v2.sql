-- Independent test D1 only. Additive migration; preserve every previous reservation.
CREATE TABLE IF NOT EXISTS staging_usage_v2(account_id TEXT NOT NULL,day TEXT NOT NULL,used INTEGER NOT NULL CHECK(used BETWEEN 0 AND 10),PRIMARY KEY(account_id,day));
CREATE TABLE IF NOT EXISTS staging_global_v2(day TEXT PRIMARY KEY,used INTEGER NOT NULL CHECK(used BETWEEN 0 AND 20));
CREATE TRIGGER IF NOT EXISTS staging_delete_v2 AFTER INSERT ON deleted_accounts BEGIN DELETE FROM staging_usage_v2 WHERE account_id=NEW.account_id; END;
CREATE TRIGGER IF NOT EXISTS staging_quota_v2_insert BEFORE INSERT ON staging_usage_v2 BEGIN
 SELECT CASE WHEN EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.account_id) THEN RAISE(ABORT,'account deleted') END;
 SELECT CASE WHEN COALESCE((SELECT used FROM staging_usage WHERE account_id=NEW.account_id AND day=NEW.day),0)+NEW.used>10 THEN RAISE(ABORT,'account quota') END;
 SELECT CASE WHEN COALESCE((SELECT used FROM staging_global WHERE day=NEW.day),0)+COALESCE((SELECT used FROM staging_global_v2 WHERE day=NEW.day),0)+NEW.used>20 THEN RAISE(ABORT,'global quota') END;
END;
CREATE TRIGGER IF NOT EXISTS staging_quota_v2_update BEFORE UPDATE ON staging_usage_v2 BEGIN
 SELECT CASE WHEN NEW.account_id<>OLD.account_id OR NEW.day<>OLD.day OR NEW.used<OLD.used THEN RAISE(ABORT,'reservation cannot be moved or refunded') END;
 SELECT CASE WHEN EXISTS(SELECT 1 FROM deleted_accounts WHERE account_id=NEW.account_id) THEN RAISE(ABORT,'account deleted') END;
 SELECT CASE WHEN COALESCE((SELECT used FROM staging_usage WHERE account_id=NEW.account_id AND day=NEW.day),0)+NEW.used>10 THEN RAISE(ABORT,'account quota') END;
 SELECT CASE WHEN COALESCE((SELECT used FROM staging_global WHERE day=NEW.day),0)+COALESCE((SELECT used FROM staging_global_v2 WHERE day=NEW.day),0)+NEW.used-OLD.used>20 THEN RAISE(ABORT,'global quota') END;
END;
CREATE TRIGGER IF NOT EXISTS staging_global_v2_insert AFTER INSERT ON staging_usage_v2 BEGIN
 INSERT INTO staging_global_v2(day,used) VALUES(NEW.day,NEW.used) ON CONFLICT(day) DO UPDATE SET used=used+NEW.used;
END;
CREATE TRIGGER IF NOT EXISTS staging_global_v2_update AFTER UPDATE OF used ON staging_usage_v2 BEGIN
 INSERT INTO staging_global_v2(day,used) VALUES(NEW.day,NEW.used-OLD.used) ON CONFLICT(day) DO UPDATE SET used=used+NEW.used-OLD.used;
END;
