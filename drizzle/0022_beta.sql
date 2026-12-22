CREATE TABLE beta_changes (
 seq INTEGER PRIMARY KEY AUTOINCREMENT,
 owner TEXT NOT NULL,
 id TEXT NOT NULL,
 UNIQUE(owner,id)
);
CREATE INDEX beta_owner_sequence ON beta_changes(owner,seq);
CREATE TABLE beta_feedback (
 id TEXT PRIMARY KEY,
 member TEXT NOT NULL,
 created INTEGER NOT NULL,
 category TEXT NOT NULL,
 comment TEXT NOT NULL
);
CREATE INDEX beta_feedback_time ON beta_feedback(created);
