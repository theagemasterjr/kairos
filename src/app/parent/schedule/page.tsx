"use client";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/shell/AppShell";
import Segmented from "@/components/ui/Segmented";
import { PageSkeleton, useParent } from "@/components/parent/shared";
import { AvailabilityTab, WeekTab } from "@/components/parent/schedule-week";
import { ActivitiesTab } from "@/components/parent/schedule-activities";
import { DemoSchedule } from "@/components/system/DemoScreens";
import { isDemo } from "@/lib/demo";

type Tab = "week" | "availability" | "activities";

function Schedule() {
  const q = useSearchParams().get("tab");
  const [tab, setTab] = useState<Tab>(q === "availability" || q === "activities" ? q : "week");
  const { s, me, family, kids, ready } = useParent();
  if (!ready || !me || !family) return <PageSkeleton />;
  if (isDemo()) return <DemoSchedule />;
  return (
    <>
      <PageHeader title="Schedule" subtitle="Rides for your kids, and when you can drive" />
      <Segmented
        fullWidth ariaLabel="Schedule view" value={tab} onChange={setTab} className="mb-6 @3xl:w-auto"
        options={[{ value: "week", label: "Week" }, { value: "availability", label: "Availability" }, { value: "activities", label: "Activities" }]}
      />
      {tab === "week" && <WeekTab s={s} kids={kids} />}
      {tab === "availability" && <AvailabilityTab s={s} me={me} kids={kids} />}
      {tab === "activities" && <ActivitiesTab s={s} family={family} kids={kids} />}
    </>
  );
}

export default function SchedulePage() {
  return <Suspense fallback={<PageSkeleton />}><Schedule /></Suspense>;
}
