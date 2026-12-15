CREATE TABLE chat_members(thread TEXT NOT NULL,member TEXT NOT NULL,title TEXT NOT NULL,tag TEXT NOT NULL,seen INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(thread,member));
--> statement-breakpoint
CREATE INDEX member_chats ON chat_members(member,thread);
