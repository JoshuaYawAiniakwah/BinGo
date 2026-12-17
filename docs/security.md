# BinGo: Security Notes

What the public API does to protect itself, and the trade-offs behind each choice.

## Measures

| Area | What is done |
|---|---|
| Passwords | Hashed with bcrypt, 8 to 72 characters (bcrypt ignores everything past 72 bytes) |
| Login | A fake hash is compared when the phone number is unknown, so response time does not reveal which accounts exist. The error message is the same for both cases |
| Tokens | JWTs signed with HS256, valid for 7 days, and verification only accepts HS256 |
| Rate limiting | Overall limit per address, a stricter one on failed logins, and one on signups. Successful logins are not counted |
| Headers | Helmet adds standard security headers, and the framework name is hidden |
| CORS | In production, browsers on other websites get no access. Mobile apps are unaffected, since CORS only applies to browsers |
| Input | Every body is validated with Zod, and ids are checked before use, so objects cannot be smuggled into database queries. Bodies are limited to 10 KB |
| Errors | Always JSON, with details kept in the server log and never sent to the client |
| Startup | The server refuses to start without `MONGODB_URI` and `JWT_SECRET`, and in production it requires a secret of at least 32 characters |
| Sockets | The same token is required to connect, each user is in a private room, and large messages are refused |
| Access | Every request and offer is checked against who is asking. Someone else's request returns the same 404 as one that does not exist |

## Rate limits

| Limit | Value |
|---|---|
| All requests | 600 per 15 minutes per address |
| Failed logins | 20 per 15 minutes per address |
| Signups | 20 per hour per address |

Many phones on a mobile network can share one public address, so the limits are deliberately generous. They are meant to stop floods and password guessing, not to meter normal use. If real users ever get blocked, raise the numbers in `src/app.js`.

## Running behind a proxy

On a host like Render, requests arrive through proxies, and the real client address is in the `X-Forwarded-For` header. The `TRUST_PROXY` setting tells Express how many proxies to trust. If it is too low, every client looks like the proxy and the rate limits become shared by everyone. If it is too high, clients could fake their address.
**Result for the live deployment:** on Render, requests pass through three proxies, so the service runs with `TRUST_PROXY=3`. This was verified with the check above: with 1, the server saw an internal Render address (so every client would have shared one rate limit), and with 3 it sees the real client address. If the hosting changes, repeat the check.

To find the right number:

1. Set `ENABLE_IP_DEBUG=true` and `TRUST_PROXY=1`, and redeploy.
2. Open `/debug/ip` from your own phone or browser and compare the `ip` field with your real address (for example from api.ipify.org).
3. If they differ, raise `TRUST_PROXY` by one and repeat.
4. Remove `ENABLE_IP_DEBUG` when done.

## Known limitations and next steps

- Limits are kept in memory, so they reset when the server restarts and are not shared between several server instances. A shared store such as Redis would fix that.
- Tokens cannot be revoked before they expire. Short-lived access tokens with refresh tokens would allow that.
- Phone numbers are not verified. A one-time code by SMS would prove ownership.
- No audit log of sensitive actions yet.
