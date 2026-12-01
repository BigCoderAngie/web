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

// Where sessions take place. Each location has its own calendar of slots.
const LOCATIONS = [
  { name: "Windhoek", region: "Khomas" },
  { name: "Karibib", region: "Erongo" },
  { name: "Rehoboth", region: "Hardap" },
  { name: "Otjiwarongo", region: "Otjozondjupa" },
  { name: "Gobabis", region: "Omaheke" },
  { name: "Mariental", region: "Hardap" },
  { name: "Online", region: "Video session" },
];
const LOCATION_NAMES = LOCATIONS.map((l) => l.name);
const ONLINE_SERVICE = "Online Session";

const BOOKING_STATUSES = ["pending", "confirmed", "completed", "cancelled"];

// How far ahead people may book
const MAX_DAYS_AHEAD = 90;

module.exports = { HOURS, SERVICES, LOCATIONS, LOCATION_NAMES, ONLINE_SERVICE, BOOKING_STATUSES, MAX_DAYS_AHEAD };
