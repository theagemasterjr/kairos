"use client";
/* Real 3D map of the Stevenson High School area (MapLibre + OpenFreeMap vector tiles, no API key).
   Same props as before: world-unit points (lib/geo) are converted to lat/lng here. */
/* eslint-disable react-hooks/set-state-in-effect, react-hooks/refs -- imperative map lifecycle; pins are DOM markers positioned by maplibre */
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Map as MlMap, LngLatBoundsLike, GeoJSONSource, Marker as MlMarker, CustomLayerInterface } from "maplibre-gl";
import { Box, GraduationCap, House, LocateFixed, Minus, Plus, User } from "lucide-react";
import { ORIGIN, pathLength, pointAt, toLngLat } from "@/lib/geo";
import { isDemo } from "@/lib/demo";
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
  /** keep the loaded map alive after unmount and hand it to the next `keep` map (instant reopen) */
  keep?: boolean;
  className?: string;
  controlsClassName?: string;
  children?: ReactNode;
}

const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";
/** demo mode: the car is drawn this far behind the latest ride progress, so it always sits between two known
    positions and moves at an even speed along the route (progress updates arrive every 400 ms). */
const DEMO_DELAY_MS = 480;
/** demo mode: one linear camera move per progress update, a touch longer than the gap between updates. */
const DEMO_CAM_MS = 480;

type DemoTrack = { key: string; pts: Point[]; samples: { t: number; p: number }[] };
/** Route progress to show at time `t`: linear between known samples, so speed is even and stops are exact. */
function progressAt(tr: DemoTrack, t: number) {
  const s = tr.samples;
  if (t <= s[0].t) return s[0].p;
  for (let i = 0; i < s.length - 1; i++) if (t < s[i + 1].t) return s[i].p + ((s[i + 1].p - s[i].p) * (t - s[i].t)) / (s[i + 1].t - s[i].t);
  return s[s.length - 1].p;
}

/** demo mode vehicle mesh: the same car as CAR, shrunk to a small, crisp model (metres), with a soft ground shadow.
    7 floats per vertex: x (right), y (forward), z (up), r, g, b, a. */
function carMesh(): Float32Array {
  const L = 2.3, W = 2.3, H = 0.34; // metres per CAR length/width unit and per CAR height unit
  const v: number[] = [];
  const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255);
  const quad = (a: number[], b: number[], c: number[], d: number[], col: number[], alpha = 1) => { for (const p of [a, b, c, a, c, d]) v.push(...p, ...col, alpha); };
  quad([-4.4 * W, -8.6 * L, 0.3], [4.4 * W, -8.6 * L, 0.3], [4.4 * W, 8.6 * L, 0.3], [-4.4 * W, 8.6 * L, 0.3], hex("#09283e"), 0.2);
  for (const c of CAR) {
    const x0 = c.l * W, x1 = c.r * W, y0 = c.b * L, y1 = c.f * L, z0 = c.base * H, z1 = c.top * H, col = hex(c.color), k = (s: number) => col.map((x) => x * s);
    quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col);
    quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], k(0.84));
    quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], k(0.7));
    quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], k(0.62));
    quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], k(0.78));
  }
  return new Float32Array(v);
}

/** demo mode vehicle: drawn straight into the map's own WebGL frame (custom layer) — it moves in the same frame as the
    camera and buildings, nothing is re-uploaded per frame, and 3D buildings hide it correctly. */
