const express = require("express");
const crypto = require("node:crypto");
const db = require("./db");
const rateLimit = require("./rateLimit");
const { BOOKING_STATUSES, LOCATION_NAMES } = require("./config");
const { toISO } = require("./validate");

const router = express.Router();

const COOKIE = "c2m_admin";
const SESSION_HOURS = 8;
const isProd = process.env.NODE_ENV === "production";

/* ---------- Password ---------- */
let adminPassword = process.env.ADMIN_PASSWORD;
if (!adminPassword) {
  adminPassword = crypto.randomBytes(9).toString("base64url");
  console.warn(
    `\n  ADMIN_PASSWORD is not set. Temporary admin password for this run: ${adminPassword}\n` +
      "  Set ADMIN_PASSWORD in .env to choose a permanent one.\n"
  );
}
const sha = (s) => crypto.createHash("sha256").update(String(s)).digest();
const passwordHash = sha(adminPassword);
const passwordMatches = (input) => crypto.timingSafeEqual(sha(input), passwordHash);

/* ---------- Sessions (token hash stored in DB) ---------- */
const hashToken = (t) => sha(t).toString("hex");
const insertSession = db.prepare("INSERT INTO sessions (token, expires_at) VALUES (?, ?)");
const findSession = db.prepare("SELECT expires_at FROM sessions WHERE token = ?");
const deleteSession = db.prepare("DELETE FROM sessions WHERE token = ?");
const purgeSessions = db.prepare("DELETE FROM sessions WHERE expires_at < ?");

function readCookie(req, name) {
  const header = req.headers.cookie || "";
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

function cookieOptions(maxAgeMs) {
  return { httpOnly: true, sameSite: "strict", secure: isProd, path: "/", maxAge: maxAgeMs };
}

function requireAdmin(req, res, next) {
  const token = readCookie(req, COOKIE);
  const row = token && findSession.get(hashToken(token));
  if (!row || row.expires_at < Date.now()) {
    return res.status(401).json({ error: "Please sign in." });
  }
  next();
}

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 8,
  message: "Too many sign-in attempts. Please wait 15 minutes.",
});

router.post("/login", loginLimit, (req, res) => {
  const password = req.body && req.body.password;
  if (typeof password !== "string" || !passwordMatches(password)) {
    return res.status(401).json({ error: "Incorrect password." });
  }
  purgeSessions.run(Date.now());
  const token = crypto.randomBytes(32).toString("base64url");
  const ttl = SESSION_HOURS * 3600 * 1000;
  insertSession.run(hashToken(token), Date.now() + ttl);
  res.cookie(COOKIE, token, cookieOptions(ttl));
  res.json({ ok: true });
});

router.post("/logout", (req, res) => {
  const token = readCookie(req, COOKIE);
  if (token) deleteSession.run(hashToken(token));
  res.clearCookie(COOKIE, cookieOptions(0));
  res.json({ ok: true });
});

router.get("/me", requireAdmin, (req, res) => res.json({ ok: true }));

/* Everything below requires a signed-in admin */
router.use(requireAdmin);

/* ---------- Dashboard stats ---------- */
router.get("/stats", (req, res) => {
  const today = toISO(new Date());
  const one = (sql, ...args) => Object.values(db.prepare(sql).get(...args))[0];

  res.json({
    pending: one("SELECT COUNT(*) FROM bookings WHERE status = 'pending'"),
    today: one("SELECT COUNT(*) FROM bookings WHERE date = ? AND status IN ('pending','confirmed')", today),
    upcoming: one("SELECT COUNT(*) FROM bookings WHERE date >= ? AND status IN ('pending','confirmed')", today),
    total: one("SELECT COUNT(*) FROM bookings"),
    unread: one("SELECT COUNT(*) FROM messages WHERE is_read = 0"),
    byService: db
      .prepare(
        "SELECT service, COUNT(*) AS count FROM bookings WHERE status != 'cancelled' GROUP BY service ORDER BY count DESC"
      )
      .all(),
    byLocation: db
      .prepare(
        "SELECT location, COUNT(*) AS count FROM bookings WHERE status != 'cancelled' GROUP BY location ORDER BY count DESC"
      )
      .all(),
  });
});

