"use client";
import { useState, type ReactNode } from "react";
import { notFound } from "next/navigation";
import { MessageCircle, Phone, CalendarDays, Radio } from "lucide-react";
import Logo, { LogoMark } from "@/components/ui/Logo";
import Button from "@/components/ui/Button";
import Segmented from "@/components/ui/Segmented";
import Sheet from "@/components/ui/Sheet";
import Avatar, { AvatarStack } from "@/components/ui/Avatar";
import StatusPill from "@/components/ui/StatusPill";
import Toggle from "@/components/ui/Toggle";
import Chip from "@/components/ui/Chip";
import EmptyState from "@/components/ui/EmptyState";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import MockMap from "@/components/map/MockMap";
import EtaHero from "@/components/ride/EtaHero";
import DriverCard from "@/components/ride/DriverCard";
import RideTimeline from "@/components/ride/RideTimeline";
import RideCard from "@/components/ride/RideCard";
import ChatThread from "@/components/ride/ChatThread";
import { pointAt, routeThrough } from "@/lib/geo";
import type { Activity, Message, Ride, RideStatus, User, Vehicle } from "@/lib/types";

const U = (id: string, firstName: string, lastName: string, avatarHue: number, extra: Partial<User> = {}): User => ({
  id, familyId: "f-" + id, role: "parent", firstName, lastName, avatarHue, ...extra,
});
const priya = U("u1", "Priya", "Patel", 200, { driverName: "Mrs. Patel" });
const dan = U("u2", "Daniel", "Okafor", 28, { driverName: "Mr. Okafor" });
const maya = U("u3", "Maya", "Patel", 320, { role: "student", grade: "10" });
const leo = U("u4", "Leo", "Okafor", 150, { role: "student", grade: "9" });
const ana = U("u5", "Ana", "Reyes", 260, { role: "student", grade: "10" });
const users = Object.fromEntries([priya, dan, maya, leo, ana].map((u) => [u.id, u]));

const car: Vehicle = { id: "v1", familyId: "f-u1", make: "Volvo", model: "XC90", color: "silver", plate: "7KRS 204", seats: 6 };
const fbla: Activity = {
  id: "a1", communityId: "c1", name: "FBLA", place: { name: "Lincoln High School", point: { x: 600, y: 300 } },
  days: [0, 2], start: "15:30", end: "17:00", hue: 215,
};
const volley: Activity = { ...fbla, id: "a2", name: "Volleyball", place: { name: "Harbor Rec Center", point: { x: 800, y: 500 } }, hue: 25 };
const ride = (status: RideStatus, direction: "dropoff" | "pickup" = "dropoff", driverId?: string): Ride => ({
  id: "r-" + status, circleId: "c1", activityId: "a1", date: "2026-11-27", direction, time: direction === "dropoff" ? "15:30" : "17:00",
  driverId, passengerIds: [], status, declinedBy: [], pickedUpIds: [], droppedOffIds: [],
});

const home = { x: 200, y: 700 }, school = { x: 600, y: 300 };
const route = routeThrough([{ x: 400, y: 800 }, home, { x: 600, y: 700 }, school]);
const veh = pointAt(route, 0.42);

