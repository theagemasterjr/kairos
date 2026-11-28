@AGENTS.md

# Kairos — MVP (SBT competition prototype)

Premium carpool discovery + weekly scheduling + live ride tracking for families. Discover → Coordinate → Track. No money changes hands. Prototype: everything mocked/local, no API keys.

## Stack & rules
Next.js 16 App Router · TS · Tailwind v4 (tokens in `src/app/globals.css` @theme) · `motion/react` · `lucide-react` · `zustand` (+persist → localStorage). **No other deps.** Native `<dialog>` for sheets/modals. Ponytail: fewest files, no speculative abstractions.
Next 16 has breaking changes — check `node_modules/next/dist/docs/` before using unfamiliar APIs (e.g. `params` is a Promise in pages).

## Must-follow conventions
- Design: read `DESIGN.md` (tokens, type, glass rules, motion). Use token classes only.
- **Container queries only** inside app UI (`@3xl:`, `@5xl:`), never `md:`/`lg:` — the Alt+Shift+K mobile preview depends on it. Heights via `var(--app-h)`, never `100vh`.
- State: one store `useKairos` (`src/lib/store.ts`), contract in `src/lib/types.ts`. Never keep duplicate copies of rides/notifications in component state. Selectors/derived helpers live in `src/lib/selectors.ts`.
- **No `position: fixed`** (the container-query frame becomes its containing block). Use `sticky`, or the top layer (`<dialog>`, `popover`) like Sheet/Toaster do. Floating map overlays: `absolute` inside the map's relative wrapper.
- All visible buttons must do something real (store action, navigation, or sheet).
- Location: never show a family's `home` outside an active ride; discovery shows neighborhood + distance only.

## Structure
```
src/app/                 / (landing) · /login · /signup · /onboarding/{parent,student}
src/app/parent/*         home · schedule · circles · circles/[id] · live · profile   (layout = AppShell)
src/app/student/*        home · schedule · live · messages · profile                 (layout = AppShell)
src/components/system/   AppFrame (preview), DemoPanel (hidden dev controls)
src/components/ui/       Button, Sheet, Segmented, Avatar, StatusPill, Logo, Toaster, NotificationCenter, …
src/components/map/      MockMap (SVG world, pan/zoom, markers, animated vehicle)
src/components/ride/     RideCard, EtaHero, DriverCard, RideTimeline, ChatThread
src/components/landing/  landing sections
src/lib/                 types, store, seed, scheduler (+check), geo, selectors, sim
```

## Shared APIs (use these — don't reimplement)
Components (`@/components/...`; all accept className):
- ui/Logo `Logo({size, withWordmark, tone:"ink"|"white"})`, `LogoMark` · ui/Button `Button({variant: primary|secondary|glass|ghost|danger, size: sm|md|lg, loading, icon, href})` · ui/Sheet `Sheet({open,onClose,title,action?})` (bottom sheet/dialog) · ui/Segmented `Segmented<T>({options:{value,label,icon?}[], value, onChange, ariaLabel, fullWidth})` · ui/Avatar `Avatar({user,size:xs..xl,status?})`, `AvatarStack({users,max,size})` · ui/StatusPill `StatusPill({status})`, `statusTone` · ui/Toggle `Toggle({checked,onChange,label})` · ui/Field `Field({label,hint,error})` + `Input`/`Select`/`Textarea` · ui/Chip `Chip({selected,onClick,icon})` · ui/EmptyState `EmptyState({title,body,action})` · ui/NotificationCenter (bell+sheet) · ui/cx (classnames)
- map/MockMap `MockMap({routes:{points,progress?,tone?}[], markers:{id,point,kind:pickup|dropoff|home|activity|student,label?}[], vehicle:{point,heading,label?}, fit:Point[], interactive, follow, onMarkerSelect, selectedId, fitPadding, controlsClassName, children=overlay})` — give it a height class.
- ride/EtaHero `({minutes, arrivalLabel, label, status, progress, tone:"light"|"aegean"})` · ride/DriverCard `({driver, vehicle, actions, compact})`, `PlateChip` · ride/RideTimeline `({status, times, orientation})` · ride/RideCard `({ride, activity, driver, passengers, isMeDriving, expanded, onClick, href})` · ride/ChatThread `({messages, users, meId, onSend, quickReplies, renderCard})`
- shell/AppShell (already wraps /parent/* and /student/* via their layout.tsx; handles auth guard + nav) · `PageHeader({title, subtitle, right})`
Store: `useKairos`, `useHydrated()` from `@/lib/store`. Render a quiet skeleton until hydrated.
Selectors (`@/lib/selectors`, first arg = whole state; they return NEW arrays → call inside `useMemo` on `const s = useKairos()`, never inside `useKairos(selector)`): currentUser, currentFamily, childrenOf(s,familyId), parentsOf, ridesForUser(s,userId,date?), todayRides(s,userId), nextRide, activeRideFor, pendingAssignments, slotsForWeek(s,userId,weekStart), occurrencesFor(s,studentId,weekStart), rideEta(ride), rideVehiclePoint(ride), nextStopOf(ride), recommendedCircles(s,familyId), unreadCount, threadsFor(s,userId), timeSavedHours(s,familyId), statusLabel(status), displayName(user), userEmail(s,user). Dates: `@/lib/dates`. `NEIGHBORHOODS` from `@/lib/seed`.
Demo: maya@kairos.demo (u_maya, parent, family f_alvarez, invite KAI-2048) · theo@kairos.demo (u_theo, student) · Mrs. Patel = u_priya · threads `t_${circleId}`, `t_ride_${rideId}`.

## Commands
`npm run dev` · `npm run build` · `npx tsc --noEmit` · `npm run lint` · `node --experimental-strip-types src/lib/scheduler.check.ts`

## Hidden dev controls
Alt+Shift+K mobile preview (Alt+Shift+W width) · Alt+Shift+D demo panel (portal switch, ride sim, reset).
