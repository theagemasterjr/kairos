/* Kairos shared data contract. Single source of truth — all portals read the same store.
   Dates: "YYYY-MM-DD" local. Times: "HH:MM" 24h. Timestamps: epoch ms. */

export type ID = string;
export type Role = "parent" | "student";
/** 0 = Monday … 6 = Sunday */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
/** Mock-map coordinates in a 1000×1000 world (see lib/geo.ts). */
export interface Point { x: number; y: number }
export interface Place { name: string; point: Point }

export interface User {
  id: ID;
  familyId: ID;
  role: Role;
  firstName: string;
  lastName: string;
  /** How others see a driver, e.g. "Mrs. Patel" */
  driverName?: string;
  avatarHue: number; // 0–360, for generated avatar
  grade?: string; // students
  /** students: drivers they've flagged discomfort with — scheduler never pairs them */
  declinedDriverIds?: ID[];
}

export interface Family {
  id: ID;
  name: string; // "Patel"
  /** Public, coarse — shown in discovery. Never expose `home` outside an active ride. */
  neighborhood: string;
  home: Place;
  parentIds: ID[];
  studentIds: ID[];
  vehicleId?: ID;
  /** driver user ids this family's parents approve to drive their children */
  approvedDriverIds: ID[];
  /** Ride Balance — derived from BalanceTx but cached for speed */
  balance: number;
  /** mock student-linking code, e.g. "KAI-2048" */
  inviteCode?: string;
  email?: string; // primary parent's sign-in (mock)
}

export interface Vehicle { id: ID; familyId: ID; make: string; model: string; color: string; plate: string; seats: number }

export interface Community { id: ID; name: string; place: Place }

/** Recurring activity (shared by many families). */
export interface Activity {
  id: ID;
  communityId: ID;
  name: string; // "FBLA", "Debate", "Volleyball"
  place: Place;
  days: Weekday[];
  start: string; // "15:30"
  end: string;
  hue: number; // accent for calendar chips
}

/** A student's participation in an activity + their default transport needs. */
export interface Enrollment {
  id: ID;
  studentId: ID;
  activityId: ID;
  needsDropoff: boolean; // home → activity
  needsPickup: boolean;  // activity → home
}

/** Edit to ONE dated occurrence; never mutates the recurring Enrollment/Activity. */
export interface OccurrenceException {
  id: ID;
  studentId: ID;
  activityId: ID;
  date: string;
  attending: boolean;
  needsDropoff?: boolean;
  needsPickup?: boolean;
}

export interface Circle {
  id: ID;
  activityId: ID;
  name: string; // "Northside FBLA"
  neighborhood: string;
  memberFamilyIds: ID[];
  capacity: number; // max families
  /** mock discovery metrics relative to the signed-in family */
  distanceMi: number;
  routeOverlap: number; // 0–1
  createdBy: ID; // familyId
}

export type MembershipStatus = "pending" | "approved" | "declined";
export interface Membership {
  id: ID;
  circleId: ID;
  familyId: ID;
  status: MembershipStatus;
  approvals: ID[]; // familyIds that approved
  declines: ID[];
  requestedAt: number;
}

export type Direction = "dropoff" | "pickup"; // dropoff = to activity, pickup = from activity

/** One driver's stated availability for one ride slot. Missing = falls back to usual pattern. */
export interface Availability { userId: ID; slotId: ID; available: boolean }

export type RideStatus =
  | "unassigned"       // slot generated, scheduler not run / no candidate yet
  | "scheduled"        // driver assigned, awaiting their confirmation
  | "confirmed"
  | "departed"
  | "approaching"
  | "arrived"
  | "picked_up"        // all passengers aboard
  | "in_transit"
  | "dropped_off"
  | "completed"
  | "needs_driver"     // declined/cancelled — replacement being sought
  | "uncovered";       // no eligible driver — parents must arrange

/** A ride = one Circle slot (activity × date × direction). id = `${circleId}|${date}|${direction}` */
export interface Ride {
  id: ID;
  circleId: ID;
  activityId: ID;
  date: string;
  direction: Direction;
  time: string; // departure-relevant time: activity start (dropoff) or end (pickup)
  driverId?: ID;
  passengerIds: ID[]; // students
  status: RideStatus;
  /** drivers who declined/cancelled this ride — never re-asked */
  declinedBy: ID[];
  /** replacement request outstanding to these drivers */
  replacementAskedIds?: ID[];
  pickedUpIds: ID[];
  droppedOffIds: ID[];
  /** ride-scoped location session; exists only while status is departed…dropped_off */
  live?: {
    progress: number; // 0–1 along route
    updatedAt: number;
    route: Point[]; // driver start → stops (lib/geo routeThrough)
    stops: { kind: "pickup" | "dropoff"; studentIds: ID[]; place: Place; at: number /* route fraction */ }[];
  };
  readyIds?: ID[]; // students who tapped "I'm ready"
}

export interface BalanceTx { id: ID; familyId: ID; rideId: ID; delta: number; at: number; note: string }

export type ThreadKind = "circle" | "ride";
export interface Thread {
  id: ID;
  kind: ThreadKind;
  circleId?: ID;
  rideId?: ID;
  title: string;
  /** users who can read/post. Ride threads always include the student's guardians. */
  participantIds: ID[];
}