const now = Date.now();
const msgs: Message[] = [
  { id: "m1", threadId: "t", authorId: "system", kind: "system", body: "Northside FBLA circle · Monday", at: now - 3 * 3600e3 },
  { id: "m2", threadId: "t", authorId: "u1", kind: "text", body: "I can take Monday's drop-off.", at: now - 3 * 3600e3 + 1000 },
  { id: "m3", threadId: "t", authorId: "u1", kind: "text", body: "Leaving around 3:05.", at: now - 3 * 3600e3 + 2000 },
  { id: "m4", threadId: "t", authorId: "u2", kind: "text", body: "Perfect, Leo will be ready.", at: now - 3 * 3600e3 + 90_000 },
  { id: "m5", threadId: "t", authorId: "u1", kind: "assignment", body: "You're driving Monday's drop-off to FBLA.", at: now - 2 * 3600e3, ref: { rideId: "r1" } },
  { id: "m6", threadId: "t", authorId: "u3", kind: "text", body: "Thanks Mrs. Patel!", at: now - 3600e3 },
  { id: "m7", threadId: "t", authorId: "u5", kind: "membership", body: "Ana Reyes's family asked to join this circle.", at: now - 600e3, ref: { membershipId: "mm1" } },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-12">
      <h2 className="mb-4 text-[20px] font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

function Gallery() {
  const [seg, setSeg] = useState("week");
  const [sheet, setSheet] = useState(false);
  const [on, setOn] = useState(true);
  const [days, setDays] = useState<number[]>([0, 2]);
  const [sel, setSel] = useState<string | undefined>("pickup");
  const [chat, setChat] = useState(msgs);
  const [mins, setMins] = useState(6);
  const statuses: RideStatus[] = ["scheduled", "confirmed", "departed", "approaching", "picked_up", "in_transit", "dropped_off"];

  return (
    <div className="mx-auto max-w-[1120px] px-5 py-10 @3xl:px-8">
      <div className="flex items-center justify-between">
        <Logo size={32} />
        <span className="flex items-center gap-3"><LogoMark size={44} /><span className="rounded-lg bg-midnight p-2"><Logo tone="white" size={24} /></span></span>
      </div>
      <h1 className="mt-6 text-[30px] font-semibold">Kairos UI kit</h1>
      <p className="text-[15px] text-ink-2">Dev-only gallery. No store data.</p>

      <Section title="Map">
        <div className="grid gap-4 @3xl:grid-cols-[390px_1fr]">
          <MockMap
            className="h-[500px] rounded-[28px]" interactive
            routes={[{ points: route, progress: 0.42 }]} vehicle={{ ...veh, label: "6 min away" }}
            markers={[
              { id: "pickup", point: home, kind: "pickup", label: "Pickup" },
              { id: "dropoff", point: school, kind: "dropoff", label: "FBLA" },
              { id: "home", point: { x: 400, y: 800 }, kind: "home" },
            ]}
            fit={route} selectedId={sel} onMarkerSelect={setSel}
          />
          <MockMap
            className="h-[500px] rounded-[28px]" interactive follow
            routes={[{ points: route, progress: 0.42 }, { points: routeThrough([{ x: 800, y: 500 }, { x: 800, y: 200 }]), tone: "muted" }]}
            vehicle={veh}
            markers={[{ id: "a", point: fbla.place.point, kind: "activity", label: "Lincoln High" }, { id: "s", point: { x: 800, y: 500 }, kind: "student", label: "Maya" }]}
            fit={[veh.point]}
          >
            <div className="glass-strong absolute left-3 top-3 rounded-full px-3.5 py-2 text-[13px] font-medium">Overlay slot · follow mode</div>
          </MockMap>
        </div>
      </Section>

      <Section title="ETA hero">
        <div className="grid gap-4 @3xl:grid-cols-2">
          <EtaHero tone="aegean" minutes={mins} arrivalLabel="5:42 PM" label="Arriving at pickup" status="approaching" progress={0.62} />
          <EtaHero minutes={mins} arrivalLabel="5:42 PM" label="Arriving at pickup" status="departed" progress={0.3} />
        </div>
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setMins((m) => Math.max(0, m - 1))}>-1 min</Button>
          <Button size="sm" variant="secondary" onClick={() => setMins((m) => m + 3)}>+3 min</Button>
        </div>
      </Section>

      <Section title="Driver card">
        <div className="grid gap-4 @3xl:grid-cols-2">
          <DriverCard
            driver={priya} vehicle={car}
            actions={<><Button size="sm" variant="glass" aria-label="Message" icon={<MessageCircle className="size-4" />} /><Button size="sm" variant="glass" aria-label="Call" icon={<Phone className="size-4" />} /></>}
          />
          <DriverCard compact driver={dan} vehicle={{ ...car, color: "midnight blue", make: "Toyota", model: "Sienna", plate: "9TTA 118" }} />
        </div>
      </Section>

      <Section title="Timeline">
        <div className="grid gap-6 @3xl:grid-cols-3">
          {(["confirmed", "approaching", "in_transit"] as RideStatus[]).map((s) => (
            <div key={s} className="card p-5">
              <p className="mb-3 text-[13px] text-ink-3">{s}</p>
              <RideTimeline status={s} times={{ scheduled: "Mon 9:12", confirmed: "Mon 9:40", departed: "3:05 PM" }} />
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-4 @3xl:grid-cols-2">
          {statuses.slice(1, 5).map((s) => <RideTimeline key={s} orientation="horizontal" status={s} times={{ departed: "3:05 PM" }} className="card p-4" />)}
        </div>
      </Section>

      <Section title="Ride cards & status">
        <div className="mb-4 flex flex-wrap gap-2">
          {(["unassigned", "scheduled", "confirmed", "departed", "approaching", "picked_up", "dropped_off", "needs_driver", "uncovered"] as RideStatus[]).map((s) => <StatusPill key={s} status={s} />)}
        </div>
        <div className="grid gap-3 @3xl:grid-cols-2">
          <RideCard ride={ride("confirmed", "dropoff", "u1")} activity={fbla} driver={priya} passengers={[maya, leo, ana, maya]} onClick={() => setSheet(true)} />
          <RideCard ride={ride("departed", "pickup", "u2")} activity={volley} driver={dan} passengers={[maya]} href="/ui-preview" />
          <RideCard ride={ride("scheduled", "dropoff", "u1")} activity={fbla} passengers={[maya, leo]} isMeDriving />
          <RideCard expanded ride={ride("needs_driver", "pickup")} activity={volley} passengers={[leo, ana]} />
        </div>
      </Section>

      <Section title="Chat">
        <div className="mx-auto max-w-[460px]">
          <ChatThread
            messages={chat} users={users} meId="u3" quickReplies={["On my way", "Running 5 min late", "Thanks!"]}
            onSend={(body) => setChat((c) => [...c, { id: "n" + c.length, threadId: "t", authorId: "u3", kind: "text", body, at: Date.now() }])}
            renderCard={(m) => m.kind === "membership"
              ? <><Button size="sm">Approve</Button><Button size="sm" variant="secondary">Decline</Button></>
              : <Button size="sm">Confirm</Button>}
          />
        </div>
      </Section>

      <Section title="Controls">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Primary</Button><Button variant="secondary">Secondary</Button>
          <span className="rounded-full bg-[linear-gradient(120deg,#9fc4e0,#e9dcc0)] p-2"><Button variant="glass">Glass</Button></span>
          <Button variant="ghost">Ghost</Button><Button variant="danger">Cancel ride</Button>
          <Button loading>Saving</Button><Button disabled>Disabled</Button>
          <Button size="sm">Small</Button><Button size="lg">Large</Button>
          <Button href="/ui-preview" icon={<Radio className="size-4" />}>Link button</Button>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Segmented ariaLabel="Range" value={seg} onChange={setSeg} options={[{ value: "day", label: "Day" }, { value: "week", label: "Week" }, { value: "month", label: "Month", icon: <CalendarDays className="size-4" /> }]} />
          <Toggle label="Notifications" checked={on} onChange={setOn} />
          <Button variant="secondary" onClick={() => setSheet(true)}>Open sheet</Button>
          <span className="flex items-center gap-3">
            {[priya, dan, maya].map((u) => <Avatar key={u.id} user={u} size="lg" />)}
            <Avatar user={leo} size="md" status="live" /><Avatar user={ana} size="xs" />
            <AvatarStack users={[priya, dan, maya, leo, ana]} />
          </span>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
            <Chip key={i} aria-label={`Day ${i + 1}`} selected={days.includes(i)} onClick={() => setDays((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]))}>{d}</Chip>
          ))}
        </div>
        <div className="mt-6 grid max-w-[520px] gap-4">
          <Field label="Family name" hint="Shown to your circle"><Input placeholder="Patel" /></Field>
          <Field label="Email" error="Enter a valid email"><Input invalid defaultValue="priya@" /></Field>
          <Field label="Neighborhood"><Select defaultValue="n"><option value="n">Northside</option><option>Harborside</option></Select></Field>
          <Field label="Notes"><Textarea placeholder="Anything drivers should know" /></Field>
        </div>
      </Section>

      <Section title="Empty state">
        <div className="card"><EmptyState title="No rides this week" body="Add an activity and Kairos will build your schedule." action={<Button>Add activity</Button>} /></div>
      </Section>

      <Sheet open={sheet} onClose={() => setSheet(false)} title="Ride details">
        <RideTimeline status="approaching" times={{ confirmed: "9:40 AM" }} />
        <Button className="mt-5 w-full" onClick={() => setSheet(false)}>Done</Button>
      </Sheet>
    </div>
  );
}

export default function UiPreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Gallery />;
}
