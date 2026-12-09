# Event Management System (MERN)

A full-stack event management platform built with MongoDB, Express, React, and Node.js, for planning and coordinating events (conferences, weddings, concerts, workshops, meetups).

Anyone can browse published events without an account. Logging in is only required to register for a ticket (attendee) or to create/manage events (organizer).

## Project structure

```
server/   Express + MongoDB REST API
client/   React (Vite) + Tailwind CSS SPA
```

## Setup

### 1. Backend

```bash
cd server
npm install
cp .env.example .env   # fill in MONGO_URI, JWT_SECRET, and (optionally) SMTP_* for email
npm run dev            # http://localhost:5000
```

Requires a running MongoDB instance (local `mongod` or a MongoDB Atlas connection string in `MONGO_URI`). If `SMTP_*` is left blank, emails are skipped and logged to the console instead — notifications are still recorded in-app.

Run the backend test suite (Jest + Supertest + an in-memory MongoDB, no external DB needed):

```bash
npm test
```

### 2. Frontend

```bash
cd client
npm install
cp .env.example .env   # VITE_API_URL should point at the backend
npm run dev            # http://localhost:5173
```

## Accounts & roles

Sign up as either:
- **Attendee** — browse events, register/buy tickets, view "My Tickets" (with a QR code), receive notifications.
- **Organizer** — create/edit/publish events, build an agenda, approve sponsor/exhibitor applications, post announcements, view per-event analytics.

## Feature map (back to the original requirements doc)

| Doc requirement | Implementation |
|---|---|
| Event planning (name, date, venue, type) | `Event` model + organizer create/edit form |
| Attendee registration & ticketing | `Registration` model, ticket types with quantity/price, mock checkout (no real payment gateway) |
| Schedule / agenda management | Embedded `agenda` array on `Event`, organizer agenda builder |
| Real-time attendee notifications | In-app `Notification` list (navbar) + email via Nodemailer on registration and schedule changes |
| Communication between organizers/attendees | `Announcement` model — organizer posts, registered attendees see them |
| Sponsorship & exhibitor management | `Sponsor` / `Exhibitor` models — public application form + organizer approve/reject |
| Analytics & reporting | `/api/analytics/:eventId` — registrations over time, revenue, ticket-type breakdown, sponsor/exhibitor counts, charted with Recharts |
| Mobile accessibility | Responsive Tailwind layout (no native app — out of scope for this build) |
| Security | bcrypt password hashing, JWT auth, helmet, rate-limited auth routes, input validation |
| Testing | Jest/Supertest suite covering auth and event/registration flows |

**Explicitly out of scope** (mentioned in the source doc but not built, to keep this a realistic BCA-project scope): native iOS/Android apps, Slack/Teams integration, venue floor-plan tools, a real payment gateway (ticket "purchase" is a mock checkout that still enforces ticket quantity limits).

## API overview

See `server/src/routes/*.js` for the full route list. Key resources:

- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `GET /api/events`, `GET /api/events/:id`, `POST/PUT/DELETE /api/events/:id` (organizer), `PATCH /api/events/:id/publish`
- `POST /api/events/:id/register` (attendee ticket purchase), `GET /api/registrations/me`
- `POST/PUT/DELETE /api/events/:id/agenda[/:itemId]`
- `GET/POST /api/events/:id/sponsors`, `PATCH /api/events/:id/sponsors/:sponsorId`
- `GET/POST /api/events/:id/exhibitors`, `PATCH /api/events/:id/exhibitors/:exhibitorId`
- `GET/POST /api/events/:id/announcements`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`
- `GET /api/analytics/:eventId` (organizer only)

## Verified

The full golden path (organizer signs up → creates and publishes an event with a ticket type → attendee signs up → browses the public listing → registers and receives a QR-coded ticket → organizer views analytics showing the registration and revenue) was run end-to-end in a real browser with zero console errors.