export type MessageKind = "text" | "system" | "membership" | "assignment" | "replacement";
export interface Message {
  id: ID;
  threadId: ID;
  authorId: ID | "system";
  kind: MessageKind;
  body: string;
  at: number;
  /** membership → { membershipId }, assignment/replacement → { rideId } */
  ref?: { membershipId?: ID; rideId?: ID };
}

export type NotificationKind =
  | "membership_request" | "membership_approved" | "availability_reminder"
  | "assignment" | "ride_confirmed" | "driver_cancelled" | "replacement_request"
  | "replacement_found" | "uncovered" | "departed" | "approaching" | "arrived"
  | "picked_up" | "dropped_off" | "message";

export interface Notification {
  id: ID;
  userId: ID;
  kind: NotificationKind;
  title: string;
  body: string;
  at: number;
  read: boolean;
  href?: string;
  /** optional inline action the UI renders as buttons */
  action?: { type: "confirm_assignment" | "accept_replacement" | "review_membership"; rideId?: ID; membershipId?: ID };
}

/* ───────────── Store contract (implemented in lib/store.ts as `useKairos`) ───────────── */

export interface KairosData {
  users: Record<ID, User>;
  families: Record<ID, Family>;
  vehicles: Record<ID, Vehicle>;
  communities: Record<ID, Community>;
  activities: Record<ID, Activity>;
  enrollments: Enrollment[];
  exceptions: OccurrenceException[];
  circles: Record<ID, Circle>;
  memberships: Membership[];
  availability: Availability[];
  /** each driver's usual weekly pattern: slot-shape key `${circleId}|${weekday}|${direction}` → available */
  usualAvailability: Record<ID, Record<string, boolean>>;
  submittedWeeks: Record<ID, string[]>; // userId → week-start dates submitted
  rides: Record<ID, Ride>;
  balanceTx: BalanceTx[];
  threads: Record<ID, Thread>;
  messages: Message[];
  lastRead: Record<string, number>; // `${userId}|${threadId}` → ts
  notifications: Notification[];
}

export interface KairosSession {
  /** null = signed out */
  currentUserId: ID | null;
  /** demo: the parent and student ids of the demo family, for the portal switcher */
  demoParentId: ID | null;
  demoStudentId: ID | null;
  /** toast queue (ids into notifications) — UI pops these */
  toasts: ID[];
  /** live sim */
  simPlaying: boolean;
  activeRideId: ID | null;
}

export interface ParentOnboardingInput {
  firstName: string; lastName: string; email: string;
  familyName: string; neighborhood: string;
  children: { firstName: string; grade: string }[];
  communityId: ID;
  activities: { activityId?: ID; name?: string; childIndex: number; days: Weekday[]; start: string; end: string; needsDropoff: boolean; needsPickup: boolean; placeName?: string }[];
  vehicle?: { make: string; model: string; color: string; plate: string; seats: number };
  usualDays: Weekday[]; // days usually available to drive
}

export interface KairosActions {
  // session / auth (mock)
  signIn(email: string): boolean; // matches seeded user by email-ish; else false
  loadDemo(role: Role): void; // seeds (if needed) and signs in as demo parent/student
  switchPortal(): void; // demo parent ⇄ demo student
  signOut(): void;
  completeParentOnboarding(input: ParentOnboardingInput): void;
  completeStudentOnboarding(code: string, firstName: string): boolean;
  resetDemo(): void;

  // activities & occurrences
  addActivity(a: Omit<Activity, "id">, studentId: ID, needs: { needsDropoff: boolean; needsPickup: boolean }): ID;
  updateActivity(id: ID, patch: Partial<Activity>): void;
  removeEnrollment(studentId: ID, activityId: ID): void;
  setException(e: Omit<OccurrenceException, "id">): void;

  // availability & scheduling
  setAvailability(slotId: ID, available: boolean): void; // for current user
  submitAvailability(weekStart: string): void; // runs scheduler for that week, emits assignment notifications
  confirmAssignment(rideId: ID): void;
  declineAssignment(rideId: ID): void; // → reassign via scheduler or needs_driver/uncovered

  // cancellation recovery
  cancelRide(rideId: ID): void; // driver can't make it → needs_driver, replacement requests out
  acceptReplacement(rideId: ID): void; // current user takes it
  swapDriver(rideId: ID, toUserId: ID): void;

  // circles
  requestJoin(circleId: ID): void;
  voteMembership(membershipId: ID, approve: boolean): void;
  createCircle(activityId: ID, name: string): ID;
  leaveCircle(circleId: ID): void;
  setDriverApproval(driverId: ID, approved: boolean): void;
  flagDriver(driverId: ID): void; // student discomfort

  // live ride
  advanceRide(rideId: ID): void; // next lifecycle state
  setRideProgress(rideId: ID, progress: number): void;
  resetRide(rideId: ID): void;
  markReady(rideId: ID): void; // current student
  markPickedUp(rideId: ID, studentId: ID): void;
  markDroppedOff(rideId: ID, studentId: ID): void;
  setSimPlaying(on: boolean): void;
  setActiveRide(rideId: ID | null): void;

  // messaging & notifications
  sendMessage(threadId: ID, body: string): void;
  markThreadRead(threadId: ID): void;
  markNotificationRead(id: ID): void;
  markAllRead(): void;
  dismissToast(id: ID): void;
}

export type KairosStore = KairosData & KairosSession & KairosActions;
