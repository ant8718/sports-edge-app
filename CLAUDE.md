# Sports Edge app

- **Keep How it works up to date.** Any change to what the app shows, how a pick or stake is decided, when prices are checked or when alerts are sent must update `aboutSheet` (and `howCall`, `HOW_TIPS`) in `app.js` in the same PR. The intro (`INTRO`) too if it's affected. If nothing on that page changes, say so in the PR.
- `RUNS` and `SCANS` in `app.js` copy the engine's `plan.py`. Change both.
- `countries.js` holds the countries, time zones, bookies and gambling help. Its bookies copy `country_books` in the engine (`db/migrations/054_country.sql`). Change both. Show times with `TZ`, never a fixed Sydney time.
- Every price someone could bet at needs `priceNote(legs, book)`: when it was checked, and to confirm it with the bookie.
- Each release bumps `CACHE` in `sw.js` and `APP_V` in `app.js`.
- Test with `node tests/smoke.js phone` and `node tests/smoke.js desktop`.
