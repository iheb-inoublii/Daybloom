CREATE TABLE garden_playdates (
  thread TEXT NOT NULL REFERENCES circle_edges(thread) ON DELETE CASCADE,
  sender TEXT NOT NULL,
  game INTEGER NOT NULL,
  visitor INTEGER NOT NULL,
  host INTEGER NOT NULL,
  sent INTEGER NOT NULL,
  PRIMARY KEY(thread, sender)
);
