/* SQLite database (uses Node's built-in node:sqlite – no native build needed). */
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const dbPath = path.resolve(process.env.DB_PATH || "data/care2mind.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS bookings (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    reference   TEXT    NOT NULL UNIQUE,
    name        TEXT    NOT NULL,
    email       TEXT    NOT NULL,
    phone       TEXT    NOT NULL,
    service     TEXT    NOT NULL,
    location    TEXT    NOT NULL DEFAULT 'Windhoek',
    date        TEXT    NOT NULL,          -- YYYY-MM-DD
    time        TEXT    NOT NULL,          -- HH:MM
    message     TEXT    NOT NULL DEFAULT '',
    status      TEXT    NOT NULL DEFAULT 'pending',
    created_at  TEXT    NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS bookings_date ON bookings (date);

  CREATE TABLE IF NOT EXISTS messages (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    name        TEXT    NOT NULL,
    email       TEXT    NOT NULL,
    subject     TEXT    NOT NULL DEFAULT '',
    body        TEXT    NOT NULL,
    is_read     INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT    NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token       TEXT    PRIMARY KEY,
    expires_at  INTEGER NOT NULL
  );
`);

/* ---------- Migrations for databases created by earlier versions ---------- */
const bookingCols = db.prepare("PRAGMA table_info(bookings)").all().map((c) => c.name);
if (!bookingCols.includes("location")) {
  // Bookings made before locations existed are assigned to Windhoek
  db.exec("ALTER TABLE bookings ADD COLUMN location TEXT NOT NULL DEFAULT 'Windhoek'");
}

db.exec(`
  -- Slots used to be shared by all towns; now each town has its own calendar.
  DROP INDEX IF EXISTS bookings_active_slot;

  -- One active booking per town + slot: a cancelled booking frees the slot again.
  CREATE UNIQUE INDEX IF NOT EXISTS bookings_active_location_slot
    ON bookings (location, date, time) WHERE status IN ('pending', 'confirmed');
`);

module.exports = db;
