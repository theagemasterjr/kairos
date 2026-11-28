"use client";
/* Real 3D map of the Stevenson High School area (MapLibre + OpenFreeMap vector tiles, no API key).
   Same props as before: world-unit points (lib/geo) are converted to lat/lng here. */
/* eslint-disable react-hooks/set-state-in-effect, react-hooks/refs -- imperative map lifecycle; the map instance is read during render to project overlay pins */
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import type { Map as MlMap, LngLatBoundsLike, GeoJSONSource } from "maplibre-gl";
import { Box, GraduationCap, House, LocateFixed, Minus, Plus, User } from "lucide-react";
import { ORIGIN, pathLength, toLngLat } from "@/lib/geo";
import type { Point } from "@/lib/types";
import { cx } from "../ui/cx";

/* ───────────────────────── public types ───────────────────────── */
export interface MapRoute { points: Point[]; progress?: number; tone?: "aegean" | "muted" }
export type MarkerKind = "pickup" | "dropoff" | "home" | "activity" | "student";
export interface MapMarker { id: string; point: Point; kind: MarkerKind; label?: string }
export interface MapVehicle { point: Point; heading: number; label?: string }

export interface MockMapProps {
  routes?: MapRoute[];
  markers?: MapMarker[];
  vehicle?: MapVehicle;
  fit?: Point[];
  interactive?: boolean;
  follow?: boolean;
  onMarkerSelect?: (id: string) => void;
  selectedId?: string;
  fitPadding?: number;
  /** px covered by overlays — the camera frames content in the visible gap */
  fitTop?: number;
  fitBottom?: number;
  fitLeft?: number;
  /** camera tilt in degrees (3D). Default 52. */
  pitch?: number;
  className?: string;
  controlsClassName?: string;
  children?: ReactNode;
}

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
const BEARING = -17;

/* ───────────────────────── Kairos palette over the Liberty style ───────────────────────── */
function restyle(map: MlMap) {
  const set = (id: string, prop: string, v: unknown) => { try { map.setPaintProperty(id, prop as never, v as never); } catch {} };
  const hide = (id: string) => { try { map.setLayoutProperty(id, "visibility", "none"); } catch {} };
  for (const l of map.getStyle().layers ?? []) {
    const id = l.id;
    if (l.type === "background") set(id, "background-color", "#f2f2ee");
    else if (id === "natural_earth") hide(id);
    else if (id === "water") set(id, "fill-color", "#a6cbe6");
    else if (id.startsWith("waterway")) set(id, "line-color", "#a6cbe6");
    else if (id === "park" || id === "landcover_grass" || id === "landuse_pitch") { set(id, "fill-color", "#d3e6cc"); set(id, "fill-opacity", 0.9); }
    else if (id === "landcover_wood") { set(id, "fill-color", "#c3dcba"); set(id, "fill-opacity", 0.75); }
    else if (id === "landcover_wetland") set(id, "fill-color", "#cfe3dc");
    else if (id === "landuse_residential") { set(id, "fill-color", "#ecede7"); set(id, "fill-opacity", 0.7); }
    else if (id === "landuse_school") { set(id, "fill-color", "#f5ecd6"); set(id, "fill-opacity", 1); }
    else if (id === "park_outline") set(id, "line-color", "#b9d4b0");
    else if (l.type === "line" && /(motorway|trunk_primary)$/.test(id)) set(id, "line-color", "#fbe5ae");
    else if (l.type === "line" && /(motorway|trunk_primary)_casing$/.test(id)) set(id, "line-color", "#e3c682");
    else if (l.type === "line" && /secondary_tertiary$/.test(id)) set(id, "line-color", "#fff6dc");
    else if (l.type === "line" && /casing$/.test(id)) set(id, "line-color", "#dcdfd7");
    else if (l.type === "line" && /(minor|link|street|service_track)$/.test(id)) set(id, "line-color", "#ffffff");
    else if (id === "building") { set(id, "fill-color", "#e7e9e3"); set(id, "fill-outline-color", "#d8dbd4"); }
    else if (id === "building-3d") {
      set(id, "fill-extrusion-color", ["interpolate", ["linear"], ["coalesce", ["get", "render_height"], 6], 0, "#f1f2ee", 30, "#ffffff"]);
      set(id, "fill-extrusion-opacity", 0.94);
      set(id, "fill-extrusion-height", ["*", ["coalesce", ["get", "render_height"], 7], 1.9]);
      set(id, "fill-extrusion-base", ["*", ["coalesce", ["get", "render_min_height"], 0], 1.9]);
    }
    else if (id.startsWith("poi") || id === "road_one_way_arrow" || id === "road_one_way_arrow_opposite" || id.startsWith("highway-shield") || id === "road_shield_us") hide(id);
    else if (l.type === "symbol") { set(id, "text-color", "#586b7d"); set(id, "text-halo-color", "#ffffff"); set(id, "text-halo-width", 1.6); }
  }
  // show buildings (and their 3D extrusions) from further out so overview maps still read as 3D
  try { map.setLayerZoomRange("building", 13, 24); map.setLayerZoomRange("building-3d", 13, 24); } catch {}
  try {
    map.setSky({ "sky-color": "#cfe5f6", "horizon-color": "#f3f6f8", "fog-color": "#f2f2ee", "sky-horizon-blend": 0.6, "horizon-fog-blend": 0.7, "fog-ground-blend": 0.85 } as never);
    map.setLight({ anchor: "viewport", color: "#ffffff", intensity: 0.32, position: [1.4, 200, 35] });
  } catch {}
}

