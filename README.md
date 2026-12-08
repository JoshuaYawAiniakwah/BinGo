# BinGo

On-demand waste collection, like Uber or Bolt, but for waste.

Residents request a pickup and negotiate a price. The nearest online collector accepts, and the resident follows them as they come.

**Status:** Backend complete, with 48 automated tests, and deployed. Mobile app next. (Portfolio project, starting in Takoradi, Ghana.)

**Live API:** https://bingo-api-eoru.onrender.com (try [/health](https://bingo-api-eoru.onrender.com/health))

## Why this exists

In Takoradi, waste collectors mostly work by word of mouth and agree prices in person. BinGo keeps that habit, with a haggling flow that fits how people already deal, and adds dispatch, live location, and a record of every job.

## Features

- Sign up as a **resident** or a **collector** (phone number login, hashed passwords, JWT)
- Collectors go online, share their location, and receive offers for nearby jobs
- **Dispatch:** a request is offered to the nearest free collector, then the next if they decline or do not answer in time
- **Price negotiation:** offer and counter-offer for up to 3 rounds, and the agreed price is locked before pickup
- **Pickup lifecycle:** accepted, on the way, arrived, collected, completed, with the server rejecting skipped steps
- Cash payment recording, collector tracking, and ratings in both directions
- **Live updates over Socket.io:** collectors hear about new offers instantly, and residents watch their collector move

## Live demo

The API runs on Render's free tier with a MongoDB Atlas free cluster. The free tier sleeps after about 15 minutes without traffic, so the first request after a quiet period can take up to a minute to wake it.

Try it from PowerShell:

```powershell
$base = "https://bingo-api-eoru.onrender.com"
Invoke-RestMethod -Method Post -Uri "$base/auth/signup" -ContentType "application/json" `
  -Body '{"name":"Your Name","phone":"0245550002","password":"ChooseAPassword1","role":"resident"}'
```

Or with curl:

```bash
curl -X POST https://bingo-api-eoru.onrender.com/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"name":"Your Name","phone":"0245550002","password":"ChooseAPassword1","role":"resident"}'
```

The response contains a token. Send it as `Authorization: Bearer <token>` to call the other endpoints listed in the API overview below.

## Documentation

- [Project brief](docs/project-brief.md)
- [User stories](docs/user-stories.md)
- [Data model](docs/data-model.md)
- [Negotiation and dispatch rules](docs/negotiation.md)
- [Real-time events](docs/realtime.md)

## Stack

- **Backend:** Node.js, Express, MongoDB (Mongoose), Socket.io, Zod, JWT, bcrypt
- **Tests:** Jest and Supertest, with a socket client for the real-time tests
- **Hosting:** Render (API) and MongoDB Atlas (database), both on free tiers
- **Planned:** an Expo / React Native mobile app

## Getting started (server)

You need Node.js and a MongoDB database (local MongoDB or Atlas).

```bash
git clone https://github.com/JoshuaYawAiniakwah/BinGo.git
cd BinGo/server
npm install
cp .env.example .env    # then fill in your values
npm run dev
```

Check it works at `http://localhost:4000/health`.

### Environment variables

| Name | Purpose |
|---|---|
| `PORT` | Port for the API (default 4000) |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random string used to sign tokens |

## Running the tests

Needs a local MongoDB. Tests use their own `bingo_test` database and never touch your development data.

```bash
cd server
npm test
```

`npm test` runs Jest with `--experimental-vm-modules`. The MongoDB driver (7.6 and later) loads a Node module with a dynamic `import()` that Jest's sandbox rejects without that flag, which otherwise makes the database handshake fail.

## API overview

| Area | Endpoints |
|---|---|
| Auth | `POST /auth/signup`, `POST /auth/login`, `GET /auth/me` |
| Collectors | `PUT /collectors/me/profile`, `GET /collectors/me`, `PATCH /collectors/me/status`, `PUT /collectors/me/location` |
| Requests | `POST /requests`, `GET /requests/mine`, `GET /requests/:id`, `POST /requests/:id/cancel` |
| Lifecycle | `POST /requests/:id/status`, `POST /requests/:id/payment`, `POST /requests/:id/confirm`, `GET /requests/:id/tracking`, `POST /requests/:id/rating` |
| Offers | `GET /offers/incoming`, `GET /offers/request/:requestId`, `POST /offers/:id/accept`, `POST /offers/:id/decline`, `POST /offers/:id/counter` |

Prices are whole numbers in pesewas (GH₵12.50 is `1250`).

## Live updates

Clients connect with the same login token as the REST API. Every action still goes through a REST endpoint, and sockets only send notifications, so a client that misses an event can recover by fetching the data again.

| Event | Sent to |
|---|---|
| `offer:new` | the collector an offer is for |
| `offer:updated` | the other side of a counter-offer |
| `offer:expired` | whoever should have answered an offer that lapsed |
| `request:updated` | resident and collector, on any status or price change |
| `collector:location` | the resident, while their collector is on the way |

To watch a user's events in the terminal while you try the API:

```bash
cd server
node scripts/listen.js <phone> <password>
```

Details and payloads are in [docs/realtime.md](docs/realtime.md).

## Roadmap

- [x] Project brief, user stories, data model
- [x] Auth (signup, login)
- [x] Collector profile and availability
- [x] Pickup requests
- [x] Negotiation and dispatch
- [x] Pickup lifecycle, cash payment, and ratings
- [x] Automated tests
- [x] Real-time updates (Socket.io)
- [x] Deployment and demo
- [ ] Mobile app
- [ ] CI with GitHub Actions (the workflow is written in `.github/workflows/test.yml`, waiting on an account billing issue)