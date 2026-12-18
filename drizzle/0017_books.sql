CREATE TABLE library_books (id TEXT PRIMARY KEY, owner TEXT NOT NULL, title TEXT NOT NULL, author TEXT NOT NULL, genre TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX library_owner ON library_books(owner);
--> statement-breakpoint
CREATE TABLE library_grants (book TEXT NOT NULL, thread TEXT NOT NULL, PRIMARY KEY(book, thread));
--> statement-breakpoint
CREATE INDEX library_recipient ON library_grants(thread);
