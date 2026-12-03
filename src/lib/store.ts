import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type {
  Activity, ID, KairosData, KairosSession, KairosStore, Message, MessageKind, Notification, NotificationKind, Ride, RideStatus, User,
} from "./types";
import { dayName, fmtClock, fmtTime, todayISO } from "./dates";
import { fractionAt, routeThrough } from "./geo";
import { balanceTxsFor, candidatesFor, planWeek } from "./scheduler";
import { buildRideThread, nextStopOf, rideEta, userEmail } from "./selectors";
import { createSeed, DEMO, NEIGHBORHOODS, seedActiveRideId } from "./seed";
import { isDemo } from "./demo";

type D = KairosData & KairosSession;

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 9)}`;
const rand = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/* ── draft helpers (all mutate the cloned draft `d`) ── */
const nm = (d: D, id?: ID) => (id && d.users[id] ? d.users[id].driverName ?? d.users[id].firstName : "A driver");
const names = (d: D, ids: ID[]) => {
  const n = ids.map((i) => d.users[i]?.firstName).filter(Boolean);
  return n.length > 1 ? `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}` : n[0] ?? "";
};
/** The students plus their guardians. */
const audience = (d: D, studentIds: ID[]) => studentIds.flatMap((s) => [s, ...(d.families[d.users[s]?.familyId]?.parentIds ?? [])]);
const dirWord = (r: Ride) => (r.direction === "dropoff" ? "drop-off" : "pickup");
const rideWords = (d: D, r: Ride) => `${dayName(r.date)}'s ${d.activities[r.activityId]?.name} ${dirWord(r)} at ${fmtTime(r.time)}`;
const circleThread = (r: Ride) => `t_${r.circleId}`;

function notify(d: D, to: ID[], n: { kind: NotificationKind; title: string; body: string; href?: string; action?: Notification["action"] }, skip?: ID) {
  for (const id of new Set(to)) {
    const u = d.users[id];
    if (!u || id === skip) continue;
    const note: Notification = { id: uid("n"), userId: id, kind: n.kind, title: n.title, body: n.body, at: Date.now(), read: false, href: n.href?.replace("{p}", u.role), action: n.action };
    d.notifications.unshift(note);
    if (id === d.currentUserId) d.toasts.push(note.id);
  }
}

function post(d: D, threadId: ID, authorId: ID | "system", kind: MessageKind, body: string, ref?: Message["ref"]) {
  if (!d.threads[threadId]) return;
  d.messages.push({ id: uid("m"), threadId, authorId, kind, body, at: Date.now(), ref });
  if (authorId !== "system") d.lastRead[`${authorId}|${threadId}`] = Date.now();
}

function ensureRideThread(d: D, r: Ride) {
  const t = buildRideThread(d, r);
  d.threads[t.id] = d.threads[t.id] ? { ...d.threads[t.id], participantIds: t.participantIds } : t;
}

const readActions = (d: D, userIds: ID[], pred: (n: Notification) => boolean) => {
  for (const n of d.notifications) if (userIds.includes(n.userId) && pred(n)) n.read = true;
};

/** Hand a driverless ride to the best remaining candidate, else mark it uncovered. */
function reassign(d: D, r: Ride) {
  const next = candidatesFor(d, r)[0];
  r.replacementAskedIds = undefined;
  if (next) {
    r.driverId = next;
    r.status = "scheduled";
    notify(d, [next], { kind: "assignment", title: "Can you drive?", body: `You're scheduled to drive ${rideWords(d, r)}. Can you confirm?`, action: { type: "confirm_assignment", rideId: r.id }, href: "/parent/schedule" });
    post(d, circleThread(r), "system", "assignment", `${nm(d, next)} is scheduled to drive ${rideWords(d, r)}.`, { rideId: r.id });
  } else {
    r.driverId = undefined;
    r.status = "uncovered";
    notify(d, audience(d, r.passengerIds).filter((i) => d.users[i].role === "parent"), {
      kind: "uncovered", title: "No driver found", body: `No driver is available for ${rideWords(d, r)}. Please arrange another way for ${names(d, r.passengerIds)}.`, href: "/parent/schedule",
    });
  }
}

