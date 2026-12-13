CREATE TABLE circle_people (id TEXT PRIMARY KEY, label TEXT UNIQUE NOT NULL, seen INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE circle_edges (a TEXT NOT NULL, b TEXT NOT NULL, sender TEXT NOT NULL, state TEXT NOT NULL, thread TEXT UNIQUE NOT NULL, PRIMARY KEY(a,b));
--> statement-breakpoint
CREATE INDEX circle_incoming ON circle_edges(b);
--> statement-breakpoint
CREATE TABLE circle_chat (seq INTEGER PRIMARY KEY AUTOINCREMENT, thread TEXT NOT NULL, sender TEXT NOT NULL, message TEXT NOT NULL, sent INTEGER NOT NULL, unread INTEGER NOT NULL DEFAULT 1);
--> statement-breakpoint
CREATE INDEX circle_history ON circle_chat(thread, seq);
--> statement-breakpoint
CREATE TABLE room_files (path TEXT PRIMARY KEY, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX files_expire ON room_files(expires);
