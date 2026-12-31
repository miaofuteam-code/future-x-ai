CREATE TABLE IF NOT EXISTS global_accounts (
 id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, salt TEXT NOT NULL,
 invite_code TEXT NOT NULL UNIQUE, invited_by TEXT REFERENCES global_accounts(id), created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS global_sessions (
 token_hash TEXT PRIMARY KEY, account_id TEXT NOT NULL REFERENCES global_accounts(id), expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS global_sessions_expiry ON global_sessions(expires_at);
CREATE TABLE IF NOT EXISTS global_daily (
 day TEXT NOT NULL, event TEXT NOT NULL CHECK(event IN ('registration','login')), count INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,event)
);