/* ── live-ride lifecycle ── */
function startLive(d: D, r: Ride) {
  const start = d.families[d.users[r.driverId!].familyId].home.point;
  const act = d.activities[r.activityId];
  const byFam: Record<ID, ID[]> = {};
  for (const s of r.passengerIds) (byFam[d.users[s].familyId] ||= []).push(s);
  const homes = Object.entries(byFam).map(([f, ids]) => ({ studentIds: ids, place: d.families[f].home }));
  type Stop = NonNullable<Ride["live"]>["stops"][number];
  const mk = (kind: Stop["kind"], studentIds: ID[], place: Stop["place"]): Stop => ({ kind, studentIds, place, at: 0 });
  const stops = r.direction === "dropoff"
    ? [...homes.map((h) => mk("pickup", h.studentIds, h.place)), mk("dropoff", r.passengerIds, act.place)]
    : [mk("pickup", r.passengerIds, act.place), ...homes.map((h) => mk("dropoff", h.studentIds, h.place))];
  const route = routeThrough([start, ...stops.map((s) => s.place.point)]);
  let prev = 0;
  for (const s of stops) s.at = prev = Math.max(prev, fractionAt(route, s.place.point));
  stops[stops.length - 1].at = 1;
  r.live = { progress: 0, updatedAt: Date.now(), route, stops };
}

function setStatus(d: D, r: Ride, status: RideStatus) {
  r.status = status;
  const drv = nm(d, r.driverId);
  const all = audience(d, r.passengerIds);
  const href = "/{p}/live";
  if (status === "departed") {
    if (!r.live) startLive(d, r);
    const her = drv.startsWith("Mr.") ? "his" : drv.startsWith("M") ? "her" : "their";
    notify(d, all, { kind: "departed", title: `${drv} is on the way`, body: `${drv} is on ${her} way to pick up ${names(d, r.passengerIds)}.`, href });
  } else if (status === "approaching") {
    const e = rideEta(r);
    notify(d, all, { kind: "approaching", title: `${drv} is almost there`, body: `${drv} is approaching ${e.nextStop}. Estimated arrival ${e.arrivalLabel}.`, href });
  } else if (status === "arrived") {
    const e = rideEta(r);
    notify(d, all, { kind: "arrived", title: `${drv} has arrived`, body: `${drv} has arrived at ${e.nextStop}.`, href });
  }
}

function setProgress(d: D, r: Ride, p: number) {
  const live = r.live;
  if (!live) return;
  const nxt = nextStopOf(r);
  const np = Math.min(nxt ? nxt.at : 1, Math.max(0, p));
  const old = live.progress;
  live.progress = np;
  live.updatedAt = Date.now();
  if (r.status === "picked_up" && np > old) r.status = "in_transit";
  if (nxt && (r.status === "departed" || r.status === "in_transit" || r.status === "approaching")) {
    if (np >= nxt.at - 0.001) setStatus(d, r, "arrived");
    else if (np >= nxt.at - 0.08 && r.status !== "approaching") setStatus(d, r, "approaching");
  }
}

function pickUp(d: D, r: Ride, studentId: ID) {
  if (!r.pickedUpIds.includes(studentId)) r.pickedUpIds.push(studentId);
  const first = d.users[studentId].firstName;
  const all = r.pickedUpIds.length >= r.passengerIds.length;
  r.status = all ? "picked_up" : "departed";
  const eta = all && r.live ? ` Estimated arrival ${rideEta(r).arrivalLabel}.` : "";
  notify(d, audience(d, [studentId]), { kind: "picked_up", title: `${first} was picked up`, body: `${first} was picked up at ${fmtClock(Date.now())}.${eta}`, href: "/{p}/live" });
}

function dropOff(d: D, r: Ride, studentId: ID) {
  if (!r.droppedOffIds.includes(studentId)) r.droppedOffIds.push(studentId);
  const first = d.users[studentId].firstName;
  r.status = r.droppedOffIds.length >= r.passengerIds.length ? "dropped_off" : "in_transit";
  notify(d, audience(d, [studentId]), { kind: "dropped_off", title: `${first} was dropped off`, body: `${first} has been dropped off.`, href: "/{p}/live" });
}

/** Completion ends location sharing and applies Ride Balance once. */
function complete(d: D, r: Ride) {
  r.status = "completed";
  r.live = undefined;
  if (d.balanceTx.some((t) => t.rideId === r.id)) return;
  for (const tx of balanceTxsFor(d, r, Date.now())) {
    d.balanceTx.push(tx);
    d.families[tx.familyId].balance += tx.delta;
  }
}

