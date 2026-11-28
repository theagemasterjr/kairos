/* Pure scheduling logic. Relative, extensionless imports; type-only imports are erased so it runs under plain node. */
import type { BalanceTx, Direction, ID, KairosData, Ride } from "./types";
import { addDays, toMin, weekdayOf, weekStart } from "./dates";

const BUSY_MIN = 90;
const DIRS: Direction[] = ["dropoff", "pickup"];

/** Does this student need a ride for this activity on this date? Applies the dated exception. */
export function needsFor(d: KairosData, studentId: ID, activityId: ID, date: string) {
  const e = d.enrollments.find((x) => x.studentId === studentId && x.activityId === activityId);
  const act = d.activities[activityId];
  if (!e || !act || !act.days.includes(weekdayOf(date))) return null;
  const ex = d.exceptions.find((x) => x.studentId === studentId && x.activityId === activityId && x.date === date);
  if (ex && !ex.attending) return null;
  return { dropoff: ex?.needsDropoff ?? e.needsDropoff, pickup: ex?.needsPickup ?? e.needsPickup };
}

/** Every slot (circle × date × direction) in the week where at least one member student needs a ride. */
export function generateSlots(d: KairosData, ws: string): Ride[] {
  const out: Ride[] = [];
  for (const c of Object.values(d.circles)) {
    const act = d.activities[c.activityId];
    if (!act) continue;
    const students = c.memberFamilyIds.flatMap((f) => d.families[f]?.studentIds ?? []);
    for (let i = 0; i < 7; i++) {
      const date = addDays(ws, i);
      for (const direction of DIRS) {
        const passengerIds = students.filter((s) => needsFor(d, s, c.activityId, date)?.[direction]);
        if (!passengerIds.length) continue;
        out.push({
          id: `${c.id}|${date}|${direction}`, circleId: c.id, activityId: c.activityId, date, direction,
          time: direction === "dropoff" ? act.start : act.end,
          passengerIds, status: "unassigned", declinedBy: [], pickedUpIds: [], droppedOffIds: [],
        });
      }
    }
  }
  return out;
}

/** Explicit Availability if present, else the usual weekly pattern; missing = unavailable. */
export function availableFor(d: KairosData, userId: ID, ride: Ride): boolean {
  const ex = d.availability.find((a) => a.userId === userId && a.slotId === ride.id);
  if (ex) return ex.available;
  return d.usualAvailability[userId]?.[`${ride.circleId}|${weekdayOf(ride.date)}|${ride.direction}`] === true;
}

/** Eligible drivers for a ride, best first: lowest family balance, then lightest week, then id. */
export function candidatesFor(d: KairosData, ride: Ride): ID[] {
  const circle = d.circles[ride.circleId];
  if (!circle) return [];
  const all = Object.values(d.rides);
  const ws = weekStart(ride.date);
  const load = (u: ID) => all.filter((r) => r.driverId === u && weekStart(r.date) === ws).length;
  const kids = ride.passengerIds.map((s) => d.users[s]).filter(Boolean);
  const out: ID[] = [];
  for (const fid of circle.memberFamilyIds) {
    const f = d.families[fid];
    const v = f?.vehicleId ? d.vehicles[f.vehicleId] : undefined;
    if (!f || !v || v.seats < ride.passengerIds.length) continue;
    for (const u of f.parentIds) {
      if (ride.declinedBy.includes(u) || !availableFor(d, u, ride)) continue;
      const approved = kids.every((k) => {
        const kf = d.families[k.familyId];
        return !k.declinedDriverIds?.includes(u) && (kf.parentIds.includes(u) || kf.approvedDriverIds.includes(u));
      });
      if (!approved) continue;
      const clash = all.some((r) => r.id !== ride.id && r.driverId === u && r.date === ride.date && Math.abs(toMin(r.time) - toMin(ride.time)) < BUSY_MIN);
      if (!clash) out.push(u);
    }
  }
  const bal = (u: ID) => d.families[d.users[u].familyId].balance;
  return out.sort((a, b) => bal(a) - bal(b) || load(a) - load(b) || a.localeCompare(b));
}

export const findReplacement = (d: KairosData, ride: Ride): ID | undefined => candidatesFor(d, ride)[0];

/** Plan one week. Returns only the rides it created or re-planned; confirmed/live/completed rides are never touched. */
export function planWeek(d: KairosData, ws: string): Record<ID, Ride> {
  const rides = { ...d.rides };
  const view: KairosData = { ...d, rides };
  const out: Record<ID, Ride> = {};
  // ponytail: greedy in time order, no global optimisation — fine for MVP sizes
  const slots = generateSlots(d, ws).sort((a, b) => a.date.localeCompare(b.date) || toMin(a.time) - toMin(b.time) || a.id.localeCompare(b.id));
  for (const slot of slots) {
    const old = rides[slot.id];
    if (old && old.status !== "unassigned" && old.status !== "uncovered") continue;
    const r: Ride = { ...slot, declinedBy: old?.declinedBy ?? [] };
    const driverId = candidatesFor(view, r)[0];
    if (driverId) r.driverId = driverId;
    r.status = driverId ? "scheduled" : "uncovered";
    rides[r.id] = out[r.id] = r;
  }
  return out;
}

/** Ride Balance on completion: driver family +1 per passenger from other families; each of those passengers' families −1. */
export function balanceTxsFor(d: KairosData, ride: Ride, at: number): BalanceTx[] {
  if (!ride.driverId) return [];
  const drv = d.users[ride.driverId].familyId;
  const owed: Record<ID, number> = {};
  let n = 0;
  for (const s of ride.passengerIds) {
    const f = d.users[s].familyId;
    if (f === drv) continue;
    owed[f] = (owed[f] ?? 0) - 1;
    n++;
  }
  const tx = (familyId: ID, delta: number, note: string): BalanceTx => ({ id: `bt_${ride.id}_${familyId}`, familyId, rideId: ride.id, delta, at, note });
  const out = Object.entries(owed).map(([f, delta]) => tx(f, delta, "Ride received"));
  if (n) out.unshift(tx(drv, n, "Ride given"));
  return out;
}
