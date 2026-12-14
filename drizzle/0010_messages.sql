CREATE TABLE IF NOT EXISTS message_devices (endpoint TEXT PRIMARY KEY, owner TEXT NOT NULL, publicKey TEXT NOT NULL, authKey TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS message_owner ON message_devices(owner);
CREATE TRIGGER IF NOT EXISTS remove_message_device AFTER DELETE ON web_devices BEGIN DELETE FROM message_devices WHERE endpoint=OLD.endpoint; END;
