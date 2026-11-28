import type { ReactNode } from "react";
import { BatteryFull, Signal, Wifi } from "lucide-react";
import { cx } from "@/components/ui/cx";

/** Realistic iPhone (393×852 proportions, dynamic island, titanium edge). Size it with a width class. */
export default function Phone({ children, className, time = "5:31" }: { children: ReactNode; className?: string; time?: string }) {
  return (
    <div
      className={cx(
        "relative aspect-[393/852] w-[320px] max-w-full rounded-[54px] p-[10px]",
        "bg-[linear-gradient(145deg,#4a5661,#141d24_42%,#2a353e_70%,#4a5661)]",
        "shadow-[inset_0_0_0_1.5px_#6b7883,inset_0_0_0_3px_#0b1116,0_50px_90px_-35px_rgb(9_40_62/0.55),0_22px_40px_-22px_rgb(9_40_62/0.4)]",
        className,
      )}
    >
      {/* side buttons */}
      <span aria-hidden className="absolute -left-[2.5px] top-[17%] h-[4%] w-[3px] rounded-l bg-[#3a4651]" />
      <span aria-hidden className="absolute -left-[2.5px] top-[24%] h-[7.5%] w-[3px] rounded-l bg-[#3a4651]" />
      <span aria-hidden className="absolute -left-[2.5px] top-[33%] h-[7.5%] w-[3px] rounded-l bg-[#3a4651]" />
      <span aria-hidden className="absolute -right-[2.5px] top-[27%] h-[11%] w-[3px] rounded-r bg-[#3a4651]" />
      <div className="relative h-full overflow-hidden rounded-[44px] bg-marble">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-[52px] items-center justify-between px-[26px] pt-1 text-[14px] font-semibold text-ink tnum">
          <span className="w-12">{time}</span>
          <span className="absolute left-1/2 top-[11px] h-[30px] w-[31%] -translate-x-1/2 rounded-full bg-black" />
          <span className="flex w-12 items-center justify-end gap-1" aria-hidden>
            <Signal className="size-3.5" />
            <Wifi className="size-3.5" />
            <BatteryFull className="size-[18px]" />
          </span>
        </div>
        {children}
        <span aria-hidden className="pointer-events-none absolute bottom-2 left-1/2 z-30 h-[5px] w-[36%] -translate-x-1/2 rounded-full bg-ink/80" />
        {/* glass reflection */}
        <span aria-hidden className="pointer-events-none absolute inset-0 z-30 rounded-[44px] bg-[linear-gradient(115deg,rgb(255_255_255/0.22),transparent_32%,transparent_70%,rgb(255_255_255/0.06))]" />
      </div>
    </div>
  );
}
