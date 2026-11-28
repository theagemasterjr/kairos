"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { Bot, Drama, GraduationCap, Music, Trophy, Users } from "lucide-react";
import Avatar from "@/components/ui/Avatar";
import { LogoMark } from "@/components/ui/Logo";
import { Reveal, Wrap, h2 } from "./bits";
import { NEIGHBORS } from "./sample";

const FAMILIES = [...NEIGHBORS, { firstName: "Maya", lastName: "Alvarez", avatarHue: 20 }];
const ACTS = [
  { t: "FBLA", icon: GraduationCap }, { t: "Debate", icon: Drama }, { t: "Volleyball", icon: Trophy },
  { t: "Robotics", icon: Bot }, { t: "Orchestra", icon: Music },
];

type Path = { d: string; delay: number; out: boolean };

/** Measures node centres relative to the container and draws curved beams into / out of the hub. */
function useBeams(box: RefObject<HTMLDivElement | null>, hub: RefObject<HTMLDivElement | null>, lefts: RefObject<(HTMLDivElement | null)[]>, rights: RefObject<(HTMLDivElement | null)[]>) {
  const [paths, setPaths] = useState<Path[]>([]);
  useEffect(() => {
    const calc = () => {
      const b = box.current?.getBoundingClientRect(), h = hub.current?.getBoundingClientRect();
      if (!b || !h) return;
      const c = (r: DOMRect) => ({ x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2 });
      const hc = c(h);
      const curve = (a: { x: number; y: number }, z: { x: number; y: number }) => {
        const mx = (a.x + z.x) / 2;
        return `M${a.x} ${a.y}C${mx} ${a.y} ${mx} ${z.y} ${z.x} ${z.y}`;
      };
      const out: Path[] = [];
      lefts.current?.forEach((el, i) => el && out.push({ d: curve(c(el.getBoundingClientRect()), hc), delay: i * 0.45, out: false }));
      rights.current?.forEach((el, i) => el && out.push({ d: curve(hc, c(el.getBoundingClientRect())), delay: 1.2 + i * 0.45, out: true }));
      setPaths(out);
    };
    calc();
    const ro = new ResizeObserver(calc);
    if (box.current) ro.observe(box.current);
    return () => ro.disconnect();
  }, [box, hub, lefts, rights]);
  return paths;
}

const node = "relative z-10 flex items-center gap-2.5 rounded-full bg-white py-1.5 pl-1.5 pr-4 text-[14px] font-semibold text-ink shadow-[0_1px_2px_rgb(9_40_62/0.08),0_8px_24px_-10px_rgb(9_40_62/0.25)] ring-1 ring-line";

/** "One network" — animated beams (21st.dev Animated Beam pattern), families → Kairos → activities. */
export default function Beams() {
  const box = useRef<HTMLDivElement>(null);
  const hub = useRef<HTMLDivElement>(null);
  const lefts = useRef<(HTMLDivElement | null)[]>([]);
  const rights = useRef<(HTMLDivElement | null)[]>([]);
  const paths = useBeams(box, hub, lefts, rights);

  return (
    <Wrap className="pb-24 @5xl:pb-32">
      <div className="grid items-center gap-12 @5xl:grid-cols-[0.8fr_1.2fr] @5xl:gap-16">
        <Reveal>
          <h2 className={h2}>One network. <span className="italic text-aegean">Every family going your way.</span></h2>
          <p className="mt-5 max-w-[30rem] text-[18px] leading-relaxed text-ink-2">
            Kairos quietly connects families who already share a destination, then turns them into a circle with a plan.
          </p>
          <p className="mt-6 flex items-center gap-2 text-[14px] text-ink-3"><Users className="size-4 text-aegean" aria-hidden />Matched by activity, neighborhood and route, never by address.</p>
        </Reveal>

        <Reveal delay={0.05}>
          <div ref={box} className="card relative overflow-hidden rounded-[32px] bg-[radial-gradient(70%_60%_at_50%_50%,#eef6fd,#fff_70%)] px-4 py-10 @3xl:px-10">
            <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden>
              <defs>
                <linearGradient id="beam-g" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#7fb2d6" /><stop offset="0.5" stopColor="#0b4f7c" /><stop offset="1" stopColor="#d4af6a" />
                </linearGradient>
              </defs>
              {paths.map((p, i) => (
                <g key={i} fill="none" strokeLinecap="round">
                  <path d={p.d} stroke="rgb(11 79 124 / 0.12)" strokeWidth="2" />
                  <path
                    d={p.d} pathLength={100} stroke={p.out ? "#d4af6a" : "url(#beam-g)"} strokeWidth="2.5" strokeDasharray="18 82"
                    className="kx-beam" style={{ animationDelay: `${p.delay}s`, filter: `drop-shadow(0 0 4px ${p.out ? "#e9cf96" : "#7fb2d6"})` }}
                  />
                </g>
              ))}
            </svg>
            <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-4 @3xl:gap-10">
              <div className="flex flex-col items-start gap-3.5">
                {FAMILIES.map((f, i) => (
                  <div key={f.firstName} ref={(el) => { lefts.current[i] = el; }} className={node}>
                    <Avatar user={f} size="sm" /><span className="hidden @3xl:inline">The {f.lastName}s</span><span className="@3xl:hidden">{f.lastName}</span>
                  </div>
                ))}
              </div>
              <div ref={hub} className="relative z-10 grid size-24 place-items-center rounded-full bg-white shadow-[0_0_0_10px_rgb(234_244_255/0.9),0_0_0_11px_rgb(212_175_106/0.45),0_20px_40px_-12px_rgb(11_79_124/0.45)] @3xl:size-28">
                <span className="kx-ping absolute inset-0 rounded-full bg-aegean/15 [animation-duration:2.8s]" />
                <LogoMark size={52} />
              </div>
              <div className="flex flex-col items-end gap-3.5">
                {ACTS.map((a, i) => (
                  <div key={a.t} ref={(el) => { rights.current[i] = el; }} className={node}>
                    <span className="grid size-8 place-items-center rounded-full bg-gold-100 text-gold-ink"><a.icon className="size-4" aria-hidden /></span>{a.t}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </Wrap>
  );
}