/* ---------- Bookings ---------- */
router.get("/locations", (req, res) => res.json({ locations: LOCATION_NAMES }));

function bookingQuery(q) {
  const where = [];
  const args = [];
  const today = toISO(new Date());

  if (BOOKING_STATUSES.includes(q.status)) {
    where.push("status = ?");
    args.push(q.status);
  }
  if (LOCATION_NAMES.includes(q.location)) {
    where.push("location = ?");
    args.push(q.location);
  }
  if (q.range === "upcoming") {
    where.push("date >= ?");
    args.push(today);
  } else if (q.range === "past") {
    where.push("date < ?");
    args.push(today);
  }
  const search = typeof q.q === "string" ? q.q.trim().slice(0, 100) : "";
  if (search) {
    where.push("(name LIKE ? OR email LIKE ? OR phone LIKE ? OR reference LIKE ?)");
    const like = `%${search.replace(/[%_]/g, "\\$&")}%`;
    args.push(like, like, like, like);
  }

  const order = q.range === "past" ? "date DESC, time DESC" : "date ASC, time ASC";
  const sql =
    "SELECT * FROM bookings" +
    (where.length ? " WHERE " + where.join(" AND ").replace(/LIKE \?/g, "LIKE ? ESCAPE '\\'") : "") +
    ` ORDER BY ${order} LIMIT 500`;
  return db.prepare(sql).all(...args);
}

router.get("/bookings", (req, res) => res.json({ bookings: bookingQuery(req.query) }));

router.get("/bookings.csv", (req, res) => {
  const rows = bookingQuery(req.query);
  const cols = ["reference", "status", "location", "date", "time", "service", "name", "email", "phone", "message", "created_at"];
  const esc = (v) => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\r\n");
  res.set("Content-Type", "text/csv; charset=utf-8");
  res.set("Content-Disposition", `attachment; filename="bookings-${toISO(new Date())}.csv"`);
  res.send("﻿" + csv);
});

router.patch("/bookings/:id", (req, res) => {
  const status = req.body && req.body.status;
  if (!BOOKING_STATUSES.includes(status)) return res.status(400).json({ error: "Invalid status." });
  try {
    const result = db
      .prepare("UPDATE bookings SET status = ?, updated_at = datetime('now') WHERE id = ?")
      .run(status, Number(req.params.id));
    if (!result.changes) return res.status(404).json({ error: "Booking not found." });
  } catch (err) {
    if (String(err.message).includes("UNIQUE")) {
      return res.status(409).json({ error: "Another active booking already holds this time slot at this location." });
    }
    throw err;
  }
  res.json({ booking: db.prepare("SELECT * FROM bookings WHERE id = ?").get(Number(req.params.id)) });
});

router.delete("/bookings/:id", (req, res) => {
  const result = db.prepare("DELETE FROM bookings WHERE id = ?").run(Number(req.params.id));
  if (!result.changes) return res.status(404).json({ error: "Booking not found." });
  res.json({ ok: true });
});

/* ---------- Messages ---------- */
router.get("/messages", (req, res) => {
  res.json({ messages: db.prepare("SELECT * FROM messages ORDER BY created_at DESC LIMIT 500").all() });
});

router.patch("/messages/:id", (req, res) => {
  const isRead = req.body && req.body.is_read ? 1 : 0;
  const result = db.prepare("UPDATE messages SET is_read = ? WHERE id = ?").run(isRead, Number(req.params.id));
  if (!result.changes) return res.status(404).json({ error: "Message not found." });
  res.json({ ok: true });
});

router.delete("/messages/:id", (req, res) => {
  const result = db.prepare("DELETE FROM messages WHERE id = ?").run(Number(req.params.id));
  if (!result.changes) return res.status(404).json({ error: "Message not found." });
  res.json({ ok: true });
});

module.exports = router;
