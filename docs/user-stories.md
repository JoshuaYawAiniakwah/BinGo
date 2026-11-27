# BinGo: User Stories (MVP)

Format: **As a** role, **I can** action, **so that** benefit. Each story has acceptance criteria (AC) that define "done".

## Epic 1: Accounts

**US-1 Sign up**
As a resident or collector, I can create an account with my name, phone number, password, and role, so that I can use the app.
- AC: Phone number must be unique.
- AC: Password is stored hashed, never in plain text.
- AC: Invalid input returns a clear error message.

**US-2 Log in**
As a user, I can log in with my phone number and password, so that I can access my account.
- AC: A successful login returns a token and my role.
- AC: Wrong credentials return a generic error.
- AC: Protected endpoints reject requests without a valid token.

**US-3 Collector profile**
As a collector, I can set up my profile (vehicle type, default tricycle), so that residents know who is coming.
- AC: Profile is created once and can be edited.
- AC: Only collectors can access collector endpoints.

## Epic 2: Collector availability

**US-4 Go online or offline**
As a collector, I can toggle online or offline, so that I only get offers when I'm ready to work.
- AC: Offline collectors never receive offers.
- AC: Going online requires location permission.

**US-5 Share location**
As an online collector, my location updates automatically, so that the nearest collector can be found.
- AC: Location is stored on the server and updated regularly.
- AC: The server can return online collectors within a given distance.

## Epic 3: Requesting a pickup

**US-6 Request a pickup**
As a resident, I can choose a load size (Small, Half, Full, Extra large), confirm my location, and enter the price I'm willing to pay, so that a collector can come.
- AC: Load size, location, and offered price are required. Photo and notes are optional.
- AC: Offered price must be a positive number.
- AC: A resident can have only one active request at a time.

**US-7 Cancel a request**
As a resident, I can cancel a request before the collector arrives, so that I'm not stuck if my plans change.
- AC: Cancellation is allowed until the status reaches "arrived".
- AC: The collector is notified.

## Epic 4: Negotiation and dispatch

**US-8 Receive an offer**
As an online collector, I see the nearest request with its load size, distance, and offered price, so that I can decide quickly.
- AC: The offer goes to the nearest online collector first.
- AC: If there's no response within a set time, it moves to the next nearest.
- AC: A collector sees only offers meant for them.

**US-9 Respond to an offer**
As a collector, I can accept, decline, or counter with my own price, so that we can agree fairly.
- AC: Accepting locks the offered price.
- AC: A counter sends my price to the resident.

**US-10 Respond to a counter**
As a resident, I can accept or decline a counter-offer, so that I stay in control of what I pay.
- AC: Accepting locks the countered price.
- AC: Declining returns the request to dispatch.
- AC: Negotiation stops after 3 rounds.

## Epic 5: Pickup and tracking

**US-11 Track the collector**
As a resident, I see the collector's live location and status (on the way, arrived), so that I know when to expect them.
- AC: The map updates without refreshing the screen.
- AC: Status changes appear for both users instantly.

**US-12 Complete the pickup**
As a collector, I mark the job collected, and as a resident, I confirm it, so that the job is closed.
- AC: Status flow is valid: searching, accepted, on the way, arrived, collected, completed.
- AC: Invalid status jumps are rejected by the server.
- AC: Payment is recorded as cash with status "paid" or "unpaid".

## Epic 6: History and trust

**US-13 View history**
As a user, I can see my past requests or jobs with price and date, so that I have a record.

**US-14 Rate each other**
As a resident or collector, I can rate the other person after completion, so that trust builds over time.
- AC: One rating per person per job.
- AC: Only completed jobs can be rated.

## Later (not in MVP)

Mobile Money payments, in-app chat, scheduled or recurring pickups, admin dashboard, typical price hints from real deals, photo upload for loads, collector verification.
