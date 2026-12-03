/* Recording mode for the SBT Demo Day walkthrough. Inert unless this tab was switched on via /demo or by typing
   "demo" outside a text field. While on, the store persists to sessionStorage (same key), so the real
   localStorage data is never read or written, and a demo clock pins "today" to a Monday/Tuesday evening so the
   week ahead holds Wednesday's FBLA meeting and Friday's SBT session. */
import type { ID, KairosData, KairosSession, Ride, Weekday } from "./types";
import { addDays, atMs, toISO, weekdayOf, weekStart } from "./dates";
import { ll } from "./geo";
import { createSeed, DEMO, NEIGHBORHOODS } from "./seed";
import { balanceTxsFor, candidatesFor, generateSlots, planWeek } from "./scheduler";
import { buildRideThread } from "./selectors";

type S = KairosData & KairosSession;

const FLAG = "kairos-demo", CLOCK = "kairos-demo-clock", STAGE = "kairos-demo-stage", STORE = "kairos-v1";
const FAM = "f_reyes", PARENT = "u_elena", KID = "u_ava", CAR = "v_reyes", FBLA = "c_fbla_hh", SBT = "c_sbt_hh", SBT_ACT = "a_sbt", PRIYA = "u_priya";
export const DEMO_IDS = { family: FAM, parent: PARENT, kid: KID, fbla: FBLA, sbt: SBT, driver: PRIYA } as const;

const PROFILE = { first: "Elena", last: "Reyes", email: "elena.reyes@example.com", kid: "Ava", grade: "11th" };
const VEHICLE = { make: "Toyota", model: "Sienna", color: "Midnight Blue", plate: "KAI 418", seats: 6 };
/** Elena can drive Wednesdays and Thursdays (onboarding answer, schedule question, schedule summary). */
export const DRIVE_DAYS: Weekday[] = [2, 3];

const ss = (): Storage | null => {
  try { return typeof window === "undefined" ? null : window.sessionStorage; } catch { return null; }
};
export const isDemo = () => !!ss()?.getItem(FLAG);
const demoDay = () => ss()?.getItem(FLAG) ?? toISO(new Date());
/** The demo week: Wednesday FBLA (7:30 AM drop-off), Friday SBT (4:30 PM pickup). */
export const demoWeek = () => { const ws = weekStart(demoDay()); return { ws, today: demoDay(), wed: addDays(ws, 2), fri: addDays(ws, 4) }; };
export const rideIds = () => { const { wed, fri } = demoWeek(); return { drop: `${FBLA}|${wed}|dropoff`, pick: `${SBT}|${fri}|pickup` }; };
export const isAdvanced = () => ss()?.getItem(STAGE) === "friday";

/* ── demo clock: Date / Date.now shifted by a stored offset (real time still flows) ── */
const RealDate = Date;
let offset = 0;
function installClock() {
  offset = Number(ss()?.getItem(CLOCK)) || 0;
  if (globalThis.Date !== RealDate) return;
  globalThis.Date = new Proxy(RealDate, {
    construct: (T, args, nt) => Reflect.construct(T, args.length ? args : [RealDate.now() + offset], nt),
    apply: () => new RealDate(RealDate.now() + offset).toString(),
    get: (T, p) => (p === "now" ? () => RealDate.now() + offset : Reflect.get(T, p)),
  });
}
const setClock = (demoMs: number) => { offset = demoMs - RealDate.now(); ss()?.setItem(CLOCK, String(offset)); };
export const nudgeClock = (ms: number) => setClock(RealDate.now() + offset + ms);
/** Friday, a few minutes before SBT lets out. */
export const jumpToFriday = () => { setClock(atMs(demoWeek().fri, "16:24")); ss()?.setItem(STAGE, "friday"); };
if (isDemo()) installClock();

/** Fresh demo: next Monday/Tuesday, 7:20 PM, rebuilt data, reload at "/". */
export function startDemo(write?: (st: S) => void) {
  const s = ss();
  if (!s) return;
  const was = isDemo();
  let day = toISO(new RealDate());
  while (weekdayOf(day) > 1) day = addDays(day, 1);
  s.setItem(FLAG, day);
  for (const k of [STAGE, "kairos-signup"]) s.removeItem(k);
  installClock();
  setClock(atMs(day, "19:20"));
  const st = buildDemoState(day);
  if (was && write) write(st); // the running store persists to sessionStorage already
  else s.setItem(STORE, JSON.stringify({ state: st, version: 1 }));
  window.location.replace("/");
}

