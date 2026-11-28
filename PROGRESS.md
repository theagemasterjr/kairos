# Progress

## Done (2026-11-27) — MVP v1
- Reference research (Mercury, Flighty) → DESIGN.md; tokens, fonts, AppFrame (Alt+Shift+K preview)
- Logic: store/persist, seed, scheduler (+self-check), cancellation recovery, sim, notifications, DemoPanel (Alt+Shift+D)
- UI kit, MockMap, ride components, AppShell; landing, auth, onboarding; parent + student portals
- Lead QA in browser (390 preview + 1275 desktop): hero, parent home, live (both portals, synced), cancellation → replacement accept, circle join → approval. Build, tsc, eslint clean.

## Fixes made in QA
MockMap zero-height bug · hero cards clipped on desktop · preview frame taller than short windows · DemoPanel moved outside the phone frame · live map framing accounts for overlays (fitTop/fitBottom) · removed cacheComponents/partialPrefetching (broke build) · lint (Sheet/Toaster/NotificationCenter) · kid name lists · "Awaiting confirmation" label.

## Visual overhaul v2 (2026-11-27, after founder feedback "bland, wrong phone size, random dark")
- Phone preview: real devices (iPhone 15 393×852, Pro Max 430×932, 13 mini 375×812) with island/buttons, uniformly scaled to fit; Alt+Shift+W cycles. Toasts/sheets render inside the device in preview (`useInPreview`).
- Landing rebuilt all-light: Aurora, rotating sundial Dial, word blur reveals, cursor-parallax 3D phone + depth cards, magnetic CTAs, activity marquee, sticky scroll-chapters How it works, light Scheduling, Safety bento with spotlight tiles + live mini demos, light final CTA.
- System: liquid-glass rim/specular, app-bg sky glow, display-serif page/section titles, gradient primary buttons with shine, iOS lens nav indicator, status-bar scrim, Flighty-style RideCard (origin → destination route line), luminous hero modules (parent + student), animated EmptyState, light auth/onboarding with aurora + blur step transitions.

## Desktop-first pass v3 (2026-11-27 — demo will be shown on desktop)
- MockMap: extruded building footprints, Apple-style gold avenues w/ centre lines, layered tree canopy, deeper bay + ripples + promenade, glowing route with travelling light pulse (`kx-comet`), headlight beam on the car, pulsing pickup / 3D dropoff pins, daylight/vignette overlay, `fitLeft` for side panels.
- Desktop layouts: parent home bento (hero | needs/stats/week, then 3-col today's rides, full-width carpool map), `WeekGlance` + `CarpoolMap` cards, wider 1320px canvas, live page frames route beside the panel (`useWide`), student home 2-col with live map card.
- Landing: `Beams` (animated network families → Kairos → activities) and `Showcase` (curved 3D carousel of 5 real screens, auto-advance, click/arrows/dots).

## Real 3D map + page upgrades v4 (2026-11-27)
- MockMap now = MapLibre GL 6 + OpenFreeMap Liberty vector tiles (no key, needs internet), restyled to Kairos palette, 3D building extrusions (×1.9 height, shown from z13), sky/fog, pitch 52–60, route glow + animated light sweep (line-gradient), same props API. Worker served from /public/maplibre (postinstall copies it).
- Geography: world units ⇄ lat/lng around Stevenson High School (geo.ll / toLngLat). Seed homes/places on real streets in Lincolnshire, Vernon Hills, Long Grove, Buffalo Grove, Indian Creek. 210 real driving routes baked from OSRM into src/lib/routes.json (`node scripts/bake-routes.mjs` to re-bake; unknown pairs draw straight).
- Pages: Schedule desktop week calendar (lanes, merged per activity, now-line, click to edit), Circles cover cards (3-col), Profile cover banner + NumberTicker stats.

## Known issues / next
- On short desktop windows the live map is mostly covered by the panels (fine at real phone height 844px). Consider a collapsible bottom panel.
- Seed is anchored to install date; late in the day "Next ride" can be a past 4 PM ride. Reset demo data daily or add a demo clock.
- Discover hides other circles of an activity once you've joined one (by design, empty-state copy could say so).
- Toasts shift when one auto-dismisses; tapping during that moment can hit the wrong toast.
- Onboarding pickup-preference / cross-street fields aren't stored (no field in ParentOnboardingInput).
- Student "request a change" only records the exception; doesn't message the parent.
- Notification toggles are local-only.
- Not checked in QA: 768px tablet layout, full onboarding click-through, schedule availability submit via UI (logic verified by agents).
