# Care2Mind Psychology

Website, online booking system and staff dashboard for Care2Mind Psychology.

- **Frontend:** HTML, CSS and vanilla JavaScript in `public/`
- **Backend:** Node.js and Express (`server.js`, `src/`)
- **Database:** SQLite through Node's built-in `node:sqlite` module, so there is nothing native to compile

## Getting started

Requires **Node.js 22.13 or newer** (Node 24 recommended).

```bash
npm install
cp .env.example .env      # then set ADMIN_PASSWORD
npm start                 # or: npm run dev  (restarts on file changes)
```

- Website: http://localhost:3000
- Admin dashboard: http://localhost:3000/admin

If `ADMIN_PASSWORD` is not set, a temporary password is generated and printed in the terminal at startup.

## Features

**Public site**
- Six locations (Windhoek, Karibib, Rehoboth, Otjiwarongo, Gobabis, Mariental) plus Online, and each has its own calendar of slots
- Live availability: the time dropdown shows only the free slots for the chosen town and date
- Booking requests are saved to the database with a reference number such as `C2M-7K4QX9`, and the same slot can't be booked twice
- Contact form that saves messages to the admin inbox
- Validation in the browser and on the server, plus rate limiting on submissions
- Responsive design with an animated hero, stats band, testimonials carousel, toasts, scroll progress bar and back-to-top button

**Admin dashboard (`/admin`)**
- Password sign-in with an HTTP-only session cookie (8 hours), rate-limited
- Overview: pending, today, upcoming and unread counts, the next appointments, and bookings by service and by location
- Bookings: filter by upcoming, past or all, by status, by location, or by search; confirm, complete, cancel or restore, email the client, delete, and export to CSV
- Messages: read and unread states, reply by email, delete
- On phones the dashboard switches to a bottom tab bar and card layout

## API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/availability?location=Windhoek&date=YYYY-MM-DD` | Start times at that location on that day, and whether each is free |
| POST | `/api/bookings` | Create a booking request |
| POST | `/api/messages` | Send a contact message |
| POST | `/api/admin/login` · `/logout` | Sign in or out |
| GET | `/api/admin/stats` | Dashboard numbers |
| GET | `/api/admin/bookings` | List bookings (`range`, `status`, `location`, `q`) |
| GET | `/api/admin/bookings.csv` | CSV export with the same filters |
| PATCH / DELETE | `/api/admin/bookings/:id` | Change status, or delete |
| GET | `/api/admin/messages` | List messages |
| PATCH / DELETE | `/api/admin/messages/:id` | Mark as read or unread, or delete |

Office hours, services and locations live in `src/config.js`. Keep them in sync with the hours and services shown on the site.

## Deploying

The app needs a host that runs Node and keeps a persistent disk for the SQLite file (for example a VPS, Render or Railway with a volume). Set `NODE_ENV=production` and serve it over HTTPS so the admin cookie is secure-only. If it runs behind a reverse proxy, also set `TRUST_PROXY=1` so rate limiting sees real visitor IPs. Back up `data/care2mind.db` regularly.
