# Kairos — MVP prototype

Carpool discovery, weekly scheduling and live ride tracking for families. Built for the SBT competition. Everything runs locally with simulated data — no accounts, API keys, maps or GPS services.

## Run it
```
npm install
npm run dev        # http://localhost:3000
```
Production check: `npm run build && npm start`.

## Demo
- Landing page → **Log in** → **Continue with demo account** → Parent or Student. (Or sign in with `maya@kairos.demo` / `theo@kairos.demo`, any password.)
- Normal path: **Get started** → sign up → onboarding. Onboarding has a **Skip setup** link.
- Student linking code for onboarding: `KAI-2048`.
- Demo data is generated relative to today's date and saved in the browser. If dates look stale, use **Reset all demo data**.

## Hidden controls
| Keys | What |
|---|---|
| Alt + Shift + K | Mobile preview (phone frame on desktop, real mobile layout) |
| Alt + Shift + W | Cycle preview width 375 / 390 / 430 |
| Alt + Shift + D | Demo panel |

Demo panel: switch Parent ⇄ Student (same ride, both sides), pick a ride, step its state (Depart → Approaching → Arrive → Pick up → Drop off → Complete), advance the route, play/pause the full ride, reset it, simulate a driver cancellation (replacement requests go to eligible parents — accept from the toast or the bell), and reset all data.

## What's simulated
Auth, locations/map, ETAs, other families' replies and approvals, notifications (in-app only). Background checks, identity and insurance verification are **not** implemented — they're future integrations.

## Code map
See `CLAUDE.md` (architecture + shared APIs), `DESIGN.md` (design system), `PROGRESS.md` (status).
Scheduler self-check: `node src/lib/scheduler.check.ts`.