export function exitDemo() {
  const s = ss();
  for (const k of [FLAG, CLOCK, STAGE, STORE, "kairos-signup"]) s?.removeItem(k);
  window.location.replace("/");
}

/* ── prefill ── */
export const demoSignup = () => (isDemo() ? { name: `${PROFILE.first} ${PROFILE.last}`, email: PROFILE.email, password: "kairos-sbt-2026" } : null);
export function demoOnboarding() {
  if (!isDemo()) return null;
  return {
    firstName: PROFILE.first, lastName: PROFILE.last, email: PROFILE.email, familyName: PROFILE.last, neighborhood: "Lincolnshire",
    kids: [{ firstName: PROFILE.kid, grade: PROFILE.grade }], communityId: DEMO.communityId, cross: "Half Day Rd & Riverwoods Rd",
    activities: [{ id: "a_fbla", needsDropoff: true, needsPickup: false }, { id: SBT_ACT, needsDropoff: false, needsPickup: true }],
    car: { ...VEHICLE }, usualDays: DRIVE_DAYS, circleIds: [FBLA, SBT],
  };
}

/* ── data ── */
const clone = (s: S): S => {
  const o: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(s)) if (typeof v !== "function") o[k] = v;
  return structuredClone(o) as unknown as S;
};
const parentsIn = (d: KairosData, circleId: ID) => d.circles[circleId].memberFamilyIds.flatMap((f) => d.families[f].parentIds);
const approveEachOther = (d: KairosData, ids: ID[]) => {
  for (const f of ids) for (const g of ids) if (f !== g) for (const p of d.families[g].parentIds) if (!d.families[f].approvedDriverIds.includes(p)) d.families[f].approvedDriverIds.push(p);
};
const fallbackDriver = (d: KairosData, r: Ride, not?: ID) => {
  const ps = parentsIn(d, r.circleId).filter((p) => p !== not);
  return ps[(weekdayOf(r.date) + (r.direction === "pickup" ? 1 : 0)) % ps.length];
};