function advance(d: D, r: Ride) {
  const nxt = nextStopOf(r);
  switch (r.status) {
    case "scheduled": r.status = "confirmed"; break;
    case "confirmed": if (r.driverId) setStatus(d, r, "departed"); break;
    case "departed":
    case "in_transit": if (nxt && r.live) setProgress(d, r, Math.max(r.live.progress, nxt.at - 0.05)); break;
    case "approaching": if (nxt) setProgress(d, r, nxt.at); break;
    case "arrived": if (nxt) nxt.studentIds.forEach((s) => (nxt.kind === "pickup" ? pickUp(d, r, s) : dropOff(d, r, s))); break;
    case "picked_up": r.status = "in_transit"; break;
    case "dropped_off": complete(d, r); break;
  }
}

/* ── store ── */
const dataOf = (s: KairosStore): D => {
  const o: Record<string, unknown> = {};
  for (const k in s) { const v = (s as unknown as Record<string, unknown>)[k]; if (typeof v !== "function") o[k] = v; }
  return structuredClone(o) as unknown as D;
};

const initial = (): D => {
  const data = createSeed();
  return { ...data, currentUserId: null, demoParentId: DEMO.parentId, demoStudentId: DEMO.studentId, toasts: [], simPlaying: false, activeRideId: seedActiveRideId(data) };
};

const CIRCLE_REPLIES = ["Sounds good to me!", "Thanks for the heads up.", "I can help out if needed.", "Works for us.", "Good to know, thank you!"];