function carLayer(ml: Ml, read: (now: number) => { ll: [number, number]; h: number; moving: boolean } | null): CustomLayerInterface {
  let prog: WebGLProgram | null = null, buf: WebGLBuffer | null = null, uM: WebGLUniformLocation | null = null, aP = 0, aC = 0, count = 0, map: MlMap | null = null;
  return {
    id: "k-car3d", type: "custom", renderingMode: "3d",
    onAdd(m, gl) {
      map = m;
      const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); return s; };
      prog = gl.createProgram()!;
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, "uniform mat4 u_m; attribute vec3 a_p; attribute vec4 a_c; varying vec4 v_c; void main() { gl_Position = u_m * vec4(a_p, 1.0); v_c = a_c; }"));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, "precision mediump float; varying vec4 v_c; void main() { gl_FragColor = vec4(v_c.rgb * v_c.a, v_c.a); }"));
      gl.linkProgram(prog);
      uM = gl.getUniformLocation(prog, "u_m");
      aP = gl.getAttribLocation(prog, "a_p");
      aC = gl.getAttribLocation(prog, "a_c");
      const data = carMesh();
      count = data.length / 7;
      buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    },
    render(gl, opts) {
      const st = read(performance.now());
      if (!st || !prog) return;
      // model → mercator, composed with the map's matrix in double precision (no float jitter at street zoom)
      const mc = ml.MercatorCoordinate.fromLngLat(st.ll, 0), s = mc.meterInMercatorCoordinateUnits();
      const a = (st.h * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a);
      const M = [-n * s, c * s, 0, 0, c * s, n * s, 0, 0, 0, 0, s, 0, mc.x, mc.y, 0, 1];
      // defaultProjectionData.mainMatrix takes mercator 0..1 (modelViewProjectionMatrix is in world-pixel space)
      const P = opts.defaultProjectionData.mainMatrix as unknown as ArrayLike<number>, u = new Float32Array(16);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let x = 0; for (let k = 0; k < 4; k++) x += P[k * 4 + j] * M[i * 4 + k]; u[i * 4 + j] = x; }
      if ("bindVertexArray" in gl) gl.bindVertexArray(null); // don't disturb the map's own vertex arrays
      gl.useProgram(prog);
      gl.uniformMatrix4fv(uM, false, u);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(aP);
      gl.vertexAttribPointer(aP, 3, gl.FLOAT, false, 28, 0);
      gl.enableVertexAttribArray(aC);
      gl.vertexAttribPointer(aC, 4, gl.FLOAT, false, 28, 12);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, count);
      if (st.moving) map?.triggerRepaint();
    },
  };
}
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

/* ───────────────────────── 3D car (fill-extrusion, drawn in world units ≈ 9.66 m) ───────────────────────── */
type Ml = typeof import("maplibre-gl");
type Part = { f: number; b: number; l: number; r: number; base: number; top: number; color: string };
// f/b = front/back along heading, l/r = left/right offsets (world units); base/top in metres. Oversized like a map icon.
const CAR: Part[] = [
  { f: -3.6, b: -5.6, l: -3.25, r: -1.9, base: 0, top: 11, color: "#0c1822" },  // wheels
  { f: -3.6, b: -5.6, l: 1.9, r: 3.25, base: 0, top: 11, color: "#0c1822" },
  { f: 5.6, b: 3.6, l: -3.25, r: -1.9, base: 0, top: 11, color: "#0c1822" },
  { f: 5.6, b: 3.6, l: 1.9, r: 3.25, base: 0, top: 11, color: "#0c1822" },
  { f: 7, b: -7, l: -3, r: 3, base: 4, top: 15, color: "#0b4f7c" },             // chassis
  { f: 7, b: 5.2, l: -2.9, r: 2.9, base: 15, top: 18, color: "#0d5a8c" },       // hood (sits lower than the cabin)
  { f: 5.2, b: -7, l: -3, r: 3, base: 15, top: 22, color: "#0b4f7c" },          // upper body
  { f: 7.4, b: 7, l: -3, r: 3, base: 4, top: 9, color: "#09283e" },            // bumpers
  { f: -7, b: -7.4, l: -3, r: 3, base: 4, top: 9, color: "#09283e" },
  { f: 7.25, b: 6.6, l: -2.6, r: -1.2, base: 11, top: 17, color: "#ffe6a6" },   // headlights
  { f: 7.25, b: 6.6, l: 1.2, r: 2.6, base: 11, top: 17, color: "#ffe6a6" },
  { f: -6.6, b: -7.25, l: -2.6, r: -1.4, base: 12, top: 17, color: "#d2453a" }, // tail lights
  { f: -6.6, b: -7.25, l: 1.4, r: 2.6, base: 12, top: 17, color: "#d2453a" },
  { f: 3.6, b: 2.4, l: -2.5, r: 2.5, base: 22, top: 27, color: "#1d4766" },     // windshield step
  { f: 2.6, b: -4.6, l: -2.55, r: 2.55, base: 22, top: 34, color: "#17374f" },  // glass cabin
  { f: 2.1, b: -4.1, l: -2.2, r: 2.2, base: 34, top: 37, color: "#eef5fb" },    // roof
];
function carData(p: Point, heading: number) {
  const h = (heading * Math.PI) / 180, fx = Math.cos(h), fy = Math.sin(h), rx = -fy, ry = fx;
  const at = (a: number, s: number) => toLngLat({ x: p.x + fx * a + rx * s, y: p.y + fy * a + ry * s });
  return {
    type: "FeatureCollection" as const,
    features: CAR.map((c) => ({
      type: "Feature" as const,
      properties: { base: c.base, top: c.top, color: c.color },
      geometry: { type: "Polygon" as const, coordinates: [[at(c.f, c.l), at(c.f, c.r), at(c.b, c.r), at(c.b, c.l), at(c.f, c.l)]] },
    })),
  };
}
const pointFc = (p: Point) => ({ type: "FeatureCollection" as const, features: [{ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: toLngLat(p) } }] });

