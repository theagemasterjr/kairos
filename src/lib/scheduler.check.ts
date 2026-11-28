/* Self-check: node src/lib/scheduler.check.ts  (a tiny resolve hook lets plain node load the extensionless imports) */
import assert from "node:assert/strict";
import { register } from "node:module";

register("data:text/javascript," + encodeURIComponent(
  `export async function resolve(s, c, n) { if (/^\\.\\.?\\//.test(s) && !/\\.\\w+$/.test(s)) s += ".ts"; return n(s, c); }`,
));
const { createSeed, seedActiveRideId } = await import("./seed");
const { balanceTxsFor, candidatesFor, generateSlots, planWeek } = await import("./scheduler");
const { addDays, toMin, todayISO, weekStart } = await import("./dates");

const d = createSeed();
const rides = Object.values(d.rides);
const ws = weekStart(todayISO());

// seed shape
assert.ok(rides.length > 20, "rides generated");
const active = d.rides[seedActiveRideId(d) ?? ""];
assert.ok(active && active.status === "confirmed" && active.driverId === "u_priya", "Patel ride today confirmed");
assert.ok(active.passengerIds.includes("u_theo"));
assert.ok(rides.some((r) => r.driverId === "u_maya" && r.status === "scheduled"), "Maya has a pending assignment");
if (weekStart(todayISO()) !== todayISO()) assert.ok(rides.some((r) => r.status === "completed") && d.balanceTx.length > 0, "completed rides carry balance");
assert.equal(rides.filter((r) => r.status === "needs_driver").length, 0);
for (let i = 0; i < 7; i++) {
  const day = addDays(ws, i);
  const mine = rides.filter((r) => r.date === day && r.passengerIds.some((p) => d.users[p].familyId === "f_alvarez"));
  assert.ok(mine.length > 0, `Alvarez has a ride on day ${i}`);
}

// driver constraints
for (const r of rides) {
  if (!r.driverId) continue;
  const f = d.families[d.users[r.driverId].familyId];
  assert.ok(d.vehicles[f.vehicleId!].seats >= r.passengerIds.length, `seats ${r.id}`);
  assert.ok(d.circles[r.circleId].memberFamilyIds.includes(f.id), `member ${r.id}`);
  assert.ok(!r.declinedBy.includes(r.driverId));
  for (const o of rides) if (o.id !== r.id && o.driverId === r.driverId && o.date === r.date) assert.ok(Math.abs(toMin(o.time) - toMin(r.time)) >= 90, `clash ${r.id} / ${o.id}`);
}

// re-planning never touches confirmed/completed rides and is stable
const again = planWeek(d, ws);
for (const id of Object.keys(again)) assert.ok(["unassigned", "uncovered"].includes(d.rides[id]?.status ?? "unassigned"), `touched ${id}`);
for (const r of Object.values(planWeek({ ...d, rides: { ...d.rides, ...again } }, ws))) assert.equal(r.status, "uncovered", "re-plan only retries uncovered slots");

// deterministic
assert.deepEqual(Object.keys(createSeed().rides).sort(), Object.keys(d.rides).sort());

// replacement demo: Maya is eligible once Patel cancels
assert.ok(candidatesFor(d, { ...active, driverId: undefined, declinedBy: ["u_priya"] }).includes("u_maya"), "Maya can replace Patel");

// no candidates → uncovered
const lone = { ...active, driverId: undefined, declinedBy: Object.keys(d.users) };
assert.deepEqual(candidatesFor(d, lone), []);

// ride balance is zero-sum
const txs = balanceTxsFor(d, active, 0);
assert.equal(txs.reduce((n, t) => n + t.delta, 0), 0);
assert.ok(generateSlots(d, ws).length >= Object.keys(d.rides).filter((id) => d.rides[id].date >= ws && d.rides[id].date < addDays(ws, 7)).length);

const uncovered = rides.filter((r) => r.status === "uncovered").length;
console.log(`scheduler check ok — ${rides.length} rides, ${uncovered} uncovered`);
