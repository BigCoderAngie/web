const { HOURS, SERVICES, LOCATION_NAMES, ONLINE_SERVICE, MAX_DAYS_AHEAD } = require("./config");

const pad = (n) => String(n).padStart(2, "0");
const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function parseISO(s) {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  // Reject impossible dates such as 2026-02-31
  return date.getMonth() === m - 1 && date.getDate() === d ? date : null;
}

const clean = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** All bookable start times for a date, ignoring existing bookings. */
function slotsFor(dateStr, now = new Date()) {
  const date = parseISO(dateStr);
  if (!date) return { error: "Invalid date." };

  const today = toISO(now);
  if (dateStr < today) return { error: "Please choose a future date." };

  const last = new Date(now);
  last.setDate(last.getDate() + MAX_DAYS_AHEAD);
  if (dateStr > toISO(last)) return { error: `Bookings open up to ${MAX_DAYS_AHEAD} days ahead.` };

  const hours = HOURS[date.getDay()];
  if (!hours) return { closed: true, slots: [] };

  const slots = [];
  for (let h = hours[0]; h < hours[1]; h++) {
    if (dateStr === today && h <= now.getHours()) continue;
    slots.push(`${pad(h)}:00`);
  }
  return { closed: false, slots };
}

function validateBooking(body = {}) {
  const data = {
    name: clean(body.name, 100),
    email: clean(body.email, 160).toLowerCase(),
    phone: clean(body.phone, 30),
    service: clean(body.service, 60),
    location: clean(body.location, 40),
    date: clean(body.date, 10),
    time: clean(body.time, 5),
    message: clean(body.message, 2000),
  };
  const errors = {};

  if (data.name.length < 2) errors.name = "Please enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.email = "Please enter a valid email address.";
  if (data.phone.replace(/\D/g, "").length < 7) errors.phone = "Please enter a valid phone number.";
  if (!SERVICES.includes(data.service)) errors.service = "Please choose a service.";
  if (!LOCATION_NAMES.includes(data.location)) errors.location = "Please choose a location.";
  else if (data.service === ONLINE_SERVICE && data.location !== "Online") {
    errors.location = "Online sessions take place by video. Please choose \"Online\" as the location.";
  }

  const avail = slotsFor(data.date);
  if (avail.error) errors.date = avail.error;
  else if (avail.closed) errors.date = "We're closed on Sundays. Please pick another day.";
  else if (!avail.slots.includes(data.time)) errors.time = "Please choose one of the available times.";

  return { data, errors, ok: Object.keys(errors).length === 0 };
}

function validateMessage(body = {}) {
  const data = {
    name: clean(body.name, 100),
    email: clean(body.email, 160).toLowerCase(),
    subject: clean(body.subject, 150),
    body: clean(body.body, 4000),
  };
  const errors = {};
  if (data.name.length < 2) errors.name = "Please enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) errors.email = "Please enter a valid email address.";
  if (data.body.length < 10) errors.body = "Please write a message of at least 10 characters.";
  return { data, errors, ok: Object.keys(errors).length === 0 };
}

module.exports = { slotsFor, validateBooking, validateMessage, toISO };
