# BinGo

On-demand waste collection, like Uber or Bolt, but for waste.

Residents request a pickup and negotiate a price. The nearest online collector accepts, and the resident tracks them live.

**Status:** In development (portfolio project, starting in Takoradi, Ghana)

## Documentation

- [Project brief](docs/project-brief.md)
- [User stories](docs/user-stories.md)
- [Data model](docs/data-model.md)

## Planned stack

- **Mobile:** Expo, React Native
- **Backend:** Node.js, Express, MongoDB (Mongoose), Socket.io
- **Auth and validation:** JWT, bcrypt, Zod

## Getting started (server)

```bash
cd server
npm init -y
npm i express mongoose cors dotenv bcrypt jsonwebtoken zod
npm i -D nodemon
cp .env.example .env    # then fill in your values
npm run dev
```

Add these to the `scripts` section of `server/package.json`:

```json
"dev": "nodemon src/index.js",
"start": "node src/index.js"
```

Check it works at `http://localhost:4000/health`.

## Roadmap

- [x] Project brief, user stories, data model
- [ ] Auth (signup, login)
- [ ] Collector profile and availability
- [ ] Pickup requests
- [ ] Negotiation and dispatch
- [ ] Live tracking and completion
- [ ] Ratings and history
- [ ] Mobile app
- [ ] Tests, deployment, demo
