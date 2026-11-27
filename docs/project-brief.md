# BinGo: Project Brief

> On-demand waste collection, like Uber or Bolt, but for waste.
> Status: Draft v1 (portfolio first, business later)

## 1. Problem

**Residents** have waste to dispose of but no reliable, on-demand way to get it collected. They can't see who is available, what it will cost, or when someone will arrive.

**Collectors** have a vehicle or labor but no steady flow of jobs. They rely on word of mouth and make wasted trips.

**Local context (Takoradi):** prices are negotiated in person between resident and collector. BinGo should fit that habit instead of replacing it.

## 2. Users

| Role | Goal |
|---|---|
| Resident | Get waste collected quickly, at an agreed price, and know when the collector will arrive |
| Collector | Receive nearby jobs, agree a fair price, and complete pickups efficiently |

## 3. Core flow (MVP)

1. Resident chooses how much waste there is (load size) and confirms the pickup location.
2. The resident enters the price they are willing to pay and requests the pickup.
3. The nearest online collector receives the offer and can accept, decline, or counter with their own price. If declined or unanswered, it goes to the next nearest collector.
4. On acceptance the price is locked. The resident watches the collector approach on a map with status updates.
5. The collector marks the job collected, the resident confirms, and both can rate each other.

## 4. Pricing model (MVP)

Prices are negotiated, as they are in person today. No price formula.

- The resident chooses a **load size** and enters an **offered price**.
- The collector can **accept**, **decline**, or **counter** with their own price.
- The resident accepts or declines a counter. Negotiation is capped at 3 rounds.
- The **agreed price is locked** on acceptance, before pickup.
- Payment is **cash**, recorded as data (`paymentMethod`, `paymentStatus`). No payment processing yet.
- Later: show a typical price range per load size, computed from real completed deals.

## 5. In scope (MVP)

- Signup and login with two roles (resident, collector)
- Resident: request a pickup (load size, location, optional photo and notes) and set an offer price. Load sizes are measured against a tricycle load: Small, Half, Full, Extra large
- Price negotiation: resident offer, collector accept, decline, or counter (maximum 3 rounds)
- Collector: go online/offline and share location
- Dispatch to the nearest online collector, with accept or decline
- Live tracking and status updates
- Request history for both roles
- Notifications for status changes
- Ratings after completion

## 6. Out of scope (for now)

- Mobile Money and card payments
- In-app chat
- Subscriptions and scheduled recurring pickups
- Admin dashboard
- Recycling marketplace and reward points
- Suggested typical prices (to be derived later from real completed deals)
- Waste type categories and sorting (revisit if recycling is added)

## 7. Success criteria (portfolio version)

- A working demo: request a pickup on one phone, accept it on another, and watch live tracking.
- Deployed API with a public link.
- Automated tests for the core logic (auth, negotiation, dispatch).
- Clear README with architecture diagram, screenshots or a demo video, and setup steps.
- Clean Git history with meaningful commit messages.

## 8. Planned stack

| Layer | Choice |
|---|---|
| Mobile | Expo, React Native, React Navigation |
| Backend | Node.js, Express |
| Database | MongoDB (Atlas) with Mongoose, `2dsphere` index for location queries |
| Real-time | Socket.io |
| Auth | JWT, bcrypt |
| Validation | Zod |

## 9. Open questions

- Resolved: tricycles are the most common collector vehicle, so the MVP assumes tricycle. A `vehicleType` field is stored for later.
- Resolved: residents mostly just want waste taken away, so the MVP uses load size only, with no waste-type selection.
- What units do people use locally to describe a load (bags, bins, wheelbarrow, tricycle load)? These become the load size options.
- How should a collector be verified before going online?