/* ───────────────────────── route geometry ───────────────────────── */
const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
function splitRoute(p: Point[], t: number): { done: Point[]; rest: Point[] } {
  if (t <= 0 || p.length < 2) return { done: [], rest: p };
  if (t >= 1) return { done: p, rest: [] };
  let target = t * pathLength(p);
  for (let i = 1; i < p.length; i++) {
    const seg = dist(p[i - 1], p[i]);
    if (target <= seg) {
      const f = seg ? target / seg : 0;
      const cut = { x: p[i - 1].x + (p[i].x - p[i - 1].x) * f, y: p[i - 1].y + (p[i].y - p[i - 1].y) * f };
      return { done: [...p.slice(0, i), cut], rest: [cut, ...p.slice(i)] };
    }
    target -= seg;
  }
  return { done: p, rest: [] };
}
const line = (pts: Point[]) => ({ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: pts.map(toLngLat) } });
const fc = (features: ReturnType<typeof line>[]) => ({ type: "FeatureCollection" as const, features });

function routeData(routes: MapRoute[]) {
  const rest: ReturnType<typeof line>[] = [], done: ReturnType<typeof line>[] = [], muted: ReturnType<typeof line>[] = [];
  for (const r of routes) {
    if (r.points.length < 2) continue;
    if (r.tone === "muted") { muted.push(line(r.points)); continue; }
    const s = splitRoute(r.points, r.progress ?? 0);
    if (s.done.length > 1) done.push(line(s.done));
    if (s.rest.length > 1) rest.push(line(s.rest));
  }
  return { rest: fc(rest), done: fc(done), muted: fc(muted) };
}

function addRouteLayers(map: MlMap) {
  const empty = fc([]);
  map.addSource("k-rest", { type: "geojson", data: empty, lineMetrics: true });
  map.addSource("k-done", { type: "geojson", data: empty });
  map.addSource("k-muted", { type: "geojson", data: empty });
  const lay = { "line-cap": "round", "line-join": "round" } as const;
  map.addLayer({ id: "k-muted", type: "line", source: "k-muted", layout: lay, paint: { "line-color": "#0b4f7c", "line-opacity": 0.45, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 2.5, 16, 5], "line-dasharray": [1.2, 1.6] } });
  map.addLayer({ id: "k-done", type: "line", source: "k-done", layout: lay, paint: { "line-color": "#7fb2d6", "line-opacity": 0.85, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 3, 16, 7] } });
  map.addLayer({ id: "k-glow", type: "line", source: "k-rest", layout: lay, paint: { "line-color": "#1f6a9e", "line-opacity": 0.28, "line-blur": 6, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 12, 16, 26] } });
  map.addLayer({ id: "k-casing", type: "line", source: "k-rest", layout: lay, paint: { "line-color": "#ffffff", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 6.5, 16, 13] } });
  map.addLayer({ id: "k-rest", type: "line", source: "k-rest", layout: lay, paint: { "line-color": "#0b4f7c", "line-width": ["interpolate", ["linear"], ["zoom"], 12, 4, 16, 8.5] } });
}

