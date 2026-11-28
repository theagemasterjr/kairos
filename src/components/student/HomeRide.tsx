"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { CheckCircle2, Clock, MapPin, MessageCircle, Navigation, ThumbsUp } from "lucide-react";
import { rideEta } from "@/lib/selectors";
import { fmtTime } from "@/lib/dates";
import { useKairos } from "@/lib/store";
import Button from "@/components/ui/Button";
import StatusPill from "@/components/ui/StatusPill";
import DriverCard, { PlateChip } from "@/components/ride/DriverCard";
import EtaHero from "@/components/ride/EtaHero";
import { arrangingNote, dayLabel, RideChatSheet, type RideView } from "./shared";
import { SkyArcs } from "@/components/parent/home";

type Phase = "upcoming" | "coming" | "arrived" | "riding" | "done";
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function phaseOf(v: RideView, meId: string): Phase {
  const { ride } = v;
  if (ride.status === "completed" || ride.droppedOffIds.includes(meId) || ride.status === "dropped_off") return "done";
  if (ride.pickedUpIds.includes(meId) || ride.status === "picked_up" || ride.status === "in_transit") return "riding";
  if (ride.status === "arrived") return "arrived";
  if (ride.status === "departed" || ride.status === "approaching") return "coming";
  return "upcoming";
}

const ease = [0.16, 1, 0.3, 1] as const;

export default function RideHero({ v, meId }: { v: RideView; meId: string }) {
  const markReady = useKairos((s) => s.markReady);
  const [chat, setChat] = useState(false);
  const phase = phaseOf(v, meId);
  const { ride, driver, vehicle } = v;
  const e = rideEta(ride);
  const car = vehicle ? `${cap(vehicle.color)} ${vehicle.make} ${vehicle.model}` : "";
  const message = v.hasThread && driver && (
    <Button variant="secondary" size="lg" icon={<MessageCircle className="size-5" />} onClick={() => setChat(true)}>Message driver</Button>
  );
  const note = arrangingNote(ride.status);

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={phase} layout
          initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, ease }}
          className="space-y-3"
        >
          {phase === "upcoming" && (
            <section className="glass-aegean overflow-hidden rounded-[30px]" aria-label="Next ride">
              <SkyArcs />
              <div className="relative z-[2] p-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-[14px] font-medium text-white/75">Your next ride · {dayLabel(ride.date)}</p>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-semibold text-white ring-1 ring-inset ring-white/20">
                    <span className={ride.status === "confirmed" ? "size-1.5 rounded-full bg-[#7ee2b0]" : "size-1.5 rounded-full bg-gold"} />
                    {ride.status === "confirmed" ? "Confirmed" : "Being arranged"}
                  </span>
                </div>
                <p className="mt-4 text-[64px] font-semibold leading-none tracking-[-0.045em] text-white tnum">{fmtTime(ride.time)}</p>
                <p className="mt-2 font-display text-[22px] leading-tight text-white">
                  {ride.direction === "dropoff" ? `Be at ${v.activity.name} by this time` : `${v.activity.name} ends`}
                </p>
                <dl className="mt-5 grid grid-cols-2 gap-2 text-[14px]">
                  <div className="rounded-[18px] bg-white/10 p-3 ring-1 ring-inset ring-white/15">
                    <dt className="flex items-center gap-1.5 text-[12px] text-white/65"><MapPin className="size-3.5" aria-hidden />Meet at</dt>
                    <dd className="mt-1 font-semibold leading-snug text-white">{v.pickupName}</dd>
                  </div>
                  <div className="rounded-[18px] bg-white/10 p-3 ring-1 ring-inset ring-white/15">
                    <dt className="flex items-center gap-1.5 text-[12px] text-white/65"><Navigation className="size-3.5" aria-hidden />Going to</dt>
                    <dd className="mt-1 font-semibold leading-snug text-white">{v.destName}</dd>
                  </div>
                  {vehicle && (
                    <div className="col-span-2 flex items-center justify-between gap-3 rounded-[18px] bg-white/10 p-3 ring-1 ring-inset ring-white/15">
                      <div>
                        <dt className="flex items-center gap-1.5 text-[12px] text-white/65"><Clock className="size-3.5" aria-hidden />Look for</dt>
                        <dd className="mt-1 font-semibold text-white">{car}</dd>
                      </div>
                      <span className="rounded-[8px] bg-white px-2.5 py-1 font-mono text-[13px] font-bold tracking-[0.12em] text-ink">{vehicle.plate}</span>
                    </div>
                  )}
                </dl>
              </div>
            </section>
          )}

          {phase === "coming" && (
            <EtaHero
              tone="aegean" minutes={e.minutes} arrivalLabel={e.arrivalLabel} status={ride.status}
              label={`Arriving at ${v.pickupName}`} progress={ride.live?.progress}
            />
          )}

          {phase === "arrived" && (
            <section className="glass-aegean rounded-[28px] p-5" aria-live="polite">
              <StatusPill status="arrived" />
              <h2 className="mt-3 text-[28px] font-semibold leading-tight text-white" style={{ letterSpacing: "-0.02em" }}>Your ride is here</h2>
              <p className="mt-1 text-[17px] text-white/85">Head to {v.pickupName}</p>
              {vehicle && (
                <div className="mt-5 rounded-[20px] bg-white p-4 text-ink">
                  <p className="text-[13px] text-ink-3">Look for</p>
                  <p className="mt-0.5 text-[22px] font-semibold leading-tight">{car}</p>
                  <PlateChip plate={vehicle.plate} className="mt-3 !px-3 !py-1 !text-[22px]" />
                </div>
              )}
            </section>
          )}

          {phase === "riding" && (
            <EtaHero
              tone="aegean" minutes={e.minutes} arrivalLabel={e.arrivalLabel} status={ride.status}
              label={`On the way to ${v.destName}`} progress={ride.live?.progress}
            />
          )}

          {phase === "done" && (
            <section className="card flex items-start gap-4 p-5" aria-live="polite">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-ok-100 text-ok"><CheckCircle2 className="size-6" aria-hidden /></span>
              <div>
                <h2 className="text-[20px] font-semibold text-ink">You&apos;re there</h2>
                <p className="mt-1 text-[15px] text-ink-2">Dropped off at {v.destName}. Your parent has been told you arrived safely.</p>
              </div>
            </section>
          )}

          {phase !== "done" && driver && vehicle && !(phase === "arrived") && <DriverCard driver={driver} vehicle={vehicle} />}
          {phase === "upcoming" && note && <p className="card p-4 text-[15px] text-ink-2">{note}</p>}

          {(phase === "coming" || phase === "arrived") && (
            <div className="flex flex-wrap gap-2.5">
              <Button href="/student/live" size="lg" icon={<Navigation className="size-5" />} className="flex-1">View live</Button>
              <Button
                variant="secondary" size="lg" disabled={v.ready} onClick={() => markReady(ride.id)}
                icon={<ThumbsUp className="size-5" />} className="flex-1"
              >
                {v.ready ? "Driver knows you're ready" : "I'm ready"}
              </Button>
              {message}
            </div>
          )}
          {phase === "riding" && (
            <div className="flex flex-wrap gap-2.5">
              <Button href="/student/live" size="lg" icon={<Navigation className="size-5" />} className="flex-1">View live</Button>
              {message}
            </div>
          )}
          {phase === "upcoming" && message && <div className="flex">{message}</div>}
        </motion.div>
      </AnimatePresence>
      <RideChatSheet threadId={v.threadId} title={v.activity.name} open={chat} onClose={() => setChat(false)} />
    </>
  );
}
