# Turf Booking

Book sports turfs by the hour and pay online.

## The problem

Turfs are often booked by phone or message. Players can't see which hours are free, owners can double book a slot, and payments are hard to track. This app shows live availability, takes payment through Stripe and gives each role its own dashboard.

## Live links

| | Link |
|---|---|
| Client | `https://turf-court-frontend.vercel.app/` |
| Server health check | `https://turf-court-backend.onrender.com/api/v1/` |
| Client repo | `https://github.com/AbdullahAlTowsif/turf-court-frontend` |
| Server repo | `https://github.com/AbdullahAlTowsif/turf-court-backend` |

> The server runs on a free Render plan and sleeps when idle. The first request can take about a minute.

## Test logins

| Role | Email | Password |
|---|---|---|
| Admin | `admin@turf.com` | `ChangeMe123!` |
| Turf owner | `demo1@gmail.com` | `12345678` |
| Player | `demo2@gmail.com` | `12345678` |

Stripe test card: `4242 4242 4242 4242`, any future expiry date and any CVC.

## Roles

| Role | What they can do |
|---|---|
| Player | Browse turfs, book a slot, pay, cancel, view history and review completed bookings |
| Turf owner | Create, edit and delete their own turfs, approve, reject or complete bookings, view earnings |
| Admin | View stats, users and payments, change roles, block and unblock users |

## Features

- Email and password registration and login, plus Google login
- JWT access and refresh tokens with role-based route protection
- Redirect back to the intended page after login
- Turf listing with server-side search, filter, sort and pagination
- Hourly slot booking with no double booking
- Stripe Checkout, confirmed by a signed webhook
- Refunds when a paid booking is cancelled or rejected
- Reviews with create, read, update and delete
- A stats overview on every dashboard
- Validation on both client and server

## Booking flow

```
PENDING -> PAID -> APPROVED -> COMPLETED
   |         |
   +---------+--> CANCELLED
```

1. A player picks a slot. It is held as `PENDING` for 35 minutes.
2. Stripe's webhook marks it `PAID`.
3. The owner approves it, or rejects it and the player is refunded.
4. After the slot ends, the owner marks it `COMPLETED` and the player can review it.

## Tech stack

**Client:** Next.js 16, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, React Hook Form, Zod, Axios

**Server:** Node.js, Express 5, TypeScript, PostgreSQL, Prisma 7, Better Auth, JWT, Stripe, Zod

**Hosting:** Vercel (client), Render (server), Neon (database)

## Where the token is stored and why

Tokens are stored in `httpOnly` cookies, not in `localStorage`.

- JavaScript can't read `httpOnly` cookies, so an XSS attack can't simply steal the token.
- `sameSite: lax` reduces CSRF risk, and `secure` limits the cookies to HTTPS in production.
- The access token is short-lived and is renewed with a refresh token.
- A session row in the database lets the server revoke access on logout, block or role change.

## Design decision: the database prevents double booking

Checking whether a slot is free and then creating the booking is not enough. Two players can pass the check at the same moment.

Instead, a **partial unique index** covers `turfId`, `date` and `startHour`:

```prisma
@@unique([turfId, date, startHour], where: raw("status <> 'CANCELLED'"), map: "booking_active_slot_key")
```

PostgreSQL rejects the second booking and the API returns `409 Conflict`. Cancelled bookings are excluded, so their slots can be booked again.

## Run locally

You need Node.js 20.19 or later, PostgreSQL, a Stripe test account and a Google OAuth client.

### Server

```bash
npm install
cp .env.example .env    # fill in the values
npm run generate
npx prisma migrate deploy
npm run seed            # creates the admin
npm run dev
```

In a second terminal, forward Stripe events and put the printed `whsec_` value in `.env`:

```bash
npm run stripe:webhook
```

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `FRONTEND_URL`, `BETTER_AUTH_URL` | Client URL (`http://localhost:3000` locally) |
| `BETTER_AUTH_SECRET` | Better Auth secret, 32+ characters |
| `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET` | JWT secrets, 32+ characters |
| `ACCESS_TOKEN_EXPIRES_IN`, `REFRESH_TOKEN_EXPIRES_IN` | Token lifetimes, such as `1d` and `7d` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google login |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe payments |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Used by the admin seed |

Google redirect URI for local use: `http://localhost:3000/api/auth/callback/google`

### Client

Create `.env.local`:

```
NEXT_PUBLIC_API_BASE_URL=http://localhost:5000/api/v1
BACKEND_URL=http://localhost:5000
ACCESS_TOKEN_SECRET=same-value-as-server
```

Then run:

```bash
npm install
npm run dev
```