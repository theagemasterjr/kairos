"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { MotionConfig } from "motion/react";

/** Real device viewports (CSS px). The whole device is scaled uniformly to fit the window — never squashed. */
const DEVICES = [
  { name: "iPhone 15", w: 393, h: 852, top: 59, bottom: 34, radius: 55, island: true },
  { name: "iPhone 15 Pro Max", w: 430, h: 932, top: 59, bottom: 34, radius: 55, island: true },
  { name: "iPhone 13 mini", w: 375, h: 812, top: 50, bottom: 34, radius: 44, island: false },
];
const BEZEL = 12;

function watchFrame(cb: () => void) {
  const el = document.querySelector(".app-frame");
  if (!el) return () => {};
  const ro = new ResizeObserver(cb);
  ro.observe(el);
  return () => ro.disconnect();
}

/** True when the app container is desktop-wide (≥1024px). Follows the frame, so the phone preview reports false. */
export function useWide(min = 1024) {
  // read synchronously on client navigation, so a page doesn't render its phone layout first and then re-render
  return useSyncExternalStore(
    watchFrame,
    () => (document.querySelector(".app-frame")?.clientWidth ?? 0) >= min,
    () => false,
  );
}

/** True when rendering inside the phone preview. Overlays then stay inside the (scaled) device instead of
 *  using the browser top layer, which ignores the device's transform. Toggling preview remounts the app. */
export function useInPreview() {
  const [on, setOn] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- DOM read after mount
  useEffect(() => setOn(!!document.querySelector("[data-preview]")), []);
  return on;
}

/** Wraps the whole app. Alt+Shift+K toggles phone ⇄ desktop; Alt+Shift+W cycles device models. */
export default function AppFrame({ children, dev }: { children: React.ReactNode; dev?: React.ReactNode }) {
  const [preview, setPreview] = useState(false);
  const [di, setDi] = useState(0);
  const [scale, setScale] = useState(1);
  const d = DEVICES[di];

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage only exists client-side
      setPreview(sessionStorage.getItem("kairos-preview") === "1");
      setDi(Number(sessionStorage.getItem("kairos-device") ?? 0) % DEVICES.length);
    } catch {}
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || !e.shiftKey) return;
      if (e.code === "KeyK") {
        e.preventDefault();
        setPreview((p) => {
          try { sessionStorage.setItem("kairos-preview", p ? "0" : "1"); } catch {}
          return !p;
        });
      } else if (e.code === "KeyW") {
        e.preventDefault();
        setDi((i) => {
          const n = (i + 1) % DEVICES.length;
          try { sessionStorage.setItem("kairos-device", String(n)); } catch {}
          return n;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!preview) return;
    const fit = () => setScale(Math.min(1, (window.innerHeight - 72) / (d.h + BEZEL * 2), (window.innerWidth - 48) / (d.w + BEZEL * 2)));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [preview, d.h, d.w]);

  const ow = d.w + BEZEL * 2, oh = d.h + BEZEL * 2;
  const frameStyle = preview
    ? ({ "--app-h": `${d.h}px`, "--safe-top": `${d.top}px`, "--safe-bottom": `${d.bottom}px`, width: d.w, height: d.h, borderRadius: d.radius - 4 } as React.CSSProperties)
    : undefined;

  const app = (
    <div className="app-frame" style={frameStyle}>
      <div className="app-scroll" id="app-scroll">{children}</div>
      {preview && d.island && <span aria-hidden className="device-island" />}
      {preview && <span aria-hidden className="device-homebar" />}
    </div>
  );

  return (
    <MotionConfig reducedMotion="user">
      {preview ? (
        <div className="preview-on" data-preview>
          {/* layout box at scaled size; device drawn at true size inside and scaled uniformly */}
          <div style={{ width: ow * scale, height: oh * scale }}>
            <div className="device" style={{ width: ow, height: oh, borderRadius: d.radius + BEZEL, transform: `scale(${scale})` }}>
              <span aria-hidden className="device-btn left-[-3px] top-[180px] h-[34px]" />
              <span aria-hidden className="device-btn left-[-3px] top-[240px] h-[64px]" />
              <span aria-hidden className="device-btn left-[-3px] top-[316px] h-[64px]" />
              <span aria-hidden className="device-btn right-[-3px] top-[260px] h-[100px]" />
              {app}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDi((i) => (i + 1) % DEVICES.length)}
            className="mt-4 rounded-full bg-white/70 px-3.5 py-1.5 text-[12px] font-medium text-ink-2 shadow-soft backdrop-blur tnum"
          >
            {d.name} · {d.w}×{d.h}{scale < 1 ? ` · ${Math.round(scale * 100)}%` : ""} · Alt+Shift+W next · Alt+Shift+K desktop
          </button>
        </div>
      ) : (
        app
      )}
      {dev}
    </MotionConfig>
  );
}
