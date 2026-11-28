/* Pure derived helpers. First arg `s` is the whole store state (or any KairosData & KairosSession). */
import type { Activity, Circle, Direction, ID, KairosData, KairosSession, Message, OccurrenceException, Point, Ride, RideStatus, Thread, User } from "./types";
import { addDays, fmtClock, todayISO, weekdayOf } from "./dates";
import { milesBetween, minutesFor, pathLength, pointAt } from "./geo";
import { availableFor, generateSlots, needsFor } from "./scheduler";

export type S = KairosData & KairosSession;

export const LIVE: RideStatus[] = ["departed", "approaching", "arrived", "picked_up", "in_transit", "dropped_off"];
export const isLive = (r: Ride) => LIVE.includes(r.status);

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const byTime = (a: Ride, b: Ride) => (a.date + a.time).localeCompare(b.date + b.time);

export const displayName = (u: User) => u.driverName ?? u.firstName;
export const userEmail = (s: KairosData, u: User) => {
  const f = s.families[u.familyId];
  return (u.role === "parent" && f?.parentIds[0] === u.id && f.email ? f.email : `${u.firstName}@kairos.demo`).toLowerCase();
};

export const currentUser = (s: S) => (s.currentUserId ? s.users[s.currentUserId] : undefined);
export const currentFamily = (s: S) => {
  const u = currentUser(s);
  return u ? s.families[u.familyId] : undefined;
};
export const childrenOf = (s: KairosData, familyId: ID): User[] => (s.families[familyId]?.studentIds ?? []).map((i) => s.users[i]);
export const parentsOf = (s: KairosData, familyId: ID): User[] => (s.families[familyId]?.parentIds ?? []).map((i) => s.users[i]);
/** Students a user is responsible for: parent → their children, student → themselves. */
const kidsOf = (s: KairosData, u: User) => (u.role === "parent" ? s.families[u.familyId].studentIds : [u.id]);

/** Rides where the user drives, rides, or is the parent of a rider. Sorted by date/time. */
export function ridesForUser(s: KairosData, userId: ID, date?: string): Ride[] {
  const u = s.users[userId];
  if (!u) return [];
  const kids = kidsOf(s, u);
  return Object.values(s.rides)
    .filter((r) => (!date || r.date === date) && (r.driverId === userId || r.passengerIds.some((p) => kids.includes(p))))
    .sort(byTime);
}
export const todayRides = (s: KairosData, userId: ID) => ridesForUser(s, userId, todayISO());

/** In-progress ride first, else the soonest not-yet-completed ride from today on. */
export function nextRide(s: KairosData, userId: ID): Ride | undefined {
  const today = todayISO();
  const open = ridesForUser(s, userId).filter((r) => r.date >= today && r.status !== "completed");
  return open.find(isLive) ?? open[0];
}

/** Ride to show on the live screen: the demo's active ride if it concerns this user, else any live ride. */
export function activeRideFor(s: S, userId: ID): Ride | undefined {
  const mine = ridesForUser(s, userId);
  const a = mine.find((r) => r.id === s.activeRideId);
  if (a && a.status !== "completed") return a;
  return mine.find(isLive);
}

export const pendingAssignments = (s: KairosData, userId: ID) =>
  Object.values(s.rides).filter((r) => r.driverId === userId && r.status === "scheduled").sort(byTime);

/** Next stop the vehicle hasn't finished yet. */
export function nextStopOf(r: Ride) {
  const done = (st: NonNullable<Ride["live"]>["stops"][number]) => st.studentIds.every((i) => (st.kind === "pickup" ? r.pickedUpIds : r.droppedOffIds).includes(i));
  return r.live?.stops.find((st) => !done(st));
}

export function rideEta(r: Ride) {
  const live = r.live;
  if (!live) return { minutes: 0, nextStop: "", arrivalLabel: "", distanceLabel: "" };
  const stop = nextStopOf(r) ?? live.stops[live.stops.length - 1];
  const units = Math.max(0, stop.at - live.progress) * pathLength(live.route);
  const minutes = units < 1 ? 0 : minutesFor(units);
  return {
    minutes,
    nextStop: stop.place.name,
    arrivalLabel: fmtClock(Date.now() + minutes * 60000),
    distanceLabel: `${((units / 1000) * 6).toFixed(1)} mi`,
  };
}

export const rideVehiclePoint = (r: Ride) => (r.live ? pointAt(r.live.route, r.live.progress) : undefined);

export const statusLabel = (st: RideStatus): string =>
  ({
    unassigned: "Finding a driver", scheduled: "Awaiting driver confirmation", confirmed: "Confirmed", departed: "On the way",
    approaching: "Almost there", arrived: "Driver has arrived", picked_up: "Picked up", in_transit: "In transit",
    dropped_off: "Dropped off", completed: "Completed", needs_driver: "Looking for a replacement driver", uncovered: "No driver found",
  })[st];

/** Weekly slots for a parent's circles, with their effective availability (explicit answer, else usual pattern). */
export function slotsForWeek(s: KairosData, userId: ID, ws: string) {
  const u = s.users[userId];
  if (!u) return [];
  const circles = Object.fromEntries(Object.values(s.circles).filter((c) => c.memberFamilyIds.includes(u.familyId)).map((c) => [c.id, c]));
  return generateSlots({ ...s, circles }, ws).map((slot) => {
    const ride = s.rides[slot.id] ?? slot;
    return {
      slotId: slot.id, ride, circle: circles[slot.circleId], activity: s.activities[slot.activityId], date: slot.date, direction: slot.direction as Direction, time: slot.time,
      available: availableFor(s, userId, slot), explicit: s.availability.some((a) => a.userId === userId && a.slotId === slot.id), mine: ride.driverId === userId,
    };
  }).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}