/** moving highlight along the remaining route (line-gradient over line-progress) */
function sweep(t: number) {
  const a = Math.max(0.0001, t - 0.08), b = Math.min(0.9999, t + 0.08);
  return ["interpolate", ["linear"], ["line-progress"], 0, "#0b4f7c", a, "#0b4f7c", t, "#8fd0ff", b, "#0b4f7c", 1, "#0b4f7c"];
}

/* ───────────────────────── markers ───────────────────────── */
function MarkerGlyph({ kind, selected }: { kind: MarkerKind; selected: boolean }) {
  const ring = selected ? "ring-4 ring-aegean/30" : "";
  switch (kind) {
    case "pickup":
      return (
        <span className="relative grid place-items-center">
          <span className="kx-ping absolute size-[24px] rounded-full bg-aegean/30 [animation-duration:2.4s]" />
          <span className={cx("relative grid size-[26px] place-items-center rounded-full border-[3px] border-aegean bg-white shadow-[0_4px_12px_rgb(9_40_62/0.4)]", ring)}><span className="size-2 rounded-full bg-aegean" /></span>
        </span>
      );
    case "dropoff":
      return (
        <span className="relative flex flex-col items-center">
          <span className={cx("grid size-[32px] place-items-center rounded-[10px] bg-[linear-gradient(160deg,#1d6aa3,#09283e)] shadow-[0_8px_16px_-3px_rgb(9_40_62/0.55),inset_0_1px_0_rgb(255_255_255/0.25)] ring-2 ring-white", ring)}>
            <span className="size-2.5 rounded-[3px] bg-gold" />
          </span>
          <span className="mt-[2px] h-3 w-[2px] rounded-full bg-midnight/70" />
          <span className="h-1.5 w-4 rounded-[50%] bg-ink/25 blur-[1px]" />
        </span>
      );
    case "home":
      return <span className={cx("grid size-9 place-items-center rounded-full bg-white text-aegean shadow-[0_4px_12px_rgb(9_40_62/0.3)] ring-1 ring-aegean/10", ring)}><House className="size-4" aria-hidden /></span>;
    case "activity":
      return <span className={cx("grid size-9 place-items-center rounded-full border border-gold/60 bg-gold-100 text-gold-ink shadow-[0_4px_12px_rgb(9_40_62/0.28)]", ring)}><GraduationCap className="size-4" aria-hidden /></span>;
    default:
      return <span className={cx("grid size-7 place-items-center rounded-full bg-aegean text-white shadow-[0_2px_8px_rgb(9_40_62/0.35)] ring-2 ring-white", ring)}><User className="size-3.5" aria-hidden /></span>;
  }
}
const chip = "pointer-events-none absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full glass-strong px-2.5 py-1 text-[12px] font-medium text-ink";

