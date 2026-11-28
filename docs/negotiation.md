# BinGo: Negotiation and Dispatch

How a pickup request finds a collector and how the price gets agreed.

## Dispatch

1. A resident creates a request (`searching`) with an opening price.
2. The server finds the **nearest online collector** within 5 km who has not been asked yet and is not busy with another job.
3. That collector gets an **Offer** (round 1, from the resident) that lasts 20 seconds.
4. If the collector declines, or does not answer in time, the request moves to the next-nearest collector.
5. If nobody is left, the request becomes `no_collectors_found`.

## Negotiation

Each collector negotiates separately, with at most 3 rounds:

| Round | Made by | Can be answered with |
|---|---|---|
| 1 | Resident (opening price) | accept, decline, counter |
| 2 | Collector (counter) | accept, decline, counter |
| 3 | Resident (final counter) | accept, decline |

- **Accept** locks the price: the request gets `agreedPrice` and the `collector`, and becomes `accepted`.
- **Decline** or **expiry** moves the request on to the next collector.
- A counter from the collector gives the resident 60 seconds to answer.

## Design decisions

- **One collector at a time.** Fairer than broadcasting, and easier to reason about.
- **Expiry lives in the database** (`expiresAt`), and a sweep runs every 5 seconds. A server restart does not lose pending offers, which in-memory timers would.
- **Atomic claims.** Accepting, declining, and countering all "claim" the offer with one conditional database update, so two simultaneous actions cannot both succeed.
- **Only the right person can answer.** The offer's maker never answers it. Everyone else gets the same 404 as for a missing offer.

## Known limitations (for later)

- The sweep runs inside the API process. With several server instances it would move to a dedicated worker.
- Offers are fetched by polling until Socket.io is added.