function buildDemoState(D: string): S {
  const d = createSeed(); // runs on the demo clock, so "today" is D
  const H = 3600_000, now = Date.now(), ws0 = weekStart(D), W = addDays(ws0, 2), F = addDays(ws0, 4);
  const school = d.communities[DEMO.communityId].place;

  // nearby schools (onboarding choice; Stevenson stays first and selected)
  for (const [id, name, lat, lng] of [["com_bghs", "Buffalo Grove High School", 42.1446, -87.9628], ["com_mhs", "Mundelein High School", 42.265, -88.0005], ["com_whs", "Wheeling High School", 42.136, -87.926]] as const) {
    d.communities[id] = { id, name, place: { name, point: ll(lat, lng) } };
  }

  // activities: FBLA Wednesdays 7:30–8:30 AM, SBT Fridays 3:45–4:30 PM; Stevenson lists FBLA, SBT, Debate, Volleyball
  const A = d.activities;
  d.activities = {
    a_fbla: { ...A.a_fbla, days: [2], start: "07:30", end: "08:30" },
    [SBT_ACT]: { id: SBT_ACT, communityId: DEMO.communityId, name: "SBT", place: school, days: [4], start: "15:45", end: "16:30", hue: 160 },
    a_debate: A.a_debate, a_vb: A.a_vb,
    a_rob: { ...A.a_rob, communityId: "com_other" }, a_orch: { ...A.a_orch, communityId: "com_other" },
  };
  // FBLA meets before school (drop-off only); SBT ends after school (pickup only)
  for (const e of d.enrollments) if (e.activityId === "a_fbla") e.needsPickup = false;
  d.enrollments.push({ id: `e_${KID}_fbla`, studentId: KID, activityId: "a_fbla", needsDropoff: true, needsPickup: false });
  for (const s of [KID, "u_anika", "u_emeka", "u_freya"]) d.enrollments.push({ id: `e_${s}_sbt`, studentId: s, activityId: SBT_ACT, needsDropoff: false, needsPickup: true });

  // the family created on camera (onboarding is mapped onto it, see adoptSignup) — brand new, no circles yet
  d.users[PARENT] = { id: PARENT, familyId: FAM, role: "parent", firstName: PROFILE.first, lastName: PROFILE.last, driverName: `Ms. ${PROFILE.last}`, avatarHue: 14 };
  d.users[KID] = { id: KID, familyId: FAM, role: "student", firstName: PROFILE.kid, lastName: PROFILE.last, grade: PROFILE.grade, avatarHue: 268 };
  d.vehicles[CAR] = { id: CAR, familyId: FAM, ...VEHICLE };
  d.families[FAM] = {
    id: FAM, name: PROFILE.last, neighborhood: "Lincolnshire", home: { name: `${PROFILE.last} home`, point: NEIGHBORHOODS.Lincolnshire },
    parentIds: [PARENT], studentIds: [KID], vehicleId: CAR, approvedDriverIds: [], balance: 0, inviteCode: "KAI-4182", email: PROFILE.email,
  };
  d.usualAvailability[PARENT] = {};
  d.submittedWeeks[PARENT] = [];

  // circles: Lincolnshire FBLA = true neighbors (clear best match); Stevenson SBT
  d.circles[SBT] = { id: SBT, activityId: SBT_ACT, name: "Stevenson SBT", neighborhood: "Lincolnshire", memberFamilyIds: [], capacity: 6, distanceMi: 0, routeOverlap: 1, createdBy: "f_patel" };
  const setMembers = (id: ID, keys: string[]) => {
    const ids = keys.map((k) => `f_${k}`);
    d.circles[id].memberFamilyIds = ids;
    d.memberships = d.memberships.filter((m) => m.circleId !== id);
    for (const f of ids) d.memberships.push({ id: `m_${id}_${f}`, circleId: id, familyId: f, status: "approved", approvals: [], declines: [], requestedAt: now - 70 * 24 * H });
    approveEachOther(d, ids);
    const ps = parentsIn(d, id);
    d.threads[`t_${id}`] = { id: `t_${id}`, kind: "circle", circleId: id, title: d.circles[id].name, participantIds: ps };
    d.messages = d.messages.filter((m) => m.threadId !== `t_${id}`);
    for (const u of Object.values(d.usualAvailability)) for (const k of Object.keys(u)) if (k.startsWith(`${id}|`)) delete u[k];
    let j = 0;
    for (const wd of d.activities[d.circles[id].activityId].days) for (const dir of ["dropoff", "pickup"]) {
      for (const p of [ps[j % ps.length], ps[(j + 1) % ps.length]]) (d.usualAvailability[p] ||= {})[`${id}|${wd}|${dir}`] = true;
      j++;
    }
  };
  setMembers(FBLA, ["alvarez", "patel", "moreau"]);
  setMembers("c_fbla_om", ["brooks", "chen"]);
  setMembers("c_fbla_lh", ["lindqvist", "haddad"]);
  setMembers(SBT, ["patel", "okafor", "lindqvist"]);

  // this week: the other SBT kids have plans after Friday's session; drivers' answers give Elena Wednesday, Mrs. Patel Friday
  for (const s of ["u_anika", "u_emeka", "u_freya"]) d.exceptions.push({ id: `x_${s}_${F}`, studentId: s, activityId: SBT_ACT, date: F, attending: true, needsDropoff: false, needsPickup: false });
  for (const [u, slot, ok] of [["u_maya", `${FBLA}|${W}|dropoff`, true], ["u_camille", `${FBLA}|${W}|dropoff`, true], [PRIYA, `${FBLA}|${W}|dropoff`, false],
    [PRIYA, `${SBT}|${F}|pickup`, true], ["u_ngozi", `${SBT}|${F}|pickup`, false], ["u_sofia", `${SBT}|${F}|pickup`, false]] as const) {
    d.availability.push({ userId: u, slotId: slot, available: ok });
  }

  // rides for the FBLA and SBT circles: eight weeks of history, this week and next
  const mine = new Set([FBLA, "c_fbla_om", "c_fbla_lh", SBT]);
  const gone = new Set(Object.values(d.rides).filter((r) => mine.has(r.circleId)).map((r) => r.id));
  for (const id of gone) delete d.rides[id];
  d.balanceTx = d.balanceTx.filter((t) => !gone.has(t.rideId));
  d.messages = d.messages.filter((m) => !(m.ref?.rideId && gone.has(m.ref.rideId)));
  const view = { ...d, circles: Object.fromEntries([...mine].map((id) => [id, d.circles[id]])) };
  for (let w = -8; w <= 1; w++) Object.assign(d.rides, planWeek(view, addDays(ws0, w * 7)));
  const cut = atMs(D, "19:00");
  for (const r of Object.values(d.rides)) {
    if (!mine.has(r.circleId)) continue;
    if (r.circleId === FBLA && r.date === W) { r.driverId = undefined; r.status = "unassigned"; continue; }
    r.driverId ??= fallbackDriver(d, r);
    if (atMs(r.date, r.time) < cut) {
      r.status = "completed";
      r.pickedUpIds = [...r.passengerIds];
      r.droppedOffIds = [...r.passengerIds];
      d.balanceTx.push(...balanceTxsFor(d, r, atMs(r.date, r.time) + 1800_000));
    } else r.status = "confirmed";
  }
  // keep Mrs. Patel free around Friday's pickup
  for (const r of Object.values(d.rides)) {
    if (r.date !== F || r.driverId !== PRIYA || r.circleId === SBT) continue;
    r.declinedBy.push(PRIYA);
    r.driverId = candidatesFor(d, { ...r, driverId: undefined })[0] ?? fallbackDriver(d, r, PRIYA);
  }

  // Fair Share (Ride Balance): the new family is next up for Wednesday; Mrs. Patel has given the fewest SBT rides
  for (const [k, b] of [["patel", -1], ["alvarez", 5], ["moreau", 6], ["okafor", 2], ["lindqvist", 3]] as const) d.families[`f_${k}`].balance = b;

  // circle chat
  let mi = 0;
  const say = (circleId: ID, authorId: ID, body: string, agoH: number) => d.messages.push({ id: `m_demo_${mi++}`, threadId: `t_${circleId}`, authorId, kind: "text", body, at: now - agoH * H });
  say(FBLA, "u_maya", "Welcome to Lincolnshire FBLA! Meetings are Wednesdays at 7:30 AM, so we share morning drop-offs.", 300);
  say(FBLA, "u_camille", "Thank you! Luc loves not having to wake us up at 6:45 anymore.", 120);
  say(FBLA, PRIYA, "Reminder: please add your availability each Sunday so the week can be planned.", 26);
  say(SBT, PRIYA, "Welcome to Stevenson SBT! Sessions wrap at 4:30 on Fridays.", 400);
  say(SBT, "u_ngozi", "Emeka and Freya are staying for the pitch workshop this Friday, so they won't need a ride.", 30);
  say(SBT, PRIYA, "Anika too. I'm still happy to do the 4:30 pickup if anyone needs it.", 29);

  d.notifications = d.notifications.filter((n) => n.userId !== PARENT);
  return { ...d, currentUserId: null, demoParentId: PARENT, demoStudentId: KID, toasts: [], simPlaying: false, activeRideId: null };
}

