CREATE INDEX IF NOT EXISTS call_history_by_thread ON circle_chat(thread, seq DESC) WHERE json_extract(details,'$.call') IS NOT NULL;
