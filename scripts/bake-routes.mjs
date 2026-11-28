// Bakes real driving routes between every demo place into src/lib/routes.json (world coords).
// Run once: node scripts/bake-routes.mjs   (uses the public OSRM demo server, no key)
import { writeFileSync } from "node:fs";

const ORIGIN = { lat: 42.19956, lng: -87.94558 };
const M_PER_UNIT = 9.656, M_LAT = 111320, M_LNG = 111320 * Math.cos((ORIGIN.lat * Math.PI) / 180);
const r1 = (v) => Math.round(v * 10) / 10;
const ll = (lat, lng) => ({ x: r1(500 + ((lng - ORIGIN.lng) * M_LNG) / M_PER_UNIT), y: r1(500 + ((ORIGIN.lat - lat) * M_LAT) / M_PER_UNIT) });

// keep in sync with seed.ts (homes, places, neighborhood anchors) and landing sample.ts
const PLACES = [
  [42.1988, -87.9443], [42.2027, -87.9468], [42.209, -87.921], // school, fieldhouse, arts
  [42.1925, -87.9305], [42.196, -87.925], [42.216, -87.956], [42.188, -87.97], // homes
  [42.177, -87.95], [42.223, -87.945], [42.183, -87.96], [42.2075, -87.927],
  [42.194, -87.928], [42.22, -87.95], [42.185, -87.965], [42.2075, -87.925], // neighborhood anchors (BG anchor == Lindqvist home)
];

const out = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let n = 0;
for (const a of PLACES) for (const b of PLACES) {
  if (a === b) continue;
  const url = `https://router.project-osrm.org/route/v1/driving/${a[1]},${a[0]};${b[1]},${b[0]}?overview=full&geometries=geojson`;
  for (let tries = 0; tries < 4; tries++) {
    try {
      const res = await fetch(url, { headers: { "User-Agent": "kairos-prototype-route-baker" } });
      if (!res.ok) throw new Error(String(res.status));
      const j = await res.json();
      const coords = j.routes[0].geometry.coordinates.map(([lng, lat]) => { const p = ll(lat, lng); return [p.x, p.y]; });
      const pa = ll(...a), pb = ll(...b);
      out[`${pa.x},${pa.y}|${pb.x},${pb.y}`] = coords;
      break;
    } catch (e) { await sleep(1500 * (tries + 1)); if (tries === 3) console.error("failed", a, b, e.message); }
  }
  if (++n % 20 === 0) console.log(n, "routes");
  await sleep(250);
}
writeFileSync(new URL("../src/lib/routes.json", import.meta.url), JSON.stringify(out));
console.log("done", Object.keys(out).length);