/* ───────────────────────── component ───────────────────────── */
export default function MockMap({
  routes = [], markers = [], vehicle, fit, interactive = false, follow = false, onMarkerSelect, selectedId,
  fitPadding = 56, fitTop = 0, fitBottom = 0, fitLeft = 0, pitch = 52, className, controlsClassName, children,
}: MockMapProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const [ready, setReady] = useState(false);
  const [, setTick] = useState(0);
  const [following, setFollowing] = useState(follow);
  const [is3d, setIs3d] = useState(true);
  useEffect(() => { setFollowing(follow); }, [follow]);

  const fitKey = JSON.stringify(fit ?? null);
  const padding = useMemo(() => ({ top: fitTop + fitPadding, bottom: fitBottom + fitPadding, left: fitLeft + fitPadding, right: fitPadding }), [fitTop, fitBottom, fitLeft, fitPadding]);

  const bounds = (): LngLatBoundsLike | null => {
    const pts: Point[] = JSON.parse(fitKey) ?? [];
    if (!pts.length) return null;
    const ll = pts.map(toLngLat);
    const lng = ll.map((p) => p[0]), lat = ll.map((p) => p[1]);
    return [[Math.min(...lng), Math.min(...lat)], [Math.max(...lng), Math.max(...lat)]];
  };
  const frame = (map: MlMap, instant = false) => {
    const b = bounds();
    const opts = { padding, pitch: is3d ? pitch : 0, bearing: is3d ? BEARING : 0, duration: instant ? 0 : 900, maxZoom: 16.2 };
    try {
      // fit flat, then tilt: fitBounds alone can drop the pitch
      const cam = b ? map.cameraForBounds(b, { padding, bearing: opts.bearing, maxZoom: opts.maxZoom }) : null;
      map.easeTo({ center: cam?.center ?? [ORIGIN.lng, ORIGIN.lat], zoom: Math.max(13.4, (cam?.zoom ?? 13.6) + (is3d ? 0.5 : 0)), pitch: opts.pitch, bearing: opts.bearing, padding, duration: opts.duration });
    } catch {}
  };

  // create the map once
  useEffect(() => {
    let alive = true;
    let map: MlMap | null = null;
    import("maplibre-gl").then((ml) => {
      if (!alive || !holder.current) return;
      // the ESM build loads its worker by URL; it's copied to /public/maplibre by the postinstall script
      if (!ml.getWorkerUrl()) ml.setWorkerUrl(new URL("/maplibre/maplibre-gl-worker.mjs", window.location.href).href);
      const m = new ml.Map({
        container: holder.current, style: STYLE_URL, center: [ORIGIN.lng, ORIGIN.lat], zoom: 13.5,
        pitch, bearing: BEARING, interactive, attributionControl: { compact: true }, maxPitch: 70,
        canvasContextAttributes: { antialias: true },
      } as ConstructorParameters<typeof ml.Map>[0]);
      map = m;
      mapRef.current = m;
      m.on("style.load", () => { restyle(m); addRouteLayers(m); setReady(true); });
      m.on("move", () => setTick((t) => t + 1));
      m.on("dragstart", () => setFollowing(false));
      m.on("wheel", () => setFollowing(false));
      const ro = new ResizeObserver(() => m.resize());
      ro.observe(holder.current);
      m.once("remove", () => ro.disconnect());
    });
    return () => { alive = false; map?.remove(); mapRef.current = null; setReady(false); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- create once; props sync below
  }, []);

  // route data
  const data = useMemo(() => routeData(routes), [routes]);
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map) return;
    (map.getSource("k-rest") as GeoJSONSource | undefined)?.setData(data.rest);
    (map.getSource("k-done") as GeoJSONSource | undefined)?.setData(data.done);
    (map.getSource("k-muted") as GeoJSONSource | undefined)?.setData(data.muted);
  }, [ready, data]);

  // light sweep along the remaining route
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !data.rest.features.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last < 40) return;
      last = now;
      try { map.setPaintProperty("k-rest", "line-gradient", sweep(((now / 2600) % 1)) as never); } catch {}
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [ready, data.rest.features.length]);

  // camera: fit when the framed set / padding changes
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || following) return;
    frame(map, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, fitKey, padding, is3d]);

  // follow the vehicle
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !following || !vehicle) return;
    map.easeTo({ center: toLngLat(vehicle.point), zoom: 15.6, padding, pitch: is3d ? 60 : 0, bearing: is3d ? BEARING : 0, duration: 700 });
  }, [ready, following, vehicle, padding, is3d]);

  const map = mapRef.current;
  const proj = (p: Point) => {
    if (!map || !ready) return null;
    const s = map.project(toLngLat(p));
    return { x: s.x, y: s.y };
  };
  const stop = (e: RPointerEvent) => e.stopPropagation();
  const w = wrap.current?.clientWidth ?? 0, h = wrap.current?.clientHeight ?? 0;
  const vp = vehicle ? proj(vehicle.point) : null;
  const rot = vehicle ? vehicle.heading - (map?.getBearing() ?? 0) : 0;

  return (
    <div
      ref={wrap} role="group" aria-label="Map of the Stevenson High School area"
      className={cx("relative isolate w-full select-none overflow-hidden bg-[#f2f2ee]", !/(^|\s)(@\w+:)?h-/.test(className ?? "") && "h-full", className)}
    >
      {/* inline position: maplibre's own CSS sets .maplibregl-map{position:relative}, which would beat a utility class */}
      <div ref={holder} style={{ position: "absolute", inset: 0 }} />
      {/* loading shimmer until tiles arrive */}
      {!ready && <div aria-hidden className="absolute inset-0 animate-pulse bg-[linear-gradient(120deg,#eef1f3,#f6f7f5,#eef1f3)]" />}
      {/* atmosphere */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(140%_120%_at_50%_40%,transparent_62%,rgb(9_40_62/0.12))]" />

      <div className="pointer-events-none absolute inset-0">
        {markers.map((m) => {
          const s = proj(m.point);
          if (!s || s.x < -80 || s.y < -80 || s.x > w + 80 || s.y > h + 80) return null;
          const sel = m.id === selectedId;
          const inner = (
            <span className="relative grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center">
              <MarkerGlyph kind={m.kind} selected={sel} />
              {m.label && <span className={cx(chip, "top-[calc(50%+18px)]")}>{m.label}</span>}
            </span>
          );
          return (
            <div key={m.id} className="absolute left-0 top-0" style={{ transform: `translate3d(${s.x}px,${s.y}px,0)`, zIndex: sel ? 3 : 1 }}>
              {onMarkerSelect ? (
                <button type="button" aria-label={m.label ?? m.kind} aria-pressed={sel} onPointerDown={stop} onClick={() => onMarkerSelect(m.id)} className="pointer-events-auto block rounded-full">{inner}</button>
              ) : inner}
            </div>
          );
        })}

        {vehicle && vp && (
          <div className="absolute left-0 top-0 z-[4]" style={{ transform: `translate3d(${vp.x}px,${vp.y}px,0)`, transition: "transform 240ms linear" }}>
            <div className="relative -translate-x-1/2 -translate-y-1/2" role="img" aria-label={vehicle.label ?? "Vehicle"}>
              <span aria-hidden className="absolute left-1/2 top-1/2 h-[130px] w-[130px]" style={{ transform: `translate(-50%,-50%) rotate(${rot}deg)` }}>
                <span className="absolute left-1/2 top-1/2 h-[76px] w-[70px] -translate-y-1/2 [clip-path:polygon(0_50%,100%_0,100%_100%)] bg-[radial-gradient(70%_60%_at_0%_50%,rgb(31_106_158/0.45),transparent_75%)]" />
              </span>
              <span className="kx-ping absolute inset-0 rounded-full bg-aegean/35" />
              <span className="relative grid size-12 place-items-center rounded-full bg-white shadow-[0_0_0_4px_rgb(255_255_255/0.6),0_8px_20px_-4px_rgb(11_79_124/0.6),inset_0_-2px_4px_rgb(11_79_124/0.12)]">
                <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden style={{ transform: `rotate(${rot}deg)`, transition: "transform 400ms cubic-bezier(0.16,1,0.3,1)" }}>
                  <rect x="2.5" y="6.5" width="19" height="11" rx="5" fill="var(--color-aegean)" />
                  <rect x="6.5" y="8.8" width="4.8" height="6.4" rx="1.6" fill="#fff" opacity="0.35" />
                  <path d="M13.6 8.6l3.2 1.5v3.8l-3.2 1.5z" fill="#fff" opacity="0.9" />
                  <circle cx="20.6" cy="9" r="0.9" fill="var(--color-gold)" />
                  <circle cx="20.6" cy="15" r="0.9" fill="var(--color-gold)" />
                </svg>
              </span>
              {vehicle.label && <span className={cx(chip, "top-full mt-1")}>{vehicle.label}</span>}
            </div>
          </div>
        )}
      </div>

      {children && (
        <div className="pointer-events-none absolute inset-0 z-[5] [&>*]:pointer-events-auto" onPointerDown={stop}>{children}</div>
      )}

      {interactive && (
        <div onPointerDown={stop} className={cx("glass absolute bottom-3 right-3 z-[6] flex flex-col rounded-full p-0.5", controlsClassName)}>
          {([
            ["Zoom in", <Plus key="p" className="size-5" />, () => map?.zoomIn()],
            ["Zoom out", <Minus key="m" className="size-5" />, () => map?.zoomOut()],
            [is3d ? "Flat view" : "3D view", <Box key="b" className={cx("size-5", is3d && "text-aegean")} />, () => setIs3d((v) => !v)],
            ["Recenter", <LocateFixed key="l" className="size-5" />, () => { setFollowing(follow); if (map && !follow) frame(map); }],
          ] as const).map(([label, icon, fn]) => (
            <button key={label} type="button" aria-label={label} title={label} onClick={fn} className="grid size-11 place-items-center rounded-full text-ink-2 transition-colors hover:bg-ink/[0.06] hover:text-ink active:scale-95">{icon}</button>
          ))}
        </div>
      )}
    </div>
  );
}
