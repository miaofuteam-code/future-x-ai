CREATE TABLE IF NOT EXISTS members(account_id TEXT PRIMARY KEY, purchase_hash TEXT NOT NULL UNIQUE, token_cipher TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS daily_usage(account_id TEXT NOT NULL, day TEXT NOT NULL, used INTEGER NOT NULL CHECK(used>=0 AND used<=20), PRIMARY KEY(account_id,day));
