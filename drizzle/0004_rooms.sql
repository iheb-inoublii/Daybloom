CREATE TABLE room_signals (code TEXT NOT NULL, src TEXT NOT NULL, dest TEXT NOT NULL, description TEXT NOT NULL, expires INTEGER NOT NULL, PRIMARY KEY(code,src,dest));
--> statement-breakpoint
CREATE INDEX signal_expiry ON room_signals(expires);
--> statement-breakpoint
CREATE TABLE room_invitations (code TEXT NOT NULL, member TEXT NOT NULL, title TEXT NOT NULL, sender TEXT NOT NULL, expires INTEGER NOT NULL, PRIMARY KEY(member,code));
