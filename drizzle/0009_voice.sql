CREATE TABLE IF NOT EXISTS voice_devices (endpoint TEXT PRIMARY KEY, owner TEXT NOT NULL, publicKey TEXT NOT NULL, authKey TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS voice_owner ON voice_devices(owner);
CREATE TRIGGER IF NOT EXISTS remove_voice_device AFTER DELETE ON web_devices BEGIN DELETE FROM voice_devices WHERE endpoint=OLD.endpoint; END;
