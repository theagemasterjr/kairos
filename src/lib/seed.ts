/* Deterministic demo data (fictional), generated relative to the real current date. */
import type { Circle, Enrollment, ID, KairosData, Membership, Message, Notification, Point, Ride, Thread, Weekday } from "./types";
import { addDays, atMs, dayName, fmtTime, todayISO, toMin, weekStart } from "./dates";
import { ll, milesBetween } from "./geo";
import { balanceTxsFor, candidatesFor, planWeek } from "./scheduler";
import { buildRideThread } from "./selectors";

export const DEMO = { parentId: "u_maya", studentId: "u_theo", familyId: "f_alvarez", communityId: "com_westbrook" } as const;

/** Anchor point per neighborhood — real towns around Stevenson High School (homes are fictional points). */
export const NEIGHBORHOODS: Record<string, Point> = {
  Lincolnshire: ll(42.194, -87.928), "Vernon Hills": ll(42.22, -87.95), "Long Grove": ll(42.185, -87.965),
  "Buffalo Grove": ll(42.177, -87.95), "Indian Creek": ll(42.2075, -87.925),
};

const SCHOOL = { name: "Stevenson High School", point: ll(42.1988, -87.9443) };
const FIELDHOUSE = { name: "Stevenson Fieldhouse", point: ll(42.2027, -87.9468) };
const ARTS = { name: "Indian Creek Arts Center", point: ll(42.209, -87.921) };

// k, family name, neighborhood, home, parent first, driver name, parent-last, kids, vehicle [make, model, color, seats], balance
const FAMS: [string, string, string, Point, string, string, [string, string][], [string, string, string, number], number][] = [
  ["alvarez", "Alvarez", "Lincolnshire", ll(42.1925, -87.9305), "Maya", "Ms. Alvarez", [["Theo", "11th"], ["Lena", "9th"]], ["Volvo", "XC90", "Silver", 4], 1],
  ["patel", "Patel", "Lincolnshire", ll(42.196, -87.925), "Priya", "Mrs. Patel", [["Anika", "11th"]], ["Honda", "Odyssey", "Pearl White", 7], -1],
  ["okafor", "Okafor", "Vernon Hills", ll(42.216, -87.956), "Ngozi", "Mrs. Okafor", [["Emeka", "10th"]], ["Toyota", "Highlander", "Blue", 6], 2],
  ["chen", "Chen", "Long Grove", ll(42.188, -87.97), "David", "Mr. Chen", [["Ethan", "11th"], ["Mia", "9th"]], ["Tesla", "Model Y", "Black", 5], -3],
  ["lindqvist", "Lindqvist", "Buffalo Grove", ll(42.177, -87.95), "Sofia", "Mrs. Lindqvist", [["Freya", "10th"]], ["Subaru", "Outback", "Green", 5], 4],
  ["haddad", "Haddad", "Vernon Hills", ll(42.223, -87.945), "Omar", "Mr. Haddad", [["Layla", "9th"], ["Zain", "11th"]], ["Kia", "Carnival", "Gray", 7], 1],
  ["brooks", "Brooks", "Long Grove", ll(42.183, -87.96), "Jasmine", "Ms. Brooks", [["Marcus", "10th"]], ["Ford", "Explorer", "Red", 6], -2],
  ["moreau", "Moreau", "Indian Creek", ll(42.2075, -87.927), "Camille", "Mrs. Moreau", [["Luc", "11th"]], ["Mazda", "CX-9", "White", 6], 0],
];

const ACTS: [string, string, { name: string; point: Point }, Weekday[], string, string, number][] = [
  ["fbla", "FBLA", SCHOOL, [1, 3], "15:30", "17:00", 210],
  ["debate", "Debate", SCHOOL, [0, 2], "15:45", "17:30", 280],
  ["vb", "Volleyball", FIELDHOUSE, [0, 1, 2, 3, 4], "16:00", "18:00", 25],
  ["rob", "Robotics", SCHOOL, [5], "10:00", "13:00", 160],
  ["orch", "Youth Orchestra", ARTS, [6], "14:00", "16:00", 320],
];