function addCarLayers(map: MlMap) {
  map.addSource("k-car", { type: "geojson", data: fc([]) });
  map.addSource("k-car-pt", { type: "geojson", data: fc([]) });
  map.addLayer({ id: "k-car-halo", type: "circle", source: "k-car-pt", paint: { "circle-pitch-alignment": "map", "circle-color": "#1f6a9e", "circle-opacity": 0.16, "circle-blur": 0.5, "circle-radius": ["interpolate", ["exponential", 2], ["zoom"], 12, 6, 16, 70, 18, 280] } });
  map.addLayer({ id: "k-car-shadow", type: "circle", source: "k-car-pt", paint: { "circle-pitch-alignment": "map", "circle-color": "#09283e", "circle-opacity": 0.28, "circle-blur": 0.8, "circle-radius": ["interpolate", ["exponential", 2], ["zoom"], 12, 2.5, 16, 30, 18, 120] } });
  map.addLayer({ id: "k-car", type: "fill-extrusion", source: "k-car", paint: { "fill-extrusion-color": ["get", "color"], "fill-extrusion-base": ["get", "base"], "fill-extrusion-height": ["get", "top"], "fill-extrusion-opacity": 1, "fill-extrusion-vertical-gradient": true } });
}

/** A DOM pin positioned by maplibre itself, so it moves in the same frame as the map (no lag while panning). */
function Pin({ ml, map, at, z, children }: { ml: Ml; map: MlMap; at: [number, number]; z: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement | null>(null);
  if (!box.current) box.current = document.createElement("div");
  const el = box.current;
  const mk = useRef<MlMarker | null>(null);
  useEffect(() => {
    const m = new ml.Marker({ element: el, anchor: "center" }).setLngLat(at).addTo(map);
    mk.current = m;
    return () => { m.remove(); mk.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- position synced below
  }, [ml, map, el]);
  useEffect(() => { mk.current?.setLngLat(at); }, [at]);
  useEffect(() => { el.style.zIndex = String(z); }, [el, z]);
  return createPortal(children, el);
}

type Kept = { ml: Ml; map: MlMap; el: HTMLDivElement; styled: boolean; onReady?: () => void };
let kept: Kept | null = null;
/** the mounted `keep` map currently showing a map, so a newly mounted one can take it over directly */
let holderOf: { release: () => Kept | null } | null = null;

/* ───────────────────────── component ───────────────────────── */
export default function MockMap({
  routes = [], markers = [], vehicle, fit, interactive = false, follow = false, onMarkerSelect, selectedId,
  fitPadding = 56, fitTop = 0, fitBottom = 0, fitLeft = 0, pitch = 52, keep = false, className, controlsClassName, children,
}: MockMapProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const [inst, setInst] = useState<{ ml: Ml; map: MlMap } | null>(null);
  const map = inst?.map ?? null;
  const [ready, setReady] = useState(false);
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
  const frame = (m: MlMap, instant = false) => {
    const b = bounds();
    const opts = { padding, pitch: is3d ? pitch : 0, bearing: is3d ? BEARING : 0, duration: instant ? 0 : 900, maxZoom: 16.2 };
    try {
      // fit flat, then tilt: fitBounds alone can drop the pitch
      const cam = b ? m.cameraForBounds(b, { padding, bearing: opts.bearing, maxZoom: opts.maxZoom }) : null;
      m.easeTo({ center: cam?.center ?? [ORIGIN.lng, ORIGIN.lat], zoom: Math.max(13.4, (cam?.zoom ?? 13.6) + (is3d ? 0.5 : 0)), pitch: opts.pitch, bearing: opts.bearing, padding, duration: opts.duration });
    } catch {}
  };

  // create the map once (or, with `keep`, adopt the one a previous `keep` map left behind)
  useEffect(() => {
    let alive = true;
    let e: Kept | null = null;
    let off = () => {};
    const attach = (en: Kept) => {
      const h = holder.current!;
      e = en;
      h.appendChild(en.el);
      const mm = en.map;
      // resize only to a real size: before layout the holder reads 0×0 and maplibre would reallocate a 400×300
      // canvas (hundreds of ms), only to resize again a frame later
      const fitNow = () => { if (h.clientWidth && h.clientHeight && (mm.getCanvas().clientWidth !== h.clientWidth || mm.getCanvas().clientHeight !== h.clientHeight)) mm.resize(); };
      // and wait for the size to settle: during a page swap the holder can wobble by a scrollbar's width for a
      // frame, and every canvas reallocation is costly (the map is clipped by the wrapper meanwhile)
      let rt = 0;
      const fitCanvas = () => { window.clearTimeout(rt); rt = window.setTimeout(fitNow, 120); };
      if (!en.styled) fitNow(); else fitCanvas();
      setInst({ ml: en.ml, map: mm });
      en.onReady = () => { setReady(true); wrap.current?.setAttribute("data-map-ready", "1"); };
      if (en.styled) en.onReady();
      const idle = () => wrap.current?.setAttribute("data-idle", "1");
      const unfollow = () => setFollowing(false);
      mm.on("idle", idle); mm.on("dragstart", unfollow); mm.on("wheel", unfollow);
      const ro = new ResizeObserver(fitCanvas);
      ro.observe(h);
      off = () => { mm.off("idle", idle); mm.off("dragstart", unfollow); mm.off("wheel", unfollow); ro.disconnect(); window.clearTimeout(rt); en.onReady = undefined; };
      if (keep) holderOf = me;
    };
    // detach the loaded map (style, tiles, GL context) so another `keep` map can take it over
    const release = (): Kept | null => {
      const en = e;
      if (!en) return null;
      off(); off = () => {}; e = null;
      if (holderOf === me) holderOf = null;
      setInst(null); setReady(false); wrap.current?.removeAttribute("data-map-ready");
      if (en.map.getLayer("k-car3d")) en.map.removeLayer("k-car3d");
      for (const id of ["k-rest", "k-done", "k-muted"]) (en.map.getSource(id) as GeoJSONSource | undefined)?.setData(fc([]));
      en.el.remove();
      return en;
    };
    const me = { release };
    // a parked map, or one still held by a `keep` map that hasn't unmounted yet (route changes can mount the new
    // page before the old one cleans up)
    const spare = keep ? (kept ?? holderOf?.release() ?? null) : null;
    if (spare) { if (spare === kept) kept = null; attach(spare); }
    else import("maplibre-gl").then((ml) => {
      if (!alive || !holder.current) return;
      // the ESM build loads its worker by URL; it's copied to /public/maplibre by the postinstall script
      if (!ml.getWorkerUrl()) ml.setWorkerUrl(new URL("/maplibre/maplibre-gl-worker.mjs", window.location.href).href);
      const el = document.createElement("div");
      el.style.cssText = "position:absolute;inset:0";
      holder.current.appendChild(el);
      const mm = new ml.Map({
        container: el, style: STYLE_URL, center: [ORIGIN.lng, ORIGIN.lat], zoom: 13.5,
        pitch, bearing: BEARING, interactive, attributionControl: { compact: true }, maxPitch: 70, trackResize: false, // resized by our own settled observer
        canvasContextAttributes: { antialias: true },
      } as ConstructorParameters<typeof ml.Map>[0]);
      const en: Kept = { ml, map: mm, el, styled: false };
      mm.on("style.load", () => { restyle(mm); addRouteLayers(mm); addCarLayers(mm); en.styled = true; en.onReady?.(); });
      if (isDemo()) {
        // demo mode: if the tile server can't be reached, still draw route, car and pins on plain land
        let styled = false;
        mm.once("style.load", () => { styled = true; });
        const plain = () => { if (styled) return; styled = true; mm.setStyle({ version: 8, sources: {}, layers: [{ id: "land", type: "background", paint: { "background-color": "#f2f2ee" } }] }); };
        const t = setTimeout(plain, 8000);
        mm.on("error", plain);
        mm.once("remove", () => clearTimeout(t));
      }
      attach(en);
    });
    return () => {
      alive = false;
      if (!keep) { off(); setInst(null); setReady(false); e?.map.remove(); return; }
      const en = release();
      if (!en) return;
      kept?.map.remove();
      kept = en;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- create once; props sync below
  }, []);

  // route data
  // demo mode: draw the whole route as one steady line (a done/remaining split that moves 4×/s reads as jitter)
  const routesKey = isDemo() ? JSON.stringify(routes.map((r) => [r.tone, r.points])) : routes;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by routesKey
  const data = useMemo(() => routeData(isDemo() ? routes.map((r) => ({ ...r, progress: 0 })) : routes), [routesKey]);
  useEffect(() => {
    if (!ready || !map) return;
    (map.getSource("k-rest") as GeoJSONSource | undefined)?.setData(data.rest);
    (map.getSource("k-done") as GeoJSONSource | undefined)?.setData(data.done);
    (map.getSource("k-muted") as GeoJSONSource | undefined)?.setData(data.muted);
  }, [ready, map, data]);

  // light sweep along the remaining route
  useEffect(() => {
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
  }, [ready, map, data.rest.features.length]);

  // 3D car: glide from where it is to the new position/heading instead of jumping
  // 3D car: glide from where it is to the new position/heading instead of jumping
  const carAt = useRef<{ p: Point; h: number } | null>(null);
  const labelMk = useRef<MlMarker | null>(null);
  const vx = vehicle?.point.x, vy = vehicle?.point.y, vh = vehicle?.heading;
  useEffect(() => {
    if (!ready || !map || isDemo()) return; // demo mode draws its own car in the map frame (below)
    const car = map.getSource("k-car") as GeoJSONSource | undefined, pt = map.getSource("k-car-pt") as GeoJSONSource | undefined;
    if (vx === undefined || vy === undefined || vh === undefined) { car?.setData(fc([])); pt?.setData(fc([])); carAt.current = null; return; }
    const to = { p: { x: vx, y: vy }, h: vh };
    const from = carAt.current ?? to;
    const dh = ((((to.h - from.h) % 360) + 540) % 360) - 180; // shortest turn
    const far = Math.hypot(to.p.x - from.p.x, to.p.y - from.p.y) > 120; // teleport, don't slide across town
    const dur = far || window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900;
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const k = dur ? Math.min(1, (now - t0) / dur) : 1, e = 1 - Math.pow(1 - k, 3);
      const cur = { p: { x: from.p.x + (to.p.x - from.p.x) * e, y: from.p.y + (to.p.y - from.p.y) * e }, h: from.h + dh * e };
      carAt.current = cur;
      car?.setData(carData(cur.p, cur.h));
      pt?.setData(pointFc(cur.p));
      labelMk.current?.setLngLat(toLngLat(cur.p));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [ready, map, vx, vy, vh]);

  // demo mode: the car rides ON the route line — its position is the route itself at a smoothly interpolated progress —
  // drawn inside the map's frame; the camera follows with the map's own animation, so car, map and pins stay in step
  const lead = routes.find((r) => r.tone !== "muted" && r.points.length > 1);
  const leadKey = lead ? `${lead.points.length}|${lead.points[0].x},${lead.points[0].y}|${lead.points[lead.points.length - 1].x}` : "";
  const leadProgress = lead?.progress ?? 0;
  const noCar = vx === undefined;
  const track = useRef<DemoTrack | null>(null);
  const cam = useRef({ following, padding, is3d, t0: 0 });
  cam.current = { ...cam.current, following, padding, is3d };
  const camTo = (m: MlMap, at: Point, duration: number, linear: boolean) => {
    const c = cam.current;
    m.easeTo({ center: toLngLat(at), zoom: 15.6, padding: c.padding, pitch: c.is3d ? 60 : 0, bearing: c.is3d ? BEARING : 0, duration, ...(linear ? { easing: (x: number) => x } : {}) });
  };
  // record progress samples; while following, one linear camera move per sample onto where the car will be
  useEffect(() => {
    if (!isDemo()) return;
    if (!lead || noCar) { track.current = null; map?.triggerRepaint(); return; }
    const now = performance.now(), tr = track.current, last = tr?.samples[tr.samples.length - 1];
    if (!tr || tr.key !== leadKey || !last || leadProgress < last.p - 1e-4) {
      track.current = { key: leadKey, pts: lead.points, samples: [{ t: now - DEMO_DELAY_MS, p: leadProgress }] }; // new ride / replay: start in place
    } else if (leadProgress !== last.p) {
      if (now - last.t > 650) tr.samples.push({ t: now - 400, p: last.p }); // resuming after a stop: don't creep through the pause
      tr.samples.push({ t: now, p: leadProgress });
      if (tr.samples.length > 12) tr.samples.splice(0, tr.samples.length - 12);
    }
    if (!map || !ready) return;
    map.triggerRepaint();
    const t = track.current!;
    if (cam.current.following && now - cam.current.t0 >= 900) camTo(map, pointAt(t.pts, progressAt(t, now + DEMO_CAM_MS - DEMO_DELAY_MS)).point, DEMO_CAM_MS, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed by the route identity and its progress
  }, [leadKey, leadProgress, noCar, map, ready]);
  // start following: one eased move onto the car, then the per-sample linear moves above take over
  useEffect(() => {
    if (!ready || !map || !following || !isDemo() || !track.current) return;
    const now = performance.now();
    cam.current.t0 = now;
    camTo(map, pointAt(track.current.pts, progressAt(track.current, now + 900 - DEMO_DELAY_MS)).point, 900, false);
  }, [ready, map, following, leadKey]);
  // the car itself, rendered by the map each frame
  useEffect(() => {
    if (!ready || !map || !inst || !isDemo() || map.getLayer("k-car3d")) return;
    let h: number | null = null, prev = 0;
    map.addLayer(carLayer(inst.ml, (now) => {
      const tr = track.current;
      if (!tr?.samples.length) { h = null; return null; }
      const t = now - DEMO_DELAY_MS, at = pointAt(tr.pts, progressAt(tr, t));
      const dt = prev ? Math.min(100, now - prev) : 16;
      prev = now;
      const turn = h === null ? 0 : ((((at.heading - h) % 360) + 540) % 360) - 180;
      h = h === null ? at.heading : h + turn * Math.min(1, dt / 110); // ease through corners
      carAt.current = { p: at.point, h };
      const ll = toLngLat(at.point);
      labelMk.current?.setLngLat(ll);
      return { ll, h, moving: t < tr.samples[tr.samples.length - 1].t + 50 || Math.abs(turn) > 0.05 };
    }));
  }, [ready, map, inst]);

  // camera: fit when the framed set / padding changes
  useEffect(() => {
    if (!ready || !map || following) return;
    frame(map, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, map, fitKey, padding, is3d]);

  // follow the vehicle
  useEffect(() => {
    if (!ready || !map || !following || vx === undefined || vy === undefined) return;
    if (isDemo()) return; // demo mode: the per-sample camera moves above
    map.easeTo({ center: toLngLat({ x: vx, y: vy }), zoom: 15.6, padding, pitch: is3d ? 60 : 0, bearing: is3d ? BEARING : 0, duration: 900 });
  }, [ready, map, following, vx, vy, padding, is3d]);

  const stop = (e: RPointerEvent) => e.stopPropagation();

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
      <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(140%_120%_at_50%_40%,transparent_62%,rgb(9_40_62/0.12))]" />

      {ready && inst && markers.map((m) => {
        const sel = m.id === selectedId;
        const inner = (
          <span className="relative grid size-11 place-items-center">
            <MarkerGlyph kind={m.kind} selected={sel} />
            {m.label && <span className={cx(chip, "top-[calc(50%+18px)]")}>{m.label}</span>}
          </span>
        );
        return (
          <Pin key={m.id} ml={inst.ml} map={inst.map} at={toLngLat(m.point)} z={sel ? 3 : 1}>
            {onMarkerSelect ? (
              <button type="button" aria-label={m.label ?? m.kind} aria-pressed={sel} onClick={() => onMarkerSelect(m.id)} className="block cursor-pointer rounded-full">{inner}</button>
            ) : <span className="pointer-events-none block">{inner}</span>}
          </Pin>
        );
      })}
      {ready && inst && vehicle?.label && (
        <VehicleLabel ml={inst.ml} map={inst.map} at={toLngLat(carAt.current?.p ?? vehicle.point)} onMarker={(m) => { labelMk.current = m; }} label={vehicle.label} />
      )}
      {vehicle && <span className="sr-only" role="img" aria-label={vehicle.label ?? "Vehicle on the map"} />}

      {children && (
        <div className="pointer-events-none absolute inset-0 z-[5] [&>*]:pointer-events-auto" onPointerDown={stop}>{children}</div>
      )}

      {interactive && (
        <div onPointerDown={stop} className={cx("liquid absolute bottom-3 right-3 z-[6] flex flex-col rounded-full p-0.5", controlsClassName)}>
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

function VehicleLabel({ ml, map, at, onMarker, label }: { ml: Ml; map: MlMap; at: [number, number]; onMarker: (m: MlMarker | null) => void; label: string }) {
  const [el] = useState(() => document.createElement("div"));
  useEffect(() => {
    const m = new ml.Marker({ element: el, anchor: "top", offset: [0, 26] }).setLngLat(at).addTo(map);
    onMarker(m);
    return () => { m.remove(); onMarker(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the car animation moves it
  }, [ml, map, el]);
  return createPortal(<span className="pointer-events-none block whitespace-nowrap rounded-full glass-strong px-2.5 py-1 text-[12px] font-medium text-ink">{label}</span>, el);
}
