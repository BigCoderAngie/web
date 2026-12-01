const express = require("express");
const crypto = require("node:crypto");
const db = require("./db");
const rateLimit = require("./rateLimit");
const { SERVICES, LOCATIONS, LOCATION_NAMES } = require("./config");
const { slotsFor, validateBooking, validateMessage } = require("./validate");

const router = express.Router();

const submitLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: "You've sent several requests in a short time. Please wait a few minutes, or call us.",
});

const activeAt = db.prepare(
  "SELECT time FROM bookings WHERE location = ? AND date = ? AND status IN ('pending', 'confirmed')"
);

router.get("/services", (req, res) => res.json({ services: SERVICES, locations: LOCATIONS }));

// Which start times are still free on a given day at a given location
router.get("/availability", (req, res) => {
  const date = String(req.query.date || "");
  const location = String(req.query.location || "");
  if (!LOCATION_NAMES.includes(location)) return res.status(400).json({ error: "Please choose a location." });

  const result = slotsFor(date);
  if (result.error) return res.status(400).json({ error: result.error });
  if (result.closed) return res.json({ date, location, closed: true, slots: [] });

  const taken = new Set(activeAt.all(location, date).map((r) => r.time));
  res.json({
    date,
    location,
    closed: false,
    slots: result.slots.map((time) => ({ time, available: !taken.has(time) })),
  });
});

const insertBooking = db.prepare(`
  INSERT INTO bookings (reference, name, email, phone, service, location, date, time, message)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

function newReference() {
  // e.g. C2M-7K4QX9 – no 0/O/1/I to avoid confusion when read aloud
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let ref = "C2M-";
  for (const b of crypto.randomBytes(6)) ref += chars[b % chars.length];
  return ref;
}

router.post("/bookings", submitLimit, (req, res) => {
  const { data, errors, ok } = validateBooking(req.body);
  if (!ok) return res.status(422).json({ error: "Please check the highlighted fields.", errors });

  const reference = newReference();
  try {
    insertBooking.run(
      reference, data.name, data.email, data.phone, data.service, data.location, data.date, data.time, data.message
    );
  } catch (err) {
    if (String(err.message).includes("UNIQUE")) {
      return res.status(409).json({
        error: `Sorry, that time in ${data.location} was just booked by someone else. Please choose another time.`,
        errors: { time: "This time is no longer available." },
      });
    }
    throw err;
  }

  res.status(201).json({
    reference,
    name: data.name,
    service: data.service,
    location: data.location,
    date: data.date,
    time: data.time,
  });
});

const insertMessage = db.prepare(
  "INSERT INTO messages (name, email, subject, body) VALUES (?, ?, ?, ?)"
);

router.post("/messages", submitLimit, (req, res) => {
  const { data, errors, ok } = validateMessage(req.body);
  if (!ok) return res.status(422).json({ error: "Please check the highlighted fields.", errors });
  insertMessage.run(data.name, data.email, data.subject, data.body);
  res.status(201).json({ ok: true });
});

module.exports = router;