const KIDS_ACTS: Record<string, string[]> = {
  Theo: ["fbla", "debate", "vb", "rob", "orch"], Lena: ["vb"], Anika: ["fbla", "debate", "vb", "rob", "orch"], Emeka: ["fbla", "debate", "vb"],
  Ethan: ["fbla", "debate", "vb", "rob"], Mia: ["vb"], Freya: ["fbla", "vb", "orch"], Layla: ["vb", "debate"], Zain: ["debate", "fbla"],
  Marcus: ["fbla", "vb", "rob"], Luc: ["fbla", "vb", "debate", "orch"],
};

// id, activity, name, neighborhood, member family keys. A family is in at most one circle per activity.
const CIRCLES: [string, string, string, string, string[]][] = [
  ["fbla_hh", "fbla", "Lincolnshire FBLA", "Lincolnshire", ["alvarez", "patel", "chen"]],
  ["fbla_om", "fbla", "Long Grove FBLA", "Long Grove", ["brooks", "moreau"]],
  ["fbla_lh", "fbla", "Buffalo Grove FBLA", "Buffalo Grove", ["lindqvist", "haddad"]],
  ["deb_cp", "debate", "Vernon Hills Debate", "Vernon Hills", ["okafor", "haddad", "patel"]],
  ["deb_bv", "debate", "Indian Creek Debate", "Indian Creek", ["moreau", "chen"]],
  ["vb_hh", "vb", "Lincolnshire Volleyball", "Lincolnshire", ["alvarez", "patel", "haddad"]],
  ["vb_om", "vb", "Long Grove Volleyball", "Long Grove", ["chen", "brooks", "okafor"]],
  ["vb_lh", "vb", "Buffalo Grove Volleyball", "Buffalo Grove", ["lindqvist", "moreau"]],
  ["rob_hh", "rob", "Lincolnshire Robotics", "Lincolnshire", ["alvarez", "patel", "chen"]],
  ["rob_bv", "rob", "Indian Creek Robotics", "Indian Creek", ["moreau", "brooks"]],
  ["orc_bv", "orch", "Indian Creek Youth Orchestra", "Indian Creek", ["alvarez", "patel", "moreau", "lindqvist"]],
];

const uidOf = (first: string) => `u_${first.toLowerCase()}`;

