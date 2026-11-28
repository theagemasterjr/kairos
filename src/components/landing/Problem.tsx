import { Check } from "lucide-react";
import { cx } from "@/components/ui/cx";
import Avatar from "@/components/ui/Avatar";
import { Reveal, Wrap, h2 } from "./bits";
import { DRIVER, NEIGHBORS } from "./sample";

const CHAT = [
  { who: 1, text: "Can anyone take Theo to FBLA Thursday?", tilt: "-rotate-[0.6deg]", pad: "" },
  { who: 2, text: "Sorry, I have a dentist appointment!", tilt: "rotate-[0.5deg]", pad: "@3xl:ml-10" },
  { who: 3, text: "Wait, is practice at 3:30 or 4?", tilt: "-rotate-[0.4deg]", pad: "@3xl:ml-4" },
  { who: 1, text: "Who has Lena on Friday??", tilt: "rotate-[0.7deg]", pad: "@3xl:ml-14" },
  { who: 2, text: "Just seeing this. Who's driving tomorrow?", tilt: "-rotate-[0.5deg]", pad: "@3xl:ml-2" },
];

export default function Problem() {
  return (
    <Wrap id="product" className="py-24 @5xl:py-36">
      <div className="grid gap-14 @5xl:grid-cols-[1fr_0.9fr] @5xl:items-center @5xl:gap-20">
        <Reveal>
          <h2 className={h2}>The school run quietly became a second job.</h2>
          <p className="mt-6 max-w-[32rem] text-[17px] leading-relaxed text-ink-2">
            Who is driving Thursday? Did anyone remember the pickup moved to 4:30? Every week, families lose evenings to group chats,
            last-minute swaps, and the small dread of an unanswered message.
          </p>
          <p className="mt-4 max-w-[32rem] text-[17px] leading-relaxed text-ink-2">
            Kairos turns that scramble into one shared weekly plan. Your circle knows who is driving, and you can see every ride as it happens.
          </p>
        </Reveal>

        {/* chaos → order: the thread fades out, a single clear plan takes over */}
        <Reveal delay={0.1}>
          <div className="relative mx-auto w-full max-w-[460px]">
            <div
              className="grid gap-2.5 [-webkit-mask-image:linear-gradient(to_bottom,#000_45%,transparent)] [mask-image:linear-gradient(to_bottom,#000_45%,transparent)]"
              aria-label="A typical carpool group chat"
              role="img"
            >
              {CHAT.map((m, i) => (
                <div key={i} className={cx("flex items-end gap-2.5", m.pad)}>
                  <Avatar user={NEIGHBORS[m.who]} size="sm" />
                  <p className={cx("card max-w-[18rem] rounded-[20px] rounded-bl-md px-4 py-2.5 text-[15px] text-ink-2", m.tilt)}>{m.text}</p>
                </div>
              ))}
            </div>
            <div className="relative -mt-6 rounded-[24px] bg-aegean p-5 text-white shadow-lift">
              <p className="text-[13px] text-white/70">One plan, shared with your circle</p>
              <div className="mt-3 flex items-center gap-3">
                <Avatar user={DRIVER} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-semibold">Tuesday · FBLA drop-off</p>
                  <p className="truncate text-[14px] text-white/75">Mrs. Patel driving · 3:15 PM</p>
                </div>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-white/15"><Check className="size-4" aria-hidden /></span>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </Wrap>
  );
}
