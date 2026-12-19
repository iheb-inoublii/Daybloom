CREATE TABLE hub_owner (slot INTEGER PRIMARY KEY CHECK(slot=1), member TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE hub_blocks (member TEXT PRIMARY KEY, until_ms INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE hub_visits (day TEXT NOT NULL, member TEXT NOT NULL, seen INTEGER NOT NULL, PRIMARY KEY(day, member));
