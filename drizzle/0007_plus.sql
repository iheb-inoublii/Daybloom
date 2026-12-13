ALTER TABLE bloom_profiles ADD COLUMN mfa INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE circle_chat ADD COLUMN details TEXT;
--> statement-breakpoint
CREATE TABLE member_cards (owner TEXT PRIMARY KEY, body TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE user_reports (id TEXT PRIMARY KEY, reporter TEXT NOT NULL, subject TEXT NOT NULL, details TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE activity_copies (owner TEXT NOT NULL, day TEXT NOT NULL, PRIMARY KEY(owner,day));
--> statement-breakpoint
CREATE TABLE devices (token TEXT PRIMARY KEY, account TEXT NOT NULL, label TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX device_accounts ON devices(account);
