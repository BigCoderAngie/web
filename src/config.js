/* Business rules shared by the API (keep in sync with the hours shown on the site). */

// Office hours per weekday (0 = Sunday): [openHour, closeHour] or null when closed.
// Sessions start on the hour; the last one starts an hour before closing.
const HOURS = {
  0: null,
  1: [8, 17], 2: [8, 17], 3: [8, 17], 4: [8, 17],
  5: [8, 15],
  6: [8, 13],
};

const SERVICES = [
  "Individual Therapy",
  "Couples Therapy",
  "Child Therapy",
  "Online Session",
  "Workshops",
  "Study Tools",
];

const BOOKING_STATUSES = ["pending", "confirmed", "completed", "cancelled"];

// How far ahead people may book
const MAX_DAYS_AHEAD = 90;

module.exports = { HOURS, SERVICES, BOOKING_STATUSES, MAX_DAYS_AHEAD };
