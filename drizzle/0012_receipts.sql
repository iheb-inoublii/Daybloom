ALTER TABLE circle_chat ADD COLUMN delivery_key TEXT;
--> statement-breakpoint
ALTER TABLE circle_chat ADD COLUMN delivered INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE UNIQUE INDEX circle_delivery ON circle_chat(delivery_key) WHERE delivery_key IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX circle_dedup ON circle_chat(thread,sender,json_extract(details,'$.clientId')) WHERE json_extract(details,'$.clientId') IS NOT NULL;
--> statement-breakpoint
CREATE TABLE circle_typing (thread TEXT NOT NULL, sender TEXT NOT NULL, expires INTEGER NOT NULL, PRIMARY KEY(thread,sender));
--> statement-breakpoint
CREATE TRIGGER clear_typing AFTER DELETE ON circle_edges BEGIN DELETE FROM circle_typing WHERE thread=OLD.thread; END;
