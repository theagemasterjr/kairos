import type { Point } from "./types";
import ROUTES from "./routes.json" with { type: "json" };

/* Mock-map world: 1000×1000 units. Street grid every 100 units (x,y = 100…900);
   every 200 is an avenue (wider). Places should sit ON a vertical street (x multiple of 100)
   so routes run along roads. Water (the "Aegean" bay) fills the south-east corner. */
export const WORLD = {
  size: 1000,
  step: 100,
  avenueEvery: 200,
  /** bay polygon — keep places out of it */
  water: [
    { x: 1000, y: 640 }, { x: 930, y: 660 }, { x: 860, y: 720 }, { x: 820, y: 800 },
    { x: 760, y: 860 }, { x: 700, y: 930 }, { x: 680, y: 1000 }, { x: 1000, y: 1000 },
  ] as Point[],
  parks: [
    { x: 210, y: 210, w: 180, h: 80, name: "Linden Park" },
    { x: 610, y: 410, w: 80, h: 180, name: "Mill Green" },
    { x: 110, y: 710, w: 180, h: 80, name: "Cypress Commons" },
  ],
} as const;

/* ───── Real geography: the world is a ~9.7 km square centred on Stevenson High School, Lincolnshire IL.
   World units stay the app's currency (1 unit ≈ 9.656 m, 1000 units = 6 mi); these convert to lat/lng. */
export const ORIGIN = { lat: 42.19956, lng: -87.94558 }; // Stevenson High School
const M_PER_UNIT = 9.656;
const M_PER_DEG_LAT = 111320;
const M_PER_DEG_LNG = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);
const r1 = (v: number) => Math.round(v * 10) / 10;

/** lat/lng → world point (y grows southward). */
export const ll = (lat: number, lng: number): Point => ({
  x: r1(500 + ((lng - ORIGIN.lng) * M_PER_DEG_LNG) / M_PER_UNIT),
  y: r1(500 + ((ORIGIN.lat - lat) * M_PER_DEG_LAT) / M_PER_UNIT),
});
/** world point → [lng, lat] (MapLibre order). */
export const toLngLat = (p: Point): [number, number] => [
  ORIGIN.lng + ((p.x - 500) * M_PER_UNIT) / M_PER_DEG_LNG,
  ORIGIN.lat - ((p.y - 500) * M_PER_UNIT) / M_PER_DEG_LAT,
];

/** Real road routes between demo places, baked once from OSRM (scripts/bake-routes.mjs) into world coords. */
const BAKED = ROUTES as unknown as Record<string, [number, number][]>;
export const routeKey = (a: Point, b: Point) => `${r1(a.x)},${r1(a.y)}|${r1(b.x)},${r1(b.y)}`;

/** Road-following path a → b. Baked real roads when known, else a straight line. */
export function routeBetween(a: Point, b: Point): Point[] {
  const baked = BAKED[routeKey(a, b)];
  if (baked) return [a, ...baked.map(([x, y]) => ({ x, y })), b];
  return [a, b]; // ponytail: unknown pair (e.g. a brand-new onboarding family) draws straight; bake more pairs if needed
}

/** Chain several stops into one route. */
export function routeThrough(stops: Point[]): Point[] {
  const out: Point[] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const leg = routeBetween(stops[i], stops[i + 1]);
    out.push(...(i === 0 ? leg : leg.slice(1)));
  }
  return out;
}

const dist = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);

export function pathLength(route: Point[]): number {
  let d = 0;
  for (let i = 1; i < route.length; i++) d += dist(route[i - 1], route[i]);
  return d;
}

/** Position + heading (deg, 0 = east) at fraction t∈[0,1] along route. */
export function pointAt(route: Point[], t: number): { point: Point; heading: number } {
  if (route.length < 2) return { point: route[0] ?? { x: 500, y: 500 }, heading: 0 };
  let target = Math.min(1, Math.max(0, t)) * pathLength(route);
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i], seg = dist(a, b);
    if (target <= seg || i === route.length - 1) {
      const f = seg ? Math.min(1, target / seg) : 0;
      return {
        point: { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f },
        heading: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
      };
    }
    target -= seg;
  }
  return { point: route[route.length - 1], heading: 0 };
}

/** Fraction of the route at which it first passes `p` (for stop positions). */
export function fractionAt(route: Point[], p: Point): number {
  const total = pathLength(route) || 1;
  let d = 0;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    if (dist(a, p) + dist(p, b) - dist(a, b) < 0.5) return (d + dist(a, p)) / total;
    d += dist(a, b);
  }
  return 1;
}

/** Mock driving: 1 map unit ≈ 10 m; city speed ≈ 30 km/h → 50 units/min. */
export const UNITS_PER_MIN = 50;
export const minutesFor = (units: number) => Math.max(1, Math.round(units / UNITS_PER_MIN));
/** Mock miles for discovery (1000 units ≈ 6 mi). */
export const milesBetween = (a: Point, b: Point) => Math.round((dist(a, b) / 1000) * 6 * 10) / 10;
