CREATE TABLE bloom_profiles (handle TEXT PRIMARY KEY, uid TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, verifier TEXT NOT NULL, sealed TEXT NOT NULL, pub TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE bloom_limits (bucket TEXT PRIMARY KEY, count INTEGER NOT NULL, until_ms INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX bloom_limit_expiry ON bloom_limits(until_ms);