/** Student's week: enrollments (+ dated exceptions) merged with the rides covering each occurrence. */
export function occurrencesFor(s: KairosData, studentId: ID, ws: string) {
  const out: { date: string; activity: Activity; attending: boolean; needsDropoff: boolean; needsPickup: boolean; exception?: OccurrenceException; dropoff?: Ride; pickup?: Ride }[] = [];
  const rides = Object.values(s.rides);
  for (const e of s.enrollments.filter((x) => x.studentId === studentId)) {
    const activity = s.activities[e.activityId];
    for (let i = 0; i < 7; i++) {
      const date = addDays(ws, i);
      if (!activity?.days.includes(weekdayOf(date))) continue;
      const exception = s.exceptions.find((x) => x.studentId === studentId && x.activityId === e.activityId && x.date === date);
      const n = needsFor(s, studentId, e.activityId, date);
      const find = (direction: Direction) => rides.find((r) => r.date === date && r.activityId === e.activityId && r.direction === direction && r.passengerIds.includes(studentId));
      out.push({
        date, activity, exception, attending: n !== null,
        needsDropoff: exception?.needsDropoff ?? e.needsDropoff, needsPickup: exception?.needsPickup ?? e.needsPickup,
        dropoff: find("dropoff"), pickup: find("pickup"),
      });
    }
  }
  return out.sort((a, b) => (a.date + a.activity.start).localeCompare(b.date + b.activity.start));
}

/* ── Discovery ── */
function distToSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  const t = l2 ? clamp01(((p.x - a.x) * dx + (p.y - a.y) * dy) / l2) : 0;
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

/** Circles a family could join: shares an activity, not already in a circle for it. Never exposes member homes. */
export function recommendedCircles(s: KairosData, familyId: ID) {
  const fam = s.families[familyId];
  if (!fam) return [];
  const mine = new Set(s.enrollments.filter((e) => fam.studentIds.includes(e.studentId)).map((e) => e.activityId));
  const joined = new Set(Object.values(s.circles).filter((c) => c.memberFamilyIds.includes(familyId)).map((c) => c.activityId));
  const out: { circle: Circle; activity: Activity; score: number; overlap: number; distanceMi: number; spotsLeft: number; pending: boolean }[] = [];
  for (const c of Object.values(s.circles)) {
    if (!mine.has(c.activityId) || joined.has(c.activityId)) continue;
    const activity = s.activities[c.activityId];
    const homes = c.memberFamilyIds.map((f) => s.families[f]?.home.point).filter(Boolean) as Point[];
    const center = homes.length ? { x: homes.reduce((n, p) => n + p.x, 0) / homes.length, y: homes.reduce((n, p) => n + p.y, 0) / homes.length } : activity.place.point;
    const distanceMi = milesBetween(fam.home.point, center);
    const overlap = clamp01(1 - distToSegment(fam.home.point, center, activity.place.point) / 500);
    const proximity = clamp01(1 - distanceMi / 6);
    const left = clamp01((c.capacity - c.memberFamilyIds.length) / c.capacity);
    out.push({
      circle: c, activity, overlap, distanceMi, spotsLeft: Math.max(0, c.capacity - c.memberFamilyIds.length), score: overlap * 0.6 + proximity * 0.3 + left * 0.1,
      pending: s.memberships.some((m) => m.circleId === c.id && m.familyId === familyId && m.status === "pending"),
    });
  }
  return out.sort((a, b) => b.score - a.score);
}

/* ── Messaging / notifications ── */
export const unreadCount = (s: KairosData, userId: ID) => s.notifications.filter((n) => n.userId === userId && !n.read).length;

export function threadsFor(s: KairosData, userId: ID) {
  const msgsBy: Record<ID, Message[]> = {};
  for (const m of s.messages) (msgsBy[m.threadId] ||= []).push(m);
  return Object.values(s.threads)
    .filter((t) => t.participantIds.includes(userId))
    .map((thread) => {
      const msgs = msgsBy[thread.id] ?? [];
      const seen = s.lastRead[`${userId}|${thread.id}`] ?? 0;
      return { thread, last: msgs[msgs.length - 1], unread: msgs.filter((m) => m.at > seen && m.authorId !== userId).length };
    })
    .sort((a, b) => (b.last?.at ?? 0) - (a.last?.at ?? 0));
}

/** Pure builder for a ride's chat thread (driver + riders + their guardians). */
export function buildRideThread(s: KairosData, r: Ride): Thread {
  const kids = r.passengerIds.map((i) => s.users[i]).filter(Boolean);
  const parents = kids.flatMap((k) => s.families[k.familyId].parentIds);
  const act = s.activities[r.activityId];
  return {
    id: `t_ride_${r.id}`, kind: "ride", rideId: r.id, circleId: r.circleId,
    title: `${act?.name ?? "Ride"} ${r.direction === "dropoff" ? "drop-off" : "pickup"}`,
    participantIds: [...new Set([...(r.driverId ? [r.driverId] : []), ...r.passengerIds, ...parents])],
  };
}

/** Hours saved ≈ 25 min for each completed ride the family's child took without a parent driving. */
export function timeSavedHours(s: KairosData, familyId: ID): number {
  const f = s.families[familyId];
  if (!f) return 0;
  const n = Object.values(s.rides).filter((r) => r.status === "completed" && r.driverId && !f.parentIds.includes(r.driverId) && r.passengerIds.some((p) => f.studentIds.includes(p))).length;
  return Math.round(((n * 25) / 60) * 10) / 10;
}
