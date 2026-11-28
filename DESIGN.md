# Kairos design spec — "Aegean Futurism"

Single source for visual decisions. Tokens live in `src/app/globals.css` (`@theme`) — use the Tailwind classes they generate (`bg-marble text-ink bg-aegean text-ink-3 rounded-xl shadow-soft` …). Never hard-code new hex values in components.

## Reference findings (inspected live 2026-11-27)
**Mercury** — Arcadia (UI, wt 420) + Arcadia Display (h1 52px / h2 42px, wt 480, lh 1.1–1.15, ls ~+0.01em) + Tiempos Headline serif accents. Pill buttons: 32–40px tall, radius 32–40px, 14–16px text, 0 16–20px padding; secondary pill = translucent `rgba(175,178,206,.2)`. Radii 4/8/12/16. Blur 20px on nav/overlays. Easing `cubic-bezier(.4,0,.2,1)`, `(.65,.05,.36,1)`, `(.76,0,.24,1)`. Hero: atmospheric full-bleed scene, centred headline + subcopy + inline CTA pair, then the real product UI on a device scrolls up into view. Very restrained, lots of air.
**Flighty** — SF Pro / Inter. h1 65px/78px wt 700 ls -1px; h2 56px/56px wt 700 ls -0.28px; small UI text 14px wt 500. Pill buttons radius 40–50px. Card radii 9/16px; device 35–70px. Signature layered shadow stack (5 layers at 3% alpha, see `--shadow-soft`). Glass: `rgba(255,255,255,.15)` + blur 5–18px. Hero: phone centred, real notification cards float around it fading toward the edges; a floating dark segmented pill switches which product phase the phone shows ("Preflight / At the airport / After landing"). Floating glass nav pill. Data shown huge and tabular (big times, codes).

**Translation for Kairos:** Flighty's information hierarchy for the app (huge ETA numerals, status colour, timeline, map first); Mercury's restraint and editorial calm for landing; Apple Liquid Glass for floating chrome only.

## Type
- UI: Inter (`font-sans`), features cv11/ss01. Display (landing headlines, select large app titles): Newsreader (`font-display`), wt 400–500, ls -0.02em. Do not use display serif for body or data.
- App scale (px): 12 meta · 13 small · 15 body · 17 emphasis/list title · 20 section · 24 page title (mobile) · 30 page title (desktop). Weights 400/500/600 (700 only for ETA numerals).
- ETA / times: `tnum`, wt 600–700, 44–64px, ls -0.03em (Flighty).
- Landing h1: `clamp(2.6rem, 6.2vw, 5.25rem)`, lh 1.02. h2: `clamp(2rem, 4vw, 3.25rem)`.
- No tracked uppercase eyebrows over every section. Sentence case labels.

## Colour use
Marble bg; white surfaces; ink text. Aegean = primary actions, selected nav, routes, active state. Glacier = soft selected/info fills. Gold = brand arch mark, small highlights, a single achievement accent — never essential text (use `text-gold-ink` if gold text is unavoidable). Status: ok (on time/confirmed/dropped off), warn (pending confirm/approaching late), danger (cancelled/uncovered), live (in-progress pulse).

## Surfaces
- `.card` — default container (white, hairline, soft shadow, radius 22). Prefer lists with dividers over card-per-item.
- `.glass` / `.glass-strong` — ONLY: bottom nav, map overlays, sheets/dialogs, toasts, FABs, segmented controls on imagery, landing device previews. `.glass-strong` whenever text sits on the map.
- `.glass-aegean` — hero "active ride" module, primary highlighted surface (max one per screen).
- Radii: controls 12, cards 22, sheets 28, pills 999. Device frame 44–48.
- No side-stripe borders, no gradient text, no nested cards, no identical icon-card grids.

## Greek motif
The arch: a semicircle/arch used as (a) logo mark, (b) a thin gold arc indicating time/progress (e.g. ETA ring, onboarding progress), (c) occasional arch-shaped image masks on landing. Circular geometry for avatars/markers. No columns, temples, meanders on every screen.

## Motion (motion/react)
- Springs: nav indicator / tabs `{type:"spring", stiffness:500, damping:40}`; sheets `{stiffness:380, damping:36}`.
- Tweens: 160ms micro, 240ms standard, 420ms reveal; ease `[0.16,1,0.3,1]` (expo-out). No bounce.
- Stagger list items 40ms. Shared-layout (`layoutId`) for nav indicator, segmented control, expanding cards.
- `MotionConfig reducedMotion="user"` is set globally. Content must be visible without JS animation (no opacity:0 gating that never resolves).

## Layout
- Mobile first (375–430). App uses **container queries only** (`@container app`): default = mobile, `@3xl:` (768) tablet, `@5xl:` (1024) desktop sidebar. Never use viewport `md:`/`lg:` inside the app (they would break the Alt+Shift+K preview). Landing may use container variants too (preferred).
- Height: use `min-h-[var(--app-h)]`, never `100vh`. Safe areas: `var(--safe-top)`, `var(--safe-bottom)`. Mobile pages pad bottom by `var(--nav-clear)`.
- Fixed elements are fine (they pin to the device frame in preview).
- Page gutters 20px mobile, 32px tablet+. Max content width 1120px.
- z-index: use `var(--z-*)` scale only.
