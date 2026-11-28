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

You need Node.js and a MongoDB database (local MongoDB or Atlas).

```bash
git clone https://github.com/JoshuaYawAiniakwah/BinGo.git
cd BinGo/server
npm install
cp .env.example .env    # then fill in your values
npm run dev
```

Check it works at `http://localhost:4000/health`.
## Roadmap

- [x] Project brief, user stories, data model
- [x] Auth (signup, login)
- [x] Collector profile and availability
- [x] Pickup requests
- [x] Negotiation and dispatch
- [x] Pickup lifecycle, cash payment, and ratings
- [ ] Automated tests
- [ ] Real-time updates (Socket.io)
- [ ] Mobile app
- [ ] Deployment and demo
