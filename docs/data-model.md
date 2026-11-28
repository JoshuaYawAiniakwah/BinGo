# BinGo: Data Model

## Entities

### User
| Field | Notes |
|---|---|
| `name` | |
| `phone` | Unique, used as login ID, stored as `+233XXXXXXXXX` |
| `passwordHash` | bcrypt hash, never the plain password |
| `role` | `resident` or `collector` |
| `createdAt` | |

### CollectorProfile (one per collector)
| Field | Notes |
|---|---|
| `user` | Reference to User |
| `vehicleType` | Default `tricycle` |
| `isOnline` | |
| `location` | GeoJSON point, `2dsphere` index |
| `locationUpdatedAt` | |
| `ratingAverage`, `ratingCount` | |

### PickupRequest
| Field | Notes |
|---|---|
| `resident` | Reference to User |
| `collector` | Empty until accepted |
| `loadSize` | `small`, `half`, `full`, `extra_large` (measured against a tricycle load) |
| `location` | GeoJSON point, plus `address` text |
| `notes` | Optional |
| `offeredPrice` | Resident's opening offer, in pesewas |
| `status` | See status flow below |
| `agreedPrice` | Empty until locked, stored in pesewas |
| `paymentMethod` | `cash` for now |
| `paymentStatus` | `unpaid` or `paid` |
| timestamps | created, accepted, on the way, arrived, collected, paid, completed, cancelled |

### Offer (one per negotiation step)
| Field | Notes |
|---|---|
| `request` | Reference to PickupRequest |
| `collector` | Reference to User |
| `round` | 1 to 3 |
| `offeredBy` | `resident` or `collector` |
| `price` | In pesewas |
| `status` | `pending`, `accepted`, `declined`, `countered`, `expired` |
| `expiresAt` | When the offer lapses if unanswered |
| `createdAt` | |

### Rating
| Field | Notes |
|---|---|
| `request` | Reference to PickupRequest |
| `from`, `to` | References to User |
| `score` | 1 to 5 |
| `comment` | Optional |

Unique per request and rater.

## Relationships

- A User has one CollectorProfile (if they are a collector).
- A User has many PickupRequests, as a resident or as the serving collector.
- A PickupRequest has many Offers and up to two Ratings.

## Request status flow

`searching` → `accepted` → `on_the_way` → `arrived` → `collected` → `completed`

A request can also become `cancelled` before `arrived`, or `no_collectors_found` when dispatch runs out of collectors. The server enforces this order and rejects invalid jumps.

## Design decisions

- **Phone number as login ID.** It is what people in Ghana use daily. OTP verification can come later.
- **Offers are separate records.** This keeps the full negotiation history, makes the 3-round cap easy to enforce, and lets dispatch remember which collectors were already asked.
- **Prices are whole numbers in pesewas** (GH₵12.50 is stored as 1250) to avoid decimal rounding bugs.
- **Locations are GeoJSON points with a `2dsphere` index**, so "online collectors within 3 km" is a single query.
- **The opening offer lives on the request.** An Offer needs a collector, but at request time no collector is chosen yet. So the resident's first price is stored on the request as `offeredPrice`, and Offer records are created when the request is sent to a specific collector.
