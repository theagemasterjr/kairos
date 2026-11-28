"use client";
import { useEffect, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { CalendarDays, CircleUserRound, House, MessageCircle, Radio, Users, type LucideProps } from "lucide-react";
import { useHydrated, useKairos } from "@/lib/store";
import type { Role, RideStatus } from "@/lib/types";
import Avatar from "../ui/Avatar";
import Logo from "../ui/Logo";
import NotificationCenter from "../ui/NotificationCenter";
import { cx } from "../ui/cx";

interface NavItem { href: string; label: string; icon: ComponentType<LucideProps>; live?: boolean }

const NAV: Record<Role, NavItem[]> = {
  parent: [
    { href: "/parent", label: "Home", icon: House },
    { href: "/parent/schedule", label: "Schedule", icon: CalendarDays },
    { href: "/parent/circles", label: "Circles", icon: Users },
    { href: "/parent/live", label: "Live", icon: Radio, live: true },
    { href: "/parent/profile", label: "Profile", icon: CircleUserRound },
  ],
  student: [
    { href: "/student", label: "Home", icon: House },
    { href: "/student/schedule", label: "Schedule", icon: CalendarDays },
    { href: "/student/live", label: "Live", icon: Radio, live: true },
    { href: "/student/messages", label: "Messages", icon: MessageCircle },
    { href: "/student/profile", label: "Profile", icon: CircleUserRound },
  ],
};

const LIVE: RideStatus[] = ["departed", "approaching", "arrived", "picked_up", "in_transit"];
const spring = { type: "spring", stiffness: 500, damping: 40 } as const;

const isActive = (path: string, href: string, role: Role) =>
  href === `/${role}` ? path === href : path === href || path.startsWith(`${href}/`);

function LiveDot() {
  return (
    <span className="absolute -right-1 -top-0.5 grid size-2.5 place-items-center" aria-label="Ride in progress">
      <span className="kx-ping absolute inset-0 rounded-full bg-live" />
      <span className="relative size-2 rounded-full bg-live ring-2 ring-white" />
    </span>
  );
}

export default function AppShell({ role, children }: { role: Role; children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const hydrated = useHydrated();
  const uid = useKairos((s) => s.currentUserId);
  const user = useKairos((s) => (s.currentUserId ? s.users[s.currentUserId] : undefined));
  const rideLive = useKairos((s) => {
    const r = s.activeRideId ? s.rides[s.activeRideId] : undefined;
    return !!r && LIVE.includes(r.status);
  });

  useEffect(() => {
    if (!hydrated) return;
    if (!uid || !user) router.replace("/login");
    else if (user.role !== role) router.replace(`/${user.role}`);
  }, [hydrated, uid, user, role, router]);

  if (!hydrated || !user || user.role !== role) {
    return <div className="min-h-[var(--app-h)]" aria-busy="true" />;
  }
  const items = NAV[role];

  return (
    <div className="app-bg flex min-h-[var(--app-h)] flex-col @5xl:flex-row">
      {/* desktop sidebar */}
      <aside className="sticky top-0 hidden h-[var(--app-h)] w-[264px] shrink-0 flex-col border-r border-white/70 bg-[linear-gradient(180deg,rgb(255_255_255/0.72),rgb(255_255_255/0.45))] px-4 py-5 backdrop-blur-xl @5xl:flex">
        <div className="flex items-center justify-between px-2">
          <Link href={`/${role}`} aria-label="Kairos home"><Logo size={28} /></Link>
          <NotificationCenter />
        </div>
        <nav aria-label="Primary" className="mt-8 flex flex-col gap-1">
          {items.map(({ href, label, icon: Icon, live }) => {
            const on = isActive(path, href, role);
            return (
              <Link
                key={href} href={href} aria-current={on ? "page" : undefined}
                className={cx("relative flex h-11 items-center gap-3 rounded-[12px] px-3 text-[15px] font-medium transition-colors", on ? "text-aegean" : "text-ink-2 hover:bg-ink/[0.04] hover:text-ink")}
              >
                {on && (
                  <motion.span
                    layoutId="nav-side" transition={spring}
                    className="absolute inset-0 rounded-[12px] bg-white shadow-[0_1px_2px_rgb(9_40_62/0.08),inset_0_0_0_1px_var(--color-line)]"
                  />
                )}
                <span className="relative">
                  <Icon className="size-5" strokeWidth={on ? 2.2 : 1.8} aria-hidden />
                  {live && rideLive && <LiveDot />}
                </span>
                <span className="relative">{label}</span>
              </Link>
            );
          })}
        </nav>
        <Link
          href={`/${role}/profile`}
          className="mt-auto flex items-center gap-3 rounded-[16px] p-2.5 transition-colors hover:bg-ink/[0.04]"
        >
          <Avatar user={user} size="md" />
          <span className="min-w-0">
            <span className="block truncate text-[15px] font-medium text-ink">{user.firstName} {user.lastName}</span>
            <span className="block text-[13px] capitalize text-ink-3">{role}</span>
          </span>
        </Link>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* iOS-style status-bar scrim so content never sits raw under the clock / island */}
        <div className="sticky top-0 z-[var(--z-nav)] h-0 @5xl:hidden" aria-hidden>
          <div className="h-[calc(var(--safe-top)+8px)] bg-[linear-gradient(180deg,rgb(248_247_244/0.92),rgb(248_247_244/0.6)_60%,transparent)] backdrop-blur-md [mask-image:linear-gradient(180deg,#000_55%,transparent)]" />
        </div>
        <main className="mx-auto w-full max-w-[1120px] flex-1 @5xl:max-w-[1320px] px-5 pb-[var(--nav-clear)] pt-[calc(var(--safe-top)+12px)] @3xl:px-8 @5xl:pb-12 @5xl:pt-10">
          <motion.div
            key={path}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            {children}
          </motion.div>
        </main>

        {/* mobile floating nav: zero-height sticky rail keeps the pill pinned to the viewport/device */}
        <div className="sticky bottom-0 z-[var(--z-nav)] h-0 @5xl:hidden">
          <nav
            aria-label="Primary"
            className="glass absolute inset-x-4 mx-auto flex max-w-[440px] gap-0.5 rounded-full p-1"
            style={{ bottom: "calc(var(--safe-bottom) + 10px)" }}
          >
            {items.map(({ href, label, icon: Icon, live }) => {
              const on = isActive(path, href, role);
              return (
                <Link
                  key={href} href={href} aria-current={on ? "page" : undefined}
                  className={cx("relative z-[2] flex h-[58px] min-w-0 flex-1 flex-col items-center justify-center gap-[3px] rounded-full text-[11px] font-semibold tracking-[0.01em] transition-colors duration-300", on ? "text-aegean" : "text-ink-3 hover:text-ink")}
                >
                  {on && (
                    <motion.span
                      layoutId="nav-pill" transition={spring}
                      className="absolute inset-0 rounded-full bg-[radial-gradient(120%_100%_at_30%_0%,#fff,rgb(234_244_255/0.85))] shadow-[inset_0_1px_1px_#fff,inset_0_-1px_2px_rgb(11_79_124/0.1),0_4px_14px_-4px_rgb(11_79_124/0.35),0_0_0_0.5px_rgb(11_79_124/0.12)]"
                    />
                  )}
                  <motion.span className="relative" animate={{ y: on ? -1 : 0, scale: on ? 1.06 : 1 }} transition={spring}>
                    <Icon className="size-[22px]" strokeWidth={on ? 2.2 : 1.8} aria-hidden />
                    {live && rideLive && <LiveDot />}
                  </motion.span>
                  <span className="relative">{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}

/** Page title block. Puts the notification bell on the right on mobile (the sidebar has its own on desktop). */
export function PageHeader({ title, subtitle, right, className }: { title: string; subtitle?: string; right?: ReactNode; className?: string }) {
  return (
    <header className={cx("mb-6 flex items-start justify-between gap-3 @5xl:mb-9", className)}>
      <motion.div className="min-w-0" initial={{ opacity: 0, y: 10, filter: "blur(6px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
        <h1 className="title-display text-[36px] text-ink @5xl:text-[46px]">{title}</h1>
        {subtitle && <p className="mt-1.5 text-[15px] text-ink-3">{subtitle}</p>}
      </motion.div>
      <div className="flex shrink-0 items-center gap-2">
        {right}
        <NotificationCenter className="@5xl:hidden" />
      </div>
    </header>
  );
}