export const useKairos = create<KairosStore>()(
  persist(
    (set, get) => {
      /** clone → mutate → commit */
      const mut = (fn: (d: D) => void) => {
        const d = dataOf(get());
        fn(d);
        set(d);
      };
      const me = (d: D) => d.users[d.currentUserId!];
      const signInAs = (d: D, u: User) => { d.currentUserId = u.id; };
      const approveMember = (d: D, mid: ID) => {
        const m = d.memberships.find((x) => x.id === mid);
        const c = m && d.circles[m.circleId];
        if (!m || !c || m.status !== "pending") return;
        m.status = "approved";
        if (!c.memberFamilyIds.includes(m.familyId)) c.memberFamilyIds.push(m.familyId);
        const fam = d.families[m.familyId];
        const t = d.threads[`t_${c.id}`];
        // members approve each other as drivers by default
        for (const f of c.memberFamilyIds) for (const g of c.memberFamilyIds) if (f !== g) for (const p of d.families[g].parentIds) if (!d.families[f].approvedDriverIds.includes(p)) d.families[f].approvedDriverIds.push(p);
        if (t) t.participantIds = [...new Set([...t.participantIds, ...fam.parentIds])];
        post(d, `t_${c.id}`, "system", "system", `The ${fam.name} family joined ${c.name}.`);
        notify(d, fam.parentIds, { kind: "membership_approved", title: `Welcome to ${c.name}`, body: `The ${c.name} circle approved your family.`, href: `/parent/circles/${c.id}` });
      };

      return {
        ...initial(),

        /* session */
        signIn: (email) => {
          const e = email.trim().toLowerCase();
          const u = Object.values(get().users).find((x) => userEmail(get(), x) === e);
          if (!u) return false;
          mut((d) => signInAs(d, u));
          return true;
        },
        loadDemo: (role) => mut((d) => {
          if (!d.users[DEMO.parentId]) Object.assign(d, createSeed());
          d.demoParentId = DEMO.parentId;
          d.demoStudentId = DEMO.studentId;
          d.currentUserId = role === "parent" ? DEMO.parentId : DEMO.studentId;
          d.activeRideId = d.activeRideId && d.rides[d.activeRideId] ? d.activeRideId : seedActiveRideId(d);
        }),
        switchPortal: () => mut((d) => {
          const parent = d.demoParentId ?? DEMO.parentId, student = d.demoStudentId ?? DEMO.studentId;
          d.currentUserId = d.currentUserId === parent ? student : parent;
        }),
        signOut: () => set({ currentUserId: null }),
        completeParentOnboarding: (input) => mut((d) => {
          const fid = uid("f"), pid = uid("u");
          const base = NEIGHBORHOODS[input.neighborhood] ?? { x: 500, y: 300 };
          const kids = input.children.map((c) => ({ id: uid("u"), ...c }));
          d.users[pid] = { id: pid, familyId: fid, role: "parent", firstName: input.firstName, lastName: input.lastName, driverName: `${input.firstName} ${input.lastName[0] ?? ""}.`, avatarHue: Math.floor(Math.random() * 360) };
          for (const k of kids) d.users[k.id] = { id: k.id, familyId: fid, role: "student", firstName: k.firstName, lastName: input.lastName, grade: k.grade, avatarHue: Math.floor(Math.random() * 360) };
          let vehicleId: ID | undefined;
          if (input.vehicle) { vehicleId = uid("v"); d.vehicles[vehicleId] = { id: vehicleId, familyId: fid, ...input.vehicle }; }
          d.families[fid] = {
            id: fid, name: input.familyName, neighborhood: input.neighborhood, home: { name: `${input.familyName} home`, point: { x: base.x, y: base.y + rand([0, 20, 40, 60]) } },
            parentIds: [pid], studentIds: kids.map((k) => k.id), vehicleId, approvedDriverIds: [], balance: 0, email: input.email.trim().toLowerCase(),
            inviteCode: `KAI-${1000 + Math.floor(Math.random() * 9000)}`,
          };
          const community = d.communities[input.communityId] ?? Object.values(d.communities)[0];
          for (const a of input.activities) {
            let activityId = a.activityId;
            if (!activityId || !d.activities[activityId]) {
              activityId = uid("a");
              d.activities[activityId] = { id: activityId, communityId: community.id, name: a.name ?? "Activity", place: { name: a.placeName ?? community.place.name, point: community.place.point }, days: a.days, start: a.start, end: a.end, hue: Math.floor(Math.random() * 360) };
            }
            const kid = kids[a.childIndex];
            if (kid) d.enrollments.push({ id: uid("e"), studentId: kid.id, activityId, needsDropoff: a.needsDropoff, needsPickup: a.needsPickup });
          }
          d.usualAvailability[pid] = {};
          d.submittedWeeks[pid] = [];
          d.currentUserId = pid;
        }),
        completeStudentOnboarding: (code, firstName) => {
          const fam = Object.values(get().families).find((f) => f.inviteCode?.toLowerCase() === code.trim().toLowerCase());
          if (!fam) return false;
          mut((d) => {
            const f = d.families[fam.id];
            const name = firstName.trim();
            let kid = f.studentIds.map((i) => d.users[i]).find((u) => u.firstName.toLowerCase() === name.toLowerCase());
            if (!kid) {
              kid = { id: uid("u"), familyId: f.id, role: "student", firstName: name, lastName: f.name, avatarHue: Math.floor(Math.random() * 360) };
              d.users[kid.id] = kid;
              f.studentIds.push(kid.id);
            }
            d.currentUserId = kid.id;
          });
          return true;
        },
        resetDemo: () => set({ ...initial(), currentUserId: DEMO.parentId }),

        /* activities */
        addActivity: (a, studentId, needs) => {
          const id = uid("a");
          mut((d) => {
            d.activities[id] = { ...a, id };
            d.enrollments.push({ id: uid("e"), studentId, activityId: id, ...needs });
          });
          return id;
        },
        updateActivity: (id, patch) => mut((d) => { if (d.activities[id]) d.activities[id] = { ...d.activities[id], ...patch } as Activity; }),
        removeEnrollment: (studentId, activityId) => mut((d) => { d.enrollments = d.enrollments.filter((e) => !(e.studentId === studentId && e.activityId === activityId)); }),
        setException: (e) => mut((d) => {
          d.exceptions = d.exceptions.filter((x) => !(x.studentId === e.studentId && x.activityId === e.activityId && x.date === e.date));
          d.exceptions.push({ ...e, id: uid("x") });
        }),

        /* availability & scheduling */
        setAvailability: (slotId, available) => mut((d) => {
          const userId = d.currentUserId;
          if (!userId) return;
          const a = d.availability.find((x) => x.userId === userId && x.slotId === slotId);
          if (a) a.available = available; else d.availability.push({ userId, slotId, available });
        }),
        submitAvailability: (ws) => mut((d) => {
          const userId = d.currentUserId;
          if (!userId) return;
          const done = (d.submittedWeeks[userId] ||= []);
          if (!done.includes(ws)) done.push(ws);
          const changed = planWeekDraft(d, ws);
          for (const r of changed) {
            if (r.status !== "scheduled" || !r.driverId) continue;
            notify(d, [r.driverId], { kind: "assignment", title: "Can you drive?", body: `You're scheduled to drive ${rideWords(d, r)}. Can you confirm?`, action: { type: "confirm_assignment", rideId: r.id }, href: "/parent/schedule" });
            post(d, circleThread(r), "system", "assignment", `${nm(d, r.driverId)} is scheduled to drive ${rideWords(d, r)}.`, { rideId: r.id });
          }
        }),
        confirmAssignment: (rideId) => mut((d) => {
          const r = d.rides[rideId];
          if (!r || !r.driverId || (r.status !== "scheduled" && r.status !== "unassigned")) return;
          r.status = "confirmed";
          ensureRideThread(d, r);
          readActions(d, [r.driverId], (n) => n.action?.type === "confirm_assignment" && n.action.rideId === rideId);
          notify(d, audience(d, r.passengerIds), { kind: "ride_confirmed", title: "Ride confirmed", body: `${nm(d, r.driverId)} will drive ${names(d, r.passengerIds)} for ${rideWords(d, r)}.`, href: "/{p}/schedule" }, r.driverId);
        }),
        declineAssignment: (rideId) => mut((d) => {
          const r = d.rides[rideId];
          if (!r?.driverId) return;
          readActions(d, [r.driverId], (n) => n.action?.type === "confirm_assignment" && n.action.rideId === rideId);
          r.declinedBy.push(r.driverId);
          r.driverId = undefined;
          reassign(d, r);
        }),

        /* cancellation recovery */
        cancelRide: (rideId) => mut((d) => {
          const r = d.rides[rideId];
          if (!r?.driverId) return;
          const drv = r.driverId, who = nm(d, drv);
          r.declinedBy.push(drv);
          r.driverId = undefined;
          r.live = undefined;
          r.status = "needs_driver";
          const cands = candidatesFor(d, r);
          notify(d, audience(d, r.passengerIds), {
            kind: "driver_cancelled", title: `${who} can't make it`,
            body: `${who} can no longer drive ${rideWords(d, r)}. We're asking other drivers in the circle; nothing is confirmed yet.`, href: "/{p}/schedule",
          });
          if (!cands.length) {
            r.status = "uncovered";
            notify(d, audience(d, r.passengerIds).filter((i) => d.users[i].role === "parent"), { kind: "uncovered", title: "No driver found", body: `No driver is available for ${rideWords(d, r)}. Please arrange another way for ${names(d, r.passengerIds)}.`, href: "/parent/schedule" });
            return;
          }
          r.replacementAskedIds = cands;
          notify(d, cands, { kind: "replacement_request", title: "Can you cover a ride?", body: `Can you drive ${names(d, r.passengerIds)} for ${rideWords(d, r)}? ${who} had to cancel.`, action: { type: "accept_replacement", rideId }, href: "/parent/schedule" });
          post(d, circleThread(r), "system", "replacement", `${who} can't drive ${rideWords(d, r)}. Can anyone cover?`, { rideId });
        }),
        acceptReplacement: (rideId) => mut((d) => {
          const userId = d.currentUserId, r = d.rides[rideId];
          if (!userId || !r || r.status !== "needs_driver") return;
          const asked = r.replacementAskedIds ?? [];
          r.driverId = userId;
          r.status = "confirmed";
          r.replacementAskedIds = undefined;
          ensureRideThread(d, r);
          readActions(d, [userId, ...asked], (n) => n.action?.type === "accept_replacement" && n.action.rideId === rideId);
          notify(d, [...audience(d, r.passengerIds), ...asked], { kind: "replacement_found", title: "Replacement driver found", body: `${nm(d, userId)} will drive ${names(d, r.passengerIds)} for ${rideWords(d, r)}.`, href: "/{p}/live" });
          post(d, circleThread(r), "system", "system", `${nm(d, userId)} is covering ${rideWords(d, r)}.`, { rideId });
        }),
        swapDriver: (rideId, toUserId) => mut((d) => {
          const r = d.rides[rideId];
          if (!r || !d.users[toUserId]) return;
          r.driverId = toUserId;
          r.status = "scheduled";
          notify(d, [toUserId], { kind: "assignment", title: "Can you drive?", body: `You're scheduled to drive ${rideWords(d, r)}. Can you confirm?`, action: { type: "confirm_assignment", rideId }, href: "/parent/schedule" });
        }),

        /* circles */
        requestJoin: (circleId) => {
          const s = get(), u = s.currentUserId && s.users[s.currentUserId];
          const c = s.circles[circleId];
          if (!u || !c || c.memberFamilyIds.includes(u.familyId) || s.memberships.some((m) => m.circleId === circleId && m.familyId === u.familyId && m.status === "pending")) return;
          const mid = uid("m");
          mut((d) => {
            const fam = d.families[u.familyId];
            d.memberships.push({ id: mid, circleId, familyId: fam.id, status: "pending", approvals: [], declines: [], requestedAt: Date.now() });
            post(d, `t_${circleId}`, u.id, "membership", `The ${fam.name} family requested to join this circle.`, { membershipId: mid });
            notify(d, c.memberFamilyIds.flatMap((f) => d.families[f].parentIds), { kind: "membership_request", title: "New join request", body: `The ${fam.name} family would like to join ${c.name}.`, action: { type: "review_membership", membershipId: mid }, href: `/parent/circles/${circleId}` });
          });
          // mock: the other families approve a few seconds later
          setTimeout(() => mut((d) => {
            const m = d.memberships.find((x) => x.id === mid);
            if (!m || m.status !== "pending") return;
            m.approvals = [...d.circles[circleId].memberFamilyIds];
            approveMember(d, mid);
          }), 4000);
        },
        voteMembership: (membershipId, approve) => mut((d) => {
          const m = d.memberships.find((x) => x.id === membershipId), u = d.currentUserId && d.users[d.currentUserId];
          if (!m || !u || m.status !== "pending") return;
          readActions(d, [u.id], (n) => n.action?.membershipId === membershipId);
          (approve ? m.approvals : m.declines).push(u.familyId);
          // ponytail: one approval and no declines is enough
          if (m.declines.length) {
            m.status = "declined";
            notify(d, d.families[m.familyId].parentIds, { kind: "message", title: "Join request declined", body: `${d.circles[m.circleId].name} can't take your family right now.`, href: "/parent/circles" });
          } else if (m.approvals.length) approveMember(d, membershipId);
        }),
        createCircle: (activityId, name) => {
          const id = uid("c");
          mut((d) => {
            const u = me(d), fam = d.families[u.familyId];
            d.circles[id] = { id, activityId, name, neighborhood: fam.neighborhood, memberFamilyIds: [fam.id], capacity: 6, distanceMi: 0, routeOverlap: 1, createdBy: fam.id };
            d.memberships.push({ id: uid("m"), circleId: id, familyId: fam.id, status: "approved", approvals: [], declines: [], requestedAt: Date.now() });
            d.threads[`t_${id}`] = { id: `t_${id}`, kind: "circle", circleId: id, title: name, participantIds: [...fam.parentIds] };
            post(d, `t_${id}`, "system", "system", `${name} was created.`);
          });
          return id;
        },
        leaveCircle: (circleId) => mut((d) => {
          const u = me(d), fam = d.families[u.familyId], c = d.circles[circleId];
          if (!c) return;
          c.memberFamilyIds = c.memberFamilyIds.filter((f) => f !== fam.id);
          d.memberships = d.memberships.filter((m) => !(m.circleId === circleId && m.familyId === fam.id));
          const t = d.threads[`t_${circleId}`];
          if (t) t.participantIds = t.participantIds.filter((p) => !fam.parentIds.includes(p));
          const today = todayISO();
          for (const r of Object.values(d.rides)) {
            if (r.circleId !== circleId || r.date < today || r.status === "completed" || r.live) continue;
            r.passengerIds = r.passengerIds.filter((s) => !fam.studentIds.includes(s));
            if (!r.passengerIds.length) { delete d.rides[r.id]; continue; }
            if (r.driverId && fam.parentIds.includes(r.driverId)) { r.driverId = undefined; reassign(d, r); }
          }
        }),
        setDriverApproval: (driverId, approved) => mut((d) => {
          const fam = d.families[me(d).familyId];
          fam.approvedDriverIds = approved ? [...new Set([...fam.approvedDriverIds, driverId])] : fam.approvedDriverIds.filter((x) => x !== driverId);
        }),
        flagDriver: (driverId) => mut((d) => {
          const kid = me(d);
          kid.declinedDriverIds = [...new Set([...(kid.declinedDriverIds ?? []), driverId])];
          const today = todayISO();
          for (const r of Object.values(d.rides)) {
            if (r.driverId !== driverId || !r.passengerIds.includes(kid.id) || r.date < today || r.live || (r.status !== "scheduled" && r.status !== "confirmed")) continue;
            r.declinedBy.push(driverId);
            r.driverId = undefined;
            reassign(d, r);
          }
        }),

        /* live ride */
        advanceRide: (rideId) => mut((d) => { const r = d.rides[rideId]; if (r) advance(d, r); }),
        setRideProgress: (rideId, progress) => mut((d) => { const r = d.rides[rideId]; if (r) setProgress(d, r, progress); }),
        resetRide: (rideId) => mut((d) => {
          const r = d.rides[rideId];
          if (!r) return;
          for (const tx of d.balanceTx.filter((t) => t.rideId === rideId)) d.families[tx.familyId].balance -= tx.delta;
          d.balanceTx = d.balanceTx.filter((t) => t.rideId !== rideId);
          r.status = r.driverId ? "confirmed" : "unassigned";
          r.live = undefined;
          r.pickedUpIds = [];
          r.droppedOffIds = [];
          r.readyIds = undefined;
        }),
        markReady: (rideId) => mut((d) => {
          const r = d.rides[rideId], u = d.currentUserId && d.users[d.currentUserId];
          if (!r || !u) return;
          r.readyIds = [...new Set([...(r.readyIds ?? []), u.id])];
          if (r.driverId) notify(d, [r.driverId], { kind: "message", title: `${u.firstName} is ready`, body: `${u.firstName} is ready for ${rideWords(d, r)}.`, href: "/parent/live" });
        }),
        markPickedUp: (rideId, studentId) => mut((d) => { const r = d.rides[rideId]; if (r && d.users[studentId]) pickUp(d, r, studentId); }),
        markDroppedOff: (rideId, studentId) => mut((d) => { const r = d.rides[rideId]; if (r && d.users[studentId]) dropOff(d, r, studentId); }),
        setSimPlaying: (on) => set({ simPlaying: on }),
        setActiveRide: (rideId) => set({ activeRideId: rideId }),

        /* messaging */
        sendMessage: (threadId, body) => {
          const s = get(), t = s.threads[threadId], uId = s.currentUserId;
          const text = body.trim();
          if (!t || !uId || !text) return;
          mut((d) => post(d, threadId, uId, "text", text));
          const reply = (authorId: ID, msg: string, ms: number) =>
            setTimeout(() => mut((d) => { if (d.threads[threadId]) { post(d, threadId, authorId, "text", msg); } }), ms);
          if (t.kind === "circle") {
            const others = t.participantIds.filter((p) => p !== uId);
            if (others.length && Math.random() < 0.4) reply(rand(others), rand(CIRCLE_REPLIES), 1500 + Math.random() * 1500);
          } else {
            const r = t.rideId ? s.rides[t.rideId] : undefined;
            if (!r?.driverId || r.driverId === uId) return;
            const l = text.toLowerCase();
            const msg = l.includes("ready") ? "Great, see you soon!" : l.includes("late") ? "No problem, I'll wait for you." : "Got it, thanks!";
            reply(r.driverId, msg, 1500 + Math.random() * 1500);
          }
        },
        markThreadRead: (threadId) => set((s) => (s.currentUserId ? { lastRead: { ...s.lastRead, [`${s.currentUserId}|${threadId}`]: Date.now() } } : {})),
        markNotificationRead: (id) => set((s) => ({ notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) })),
        markAllRead: () => set((s) => ({ notifications: s.notifications.map((n) => (n.userId === s.currentUserId ? { ...n, read: true } : n)) })),
        dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t !== id) })),
      };
    },
    // demo mode (lib/demo) keeps its own copy in sessionStorage; the real data in localStorage is never touched
    { name: "kairos-v1", version: 1, storage: createJSONStorage(() => (isDemo() ? sessionStorage : localStorage)) },
  ),
);

/** planWeek against the draft; merges the result into d.rides and returns the touched rides. */
function planWeekDraft(d: D, ws: string): Ride[] {
  const out = planWeek(d, ws);
  Object.assign(d.rides, out);
  return Object.values(out);
}

/** True once persist has rehydrated on the client — render store-dependent UI only after this. */
export const useHydrated = () =>
  useSyncExternalStore((cb) => useKairos.persist.onFinishHydration(cb), () => useKairos.persist.hasHydrated(), () => false);
