# BinGo: Real-time Events

Live updates use Socket.io. The REST API stays the source of truth: every action still goes through its endpoint, and sockets only send notifications. A client that misses an event can recover with `GET /offers/incoming` or `GET /requests/:id`.

## Connecting

Use the same JWT as the REST API:

```js
import { io } from 'socket.io-client';

const socket = io('http://localhost:4000', { auth: { token } });
socket.on('ready', ({ userId, role }) => { /* connected */ });
socket.on('connect_error', (err) => { /* "Not authenticated" or "Invalid or expired token" */ });
```

Each user is placed in a private room (`user:<id>`), and events are sent to a person, never to everyone.

## Events (server to client)

| Event | Sent to | When | Payload |
|---|---|---|---|
| `offer:new` | collector | a request is offered to them | `{ offer, request }` |
| `offer:updated` | the other side | a counter-offer is made | `{ offer, request }` |
| `offer:expired` | whoever should have answered | an offer lapsed or its request was cancelled | `{ offerId, requestId }` |
| `request:updated` | resident and collector | any change of status or price (accepted, on the way, arrived, collected, completed, cancelled, no collectors found) | `{ request }` |
| `collector:location` | resident | the collector moves during an active job | `{ requestId, location: { latitude, longitude }, updatedAt }` |

`offer` holds `id`, `request`, `round`, `offeredBy`, `price` (pesewas), and `expiresAt`. `request` holds `id`, `status`, `loadSize`, `address`, `notes`, `location`, `offeredPrice`, `agreedPrice`, `paymentStatus`, `resident`, and `collector`.

## Design notes

- A failed notification never breaks the REST request that caused it.
- When sockets are not running (for example in the REST tests), emitting does nothing.
- `scripts/listen.js` prints a user's live events in the terminal, which is handy for demos and debugging.