/** Onboarding just created a family: keep what was entered, but continue as the prepared Reyes family. */
export function adoptSignup(s: S, pid: ID): S {
  const d = clone(s);
  const u = d.users[pid], f = d.families[u.familyId];
  const kid = d.users[f.studentIds[0]], car = f.vehicleId ? d.vehicles[f.vehicleId] : undefined;
  const me = d.users[PARENT], ava = d.users[KID], fam = d.families[FAM], v = d.vehicles[CAR];
  if (u.lastName !== me.lastName) me.driverName = `${u.firstName} ${u.lastName[0] ?? ""}.`;
  Object.assign(me, { firstName: u.firstName, lastName: u.lastName });
  Object.assign(fam, { name: f.name, email: f.email, home: { ...fam.home, name: `${f.name} home` } });
  if (kid) Object.assign(ava, { firstName: kid.firstName, lastName: u.lastName, grade: kid.grade });
  if (car) Object.assign(v, { make: car.make, model: car.model, color: car.color, plate: car.plate, seats: Math.max(car.seats, 4) });
  for (const id of [...f.parentIds, ...f.studentIds]) { delete d.users[id]; delete d.usualAvailability[id]; delete d.submittedWeeks[id]; }
  d.enrollments = d.enrollments.filter((e) => !f.studentIds.includes(e.studentId));
  if (f.vehicleId) delete d.vehicles[f.vehicleId];
  delete d.families[f.id];
  d.currentUserId = PARENT;
  return d;
}