export function createSeed(): KairosData {
  const now = Date.now();
  const today = todayISO();
  const H = 3600_000;
  const d: KairosData = {
    users: {}, families: {}, vehicles: {}, communities: {}, activities: {}, enrollments: [], exceptions: [], circles: {}, memberships: [],
    availability: [], usualAvailability: {}, submittedWeeks: {}, rides: {}, balanceTx: [], threads: {}, messages: [], lastRead: {}, notifications: [],
  };
  d.communities[DEMO.communityId] = { id: DEMO.communityId, name: "Stevenson High School", place: SCHOOL };

  FAMS.forEach(([k, name, nb, home, pf, dn, kids, [make, model, color, seats], balance], i) => {
    const fid = `f_${k}`;
    const pid = uidOf(pf);
    d.users[pid] = { id: pid, familyId: fid, role: "parent", firstName: pf, lastName: name, driverName: dn, avatarHue: (i * 47 + 20) % 360 };
    kids.forEach(([first, grade], j) => {
      d.users[uidOf(first)] = { id: uidOf(first), familyId: fid, role: "student", firstName: first, lastName: name, grade, avatarHue: (i * 47 + j * 31 + 120) % 360 };
    });
    d.vehicles[`v_${k}`] = { id: `v_${k}`, familyId: fid, make, model, color, plate: `KAI ${100 + i * 37}`, seats };
    d.families[fid] = {
      id: fid, name, neighborhood: nb, home: { name: `${name} home`, point: home }, parentIds: [pid], studentIds: kids.map(([f]) => uidOf(f)),
      vehicleId: `v_${k}`, approvedDriverIds: [], balance, email: `${pf.toLowerCase()}@kairos.demo`, ...(k === "alvarez" ? { inviteCode: "KAI-2048" } : { inviteCode: `KAI-${3000 + i * 111}` }),
    };
  });

  for (const [k, name, place, days, start, end, hue] of ACTS) d.activities[`a_${k}`] = { id: `a_${k}`, communityId: DEMO.communityId, name, place, days, start, end, hue };
  for (const [first, acts] of Object.entries(KIDS_ACTS)) {
    for (const a of acts) d.enrollments.push({ id: `e_${first.toLowerCase()}_${a}`, studentId: uidOf(first), activityId: `a_${a}`, needsDropoff: true, needsPickup: true } satisfies Enrollment);
  }

  const alv = d.families.f_alvarez;
  for (const [id, a, name, nb, members] of CIRCLES) {
    const act = d.activities[`a_${a}`];
    const ids = members.map((m) => `f_${m}`);
    const homes = ids.map((f) => d.families[f].home.point);
    const c = { x: homes.reduce((n, p) => n + p.x, 0) / homes.length, y: homes.reduce((n, p) => n + p.y, 0) / homes.length };
    const circle: Circle = {
      id: `c_${id}`, activityId: act.id, name, neighborhood: nb, memberFamilyIds: ids, capacity: 6 + (id.length % 3),
      distanceMi: milesBetween(alv.home.point, c), routeOverlap: Math.round(Math.max(0.2, 1 - milesBetween(alv.home.point, c) / 4) * 100) / 100, createdBy: ids[0],
    };
    d.circles[circle.id] = circle;
    ids.forEach((f) => d.memberships.push({ id: `m_${id}_${f}`, circleId: circle.id, familyId: f, status: "approved", approvals: [], declines: [], requestedAt: now - 20 * 24 * H } satisfies Membership));
    // families approve all fellow circle members as drivers by default
    for (const f of ids) for (const g of ids) if (f !== g) for (const p of d.families[g].parentIds) if (!d.families[f].approvedDriverIds.includes(p)) d.families[f].approvedDriverIds.push(p);
  }
  // pending: Okafor asked to join Alvarez's FBLA circle
  d.memberships.push({ id: "m_fbla_hh_okafor", circleId: "c_fbla_hh", familyId: "f_okafor", status: "pending", approvals: [], declines: [], requestedAt: now - 2 * H });

  /* Usual availability: each shape (circle|weekday|direction) is covered by two non-Maya parents, round-robin → 2–5 shapes per parent per circle. */
  const maya = DEMO.parentId;
  const usual = (u: ID, key: string) => ((d.usualAvailability[u] ||= {})[key] = true);
  for (const c of Object.values(d.circles)) {
    const act = d.activities[c.activityId];
    const ps = c.memberFamilyIds.flatMap((f) => d.families[f].parentIds).filter((p) => p !== maya);
    let j = 0;
    for (const wd of act.days) for (const dir of ["dropoff", "pickup"]) {
      usual(ps[j % ps.length], `${c.id}|${wd}|${dir}`);
      usual(ps[(j + 1) % ps.length], `${c.id}|${wd}|${dir}`);
      j++;
    }
  }
  for (const key of ["c_fbla_hh|1|dropoff", "c_fbla_hh|3|dropoff", "c_vb_hh|4|pickup"]) usual(maya, key);

  /* Rides: this week + next week */
  const ws0 = weekStart(today), ws1 = addDays(ws0, 7);
  for (const ws of [ws0, ws1]) Object.assign(d.rides, planWeek(d, ws));

  // earlier days: completed with Ride Balance; uncovered leftovers vanish
  for (const r of Object.values(d.rides)) {
    if (r.date >= today) continue;
    if (!r.driverId) { delete d.rides[r.id]; continue; }
    r.status = "completed";
    r.pickedUpIds = [...r.passengerIds];
    r.droppedOffIds = [...r.passengerIds];
    // history only: cached family balances above are the *current* balances, so earlier txs are not re-applied
    d.balanceTx.push(...balanceTxsFor(d, r, atMs(r.date, r.time) + 1800_000));
  }
  for (const r of Object.values(d.rides)) if (r.status === "scheduled") r.status = "confirmed";

  const reassignClashes = (userId: ID, keep: Ride) => {
    for (const r of Object.values(d.rides)) {
      if (r.id === keep.id || r.driverId !== userId || r.date !== keep.date || r.status === "completed") continue;
      if (Math.abs(toMin(r.time) - toMin(keep.time)) >= 90) continue;
      r.declinedBy.push(userId);
      const next = candidatesFor(d, { ...r, driverId: undefined })[0];
      r.driverId = next;
      r.status = next ? "confirmed" : "uncovered";
    }
  };

  // today: Mrs. Patel picks Theo (and the other circle kids) up from his activity — the live-sim ride
  const pickups = Object.values(d.rides).filter((r) => r.date === today && r.direction === "pickup" && r.passengerIds.includes(DEMO.studentId)).sort((a, b) => toMin(a.time) - toMin(b.time));
  const patelRide = pickups[0];
  const patel = uidOf("Priya");

  // Maya's pending assignment: a drop-off today or tomorrow, at least 90 min from the Patel ride
  const tomorrow = addDays(today, 1);
  const pool = Object.values(d.rides)
    .filter((r) => r.direction === "dropoff" && r.id !== patelRide.id && (r.date === today || r.date === tomorrow) && r.passengerIds.some((p) => d.users[p].familyId === alv.id))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const mayaRide = pool.find((r) => r.date !== today || Math.abs(toMin(r.time) - toMin(patelRide.time)) >= 90) ?? pool[0];
  if (mayaRide) {
    mayaRide.driverId = maya;
    mayaRide.status = "scheduled";
    reassignClashes(maya, mayaRide);
  }
  patelRide.driverId = patel;
  patelRide.status = "confirmed";
  reassignClashes(patel, patelRide);
  // keep Maya a realistic replacement for the Patel ride (replacement demo)
  d.availability.push({ userId: maya, slotId: patelRide.id, available: true });

  for (const r of [patelRide, mayaRide]) if (r) { const t = buildRideThread(d, r); d.threads[t.id] = t; }

  /* Submitted weeks: everyone but Maya's next week */
  for (const u of Object.values(d.users)) if (u.role === "parent") d.submittedWeeks[u.id] = u.id === maya ? [ws0] : [ws0, ws1];

  /* Circle threads */
  const actName = (r: Ride) => d.activities[r.activityId].name;
  const phrase = (r: Ride) => `${dayName(r.date)}'s ${actName(r)} ${r.direction === "dropoff" ? "drop-off" : "pickup"} at ${fmtTime(r.time)}`;
  let mi = 0;
  const msg = (threadId: ID, authorId: ID | "system", kind: Message["kind"], body: string, at: number, ref?: Message["ref"]) =>
    d.messages.push({ id: `m_seed_${mi++}`, threadId, authorId, kind, body, at, ref });
  const TEXT = [
    (n: string) => `Welcome to the ${n} circle! Please add your availability each Sunday so the week can be planned.`,
    () => "Thanks for setting this up. I can usually cover afternoon pickups.",
    () => "Does anyone know if practice runs long this week?",
    () => "Coach said we should wrap on time.",
    () => "I'll update my availability tonight.",
    () => "Thank you all, this makes weeknights so much easier.",
  ];
  for (const c of Object.values(d.circles)) {
    const tid = `t_${c.id}`;
    const ps = c.memberFamilyIds.flatMap((f) => d.families[f].parentIds);
    d.threads[tid] = { id: tid, kind: "circle", circleId: c.id, title: c.name, participantIds: ps } satisfies Thread;
    const upcoming = Object.values(d.rides).filter((r) => r.circleId === c.id && r.date >= today && r.driverId).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
    TEXT.forEach((t, i) => {
      msg(tid, ps[i % ps.length], "text", t(c.name), now - (8 - i) * H);
      if (i === 2 && upcoming) {
        const drv = d.users[upcoming.driverId!];
        msg(tid, "system", "assignment", `${drv.driverName ?? drv.firstName} is scheduled to drive ${phrase(upcoming)}.`, now - 5.5 * H, { rideId: upcoming.id });
      }
    });
    if (c.id === "c_fbla_hh") msg(tid, uidOf("Ngozi"), "membership", "The Okafor family requested to join this circle.", now - 2 * H, { membershipId: "m_fbla_hh_okafor" });
  }
  if (mayaRide) msg(`t_ride_${mayaRide.id}`, "system", "system", "Ride thread created. Parents and riders can message here.", now - H);
  msg(`t_ride_${patelRide.id}`, patel, "text", "Hi everyone, I've got the pickup today. I'll message when I'm on my way.", now - 3 * H);

  /* Notifications */
  let ni = 0;
  const note = (userId: ID, kind: Notification["kind"], title: string, body: string, agoH: number, read: boolean, extra: Partial<Notification> = {}) =>
    d.notifications.push({ id: `n_seed_${ni++}`, userId, kind, title, body, at: now - agoH * H, read, ...extra });
  const theo = DEMO.studentId;
  if (mayaRide) {
    const a = actName(mayaRide);
    note(maya, "assignment", "Can you drive?", `You're scheduled to drive ${dayName(mayaRide.date)}'s ${a} ${mayaRide.direction === "dropoff" ? "drop-off" : "pickup"} at ${fmtTime(mayaRide.time)}. Can you confirm?`, 0.4, false, { action: { type: "confirm_assignment", rideId: mayaRide.id }, href: "/parent/schedule" });
  }
  note(maya, "membership_request", "New join request", "The Okafor family would like to join Lincolnshire FBLA.", 2, false, { action: { type: "review_membership", membershipId: "m_fbla_hh_okafor" }, href: "/parent/circles/c_fbla_hh" });
  note(maya, "availability_reminder", "Share next week's availability", "Tell your circles when you can drive so the week can be planned.", 5, false, { href: "/parent/schedule" });
  note(maya, "ride_confirmed", "Ride confirmed", `Mrs. Patel confirmed ${patelRide.time >= "12:00" ? "this afternoon's" : "today's"} ${actName(patelRide)} pickup for Theo.`, 20, true, { href: "/parent/live" });
  note(maya, "message", "New message in Lincolnshire FBLA", "Priya: I'll update my availability tonight.", 30, true, { href: "/parent/circles/c_fbla_hh" });
  note(maya, "membership_approved", "Welcome to Lincolnshire Volleyball", "Your family was approved by the circle.", 72, true, { href: "/parent/circles/c_vb_hh" });
  note(theo, "ride_confirmed", "Ride home is set", `Mrs. Patel will pick you up after ${actName(patelRide)} today.`, 20, false, { href: "/student/live" });
  note(theo, "message", "New message", "Mrs. Patel: Hi everyone, I've got the pickup today.", 3, false, { href: "/student/messages" });
  note(theo, "picked_up", "Last week's ride", "You were dropped off safely.", 80, true);

  return d;
}

/** The seeded live-sim ride (Mrs. Patel driving Theo today). */
export function seedActiveRideId(d: KairosData): ID | null {
  const today = todayISO();
  return Object.values(d.rides).find((r) => r.date === today && r.driverId === "u_priya" && r.status === "confirmed" && r.passengerIds.includes(DEMO.studentId))?.id ?? null;
}
