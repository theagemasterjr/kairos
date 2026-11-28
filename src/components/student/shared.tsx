"use client";
import { useEffect, useMemo } from "react";
import { useKairos } from "@/lib/store";
import type { S } from "@/lib/selectors";
import { addDays, dayName, parseISO, todayISO } from "@/lib/dates";
import type { Ride, User, Vehicle, Activity } from "@/lib/types";
import ChatThread from "@/components/ride/ChatThread";
import Sheet from "@/components/ui/Sheet";

export const QUICK_REPLIES = ["I'm ready", "Running a few minutes late", "Where should I meet you?", "My activity ended early"];

export interface RideView {
  ride: Ride;
  activity: Activity;
  driver?: User;
  vehicle?: Vehicle;
  /** where the student gets in */
  pickupName: string;
  /** where the student is headed */
  destName: string;
  threadId: string;
  hasThread: boolean;
  ready: boolean;
}

/** Everything the student UI needs to describe one ride. Call inside useMemo. */
export function rideView(s: S, ride: Ride, meId: string): RideView {
  const activity = s.activities[ride.activityId];
  const driver = ride.driverId ? s.users[ride.driverId] : undefined;
  const dFam = driver ? s.families[driver.familyId] : undefined;
  const vehicle = dFam?.vehicleId ? s.vehicles[dFam.vehicleId] : undefined;
  const home = s.families[s.users[meId]?.familyId]?.home.name ?? "Home";
  const stops = ride.live?.stops ?? [];
  const pickupName = stops.find((x) => x.kind === "pickup" && x.studentIds.includes(meId))?.place.name ?? (ride.direction === "dropoff" ? home : activity.place.name);
  const destName = stops.find((x) => x.kind === "dropoff" && x.studentIds.includes(meId))?.place.name ?? (ride.direction === "dropoff" ? activity.place.name : home);
  const threadId = `t_ride_${ride.id}`;
  return { ride, activity, driver, vehicle, pickupName, destName, threadId, hasThread: !!s.threads[threadId], ready: !!ride.readyIds?.includes(meId) };
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "Today" / "Tomorrow" / "Thursday, Nov 28" */
export function dayLabel(date: string) {
  const t = todayISO();
  if (date === t) return "Today";
  if (date === addDays(t, 1)) return "Tomorrow";
  const d = parseISO(date);
  return `${dayName(date)}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
}

/** Plain-language state for rides with no confirmed driver yet. */
export function arrangingNote(status: Ride["status"]): string | null {
  if (status === "unassigned" || status === "needs_driver" || status === "uncovered") return "Your parent is arranging this ride.";
  if (status === "scheduled") return "A driver has been matched and is confirming.";
  return null;
}

/** Ride thread in a bottom sheet with quick replies. Marks the thread read while open. */
export function RideChatSheet({ threadId, title, open, onClose }: { threadId: string; title: string; open: boolean; onClose: () => void }) {
  const s = useKairos();
  const messages = useMemo(() => s.messages.filter((m) => m.threadId === threadId).sort((a, b) => a.at - b.at), [s.messages, threadId]);
  const count = messages.length;
  const markRead = s.markThreadRead;
  useEffect(() => { if (open) markRead(threadId); }, [open, threadId, count, markRead]);
  if (!s.currentUserId) return null;
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <p className="mb-2 text-[13px] text-ink-3">Your parent can see ride messages.</p>
      <ChatThread embedded messages={messages} users={s.users} meId={s.currentUserId} onSend={(b) => s.sendMessage(threadId, b)} quickReplies={QUICK_REPLIES} />
    </Sheet>
  );
}
