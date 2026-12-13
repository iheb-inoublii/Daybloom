ALTER TABLE bloom_profiles ADD COLUMN email TEXT;
--> statement-breakpoint
CREATE UNIQUE INDEX bloom_verified_email ON bloom_profiles(email);
--> statement-breakpoint
CREATE TABLE email_codes (id TEXT PRIMARY KEY, purpose TEXT NOT NULL, address TEXT NOT NULL, subject TEXT NOT NULL, digest TEXT NOT NULL, expires INTEGER NOT NULL, tries INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX expiry_codes ON email_codes(expires);