/** Ava joins her circles' upcoming rides (Friday's pickup slot only exists once she's in). */
function syncRides(d: S) {
  const { ws, today } = demoWeek();
  const ids = [FBLA, SBT].filter((c) => d.circles[c].memberFamilyIds.includes(FAM));
  const view = { ...d, circles: Object.fromEntries(ids.map((c) => [c, d.circles[c]])) };
  for (const w of [ws, addDays(ws, 7)]) for (const slot of generateSlots(view, w)) {
    if (slot.date < today) continue;
    const r = d.rides[slot.id];
    if (!r) d.rides[slot.id] = slot;
    else if (r.status !== "completed" && !r.live) r.passengerIds = slot.passengerIds;
  }
}
export const withCircleRides = (s: S): S => { const d = clone(s); syncRides(d); return d; };

function join(d: S, id: ID) {
  const c = d.circles[id];
  if (c.memberFamilyIds.includes(FAM)) return;
  c.memberFamilyIds.push(FAM);
  const m = d.memberships.find((x) => x.circleId === id && x.familyId === FAM);
  if (m) m.status = "approved";
  else d.memberships.push({ id: `m_${id}_${FAM}`, circleId: id, familyId: FAM, status: "approved", approvals: [], declines: [], requestedAt: Date.now() });
  approveEachOther(d, c.memberFamilyIds);
  const t = d.threads[`t_${id}`];
  t.participantIds = [...new Set([...t.participantIds, ...d.families[FAM].parentIds])];
  d.messages.push({ id: `m_join_${id}`, threadId: t.id, authorId: "system", kind: "system", body: `The ${d.families[FAM].name} family joined ${c.name}.`, at: Date.now() });
}

/** Onboarding step 11: join the chosen circles straight away. */
export function joinCircles(s: S, ids: ID[]): S {
  const d = clone(s);
  for (const id of ids) if (d.circles[id]) join(d, id);
  syncRides(d);
  return d;
}

/** "Yes, I can drive Wednesday": week planned — Elena takes Wednesday's drop-off, Mrs. Patel is asked for Friday's pickup. */
function plan(d: S) {
  const { ws } = demoWeek(), { drop, pick } = rideIds();
  d.currentUserId = PARENT;
  join(d, FBLA); join(d, SBT);
  syncRides(d);
  if (!d.availability.some((a) => a.userId === PARENT && a.slotId === drop)) d.availability.push({ userId: PARENT, slotId: drop, available: true });
  for (const wd of DRIVE_DAYS) for (const c of [FBLA, SBT]) for (const dir of ["dropoff", "pickup"]) (d.usualAvailability[PARENT] ||= {})[`${c}|${wd}|${dir}`] = true;
  const done = (d.submittedWeeks[PARENT] ||= []);
  if (!done.includes(ws)) done.push(ws);
  Object.assign(d.rides, planWeek(d, ws));
  const r = d.rides[drop], p = d.rides[pick];
  r.driverId = PARENT;
  if (r.status !== "completed") r.status = "confirmed";
  p.driverId = PRIYA;
  if (p.status === "unassigned" || p.status === "uncovered") p.status = "scheduled";
  for (const x of [r, p]) { const th = buildRideThread(d, x); d.threads[th.id] = d.threads[th.id] ? { ...d.threads[th.id], participantIds: th.participantIds } : th; }
  for (const n of d.notifications) if (n.userId === PARENT && n.action) n.read = true;
}
export const answerYes = (s: S): S => { const d = clone(s); plan(d); return d; };

/** Everything up to Friday's pickup, whatever was (or wasn't) clicked through. Wednesday's drop-off is done. */
export function advanceToFriday(s: S): S {
  const d = clone(s);
  const { wed } = demoWeek(), { drop, pick } = rideIds();
  if (d.rides[drop]?.driverId !== PARENT || d.rides[pick]?.driverId !== PRIYA) plan(d);
  d.currentUserId = PARENT;
  const p = d.rides[pick];
  if (p.status === "scheduled") p.status = "confirmed";
  const r = d.rides[drop];
  if (r.status !== "completed") {
    r.status = "completed";
    r.pickedUpIds = [...r.passengerIds];
    r.droppedOffIds = [...r.passengerIds];
    for (const tx of balanceTxsFor(d, r, atMs(wed, "07:52"))) { d.balanceTx.push(tx); d.families[tx.familyId].balance += tx.delta; }
  }
  d.toasts = [];
  d.activeRideId = null;
  d.simPlaying = false;
  return d;
}
