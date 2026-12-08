// Load test: N players (default 60) walk the main game flow at the same time against a LOCAL
// production build. No dependencies (Node 18+ fetch).
//
//   npm run build && npm start            (serves http://localhost:3000)
//   node scripts/load-test.mjs            (60 players, case 1)
//   node scripts/load-test.mjs --players=60 --case=1 --base=http://localhost:3000 --json=out.json
//
// Only localhost / 127.0.0.1 / [::1] targets are accepted: never point this at Vercel or production.
//
// What it covers: the Next.js server — every page of the flow (login → home → stages → loader →
// clinical → x-ray → microscope → diagnosis), each page's JS/CSS chunks (once per player, like a
// browser cache), the home background and the room backgrounds through the image optimizer.
// What it does NOT cover: the browser's own calls to Supabase (auth, case rows, saves). Those go
// straight from each phone to Supabase; they are counted per player in the report instead of
// being fired at the production database.

const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, "").split("=");
  return [k, v ?? "1"];
}));
const BASE = (args.base || "http://localhost:3000").replace(/\/$/, "");
const PLAYERS = Number(args.players || 60);
const CASE = Number(args.case || 1);
const RAMP_MS = Number(args.ramp || 10000);         // all players start within this window
const THINK = [Number(args.thinkMin || 500), Number(args.thinkMax || 1500)]; // pause between pages
const TIMEOUT_MS = Number(args.timeout || 30000);

const host = new URL(BASE).hostname;
if (!["localhost", "127.0.0.1", "::1", "[::1]"].includes(host)) {
  console.error(`Refusing to run against ${BASE}: only localhost targets are allowed.`);
  process.exit(2);
}

// the background images the rooms request (same URLs the pages build in lib/img.js)
const SB = (args.supabase || "").replace(/\/$/, ""); // e.g. https://xxxx.supabase.co (optional)
const opt = (u, w = 1920) => `/_next/image?url=${encodeURIComponent(u)}&w=${w}&q=75`;
const roomImages = SB
  ? ["clinic", "xray", "histo"].map((r) => opt(`${SB}/storage/v1/object/public/image/background/${CASE}_${r}_room.png`))
  : [];

const FLOW = [
  { page: "/login" },
  { page: "/", assets: ["/bg/main.webp"] },
  { page: "/stages" },
  { page: `/play/${CASE}` },
  { page: `/play/${CASE}/room/clinical`, assets: roomImages.slice(0, 1) },
  { page: `/play/${CASE}/room/xray`, assets: roomImages.slice(1, 2) },
  { page: `/play/${CASE}/room/histo`, assets: roomImages.slice(2, 3) },
  { page: `/play/${CASE}/diagnosis` },
];

const samples = []; // { route, ms, ok, status }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);

async function hit(path, route) {
  const t0 = performance.now();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(BASE + path, { signal: ctrl.signal, redirect: "manual" });
    const body = await res.text();
    const ms = performance.now() - t0;
    const ok = res.status < 400;
    samples.push({ route, ms, ok, status: res.status });
    return { ok, body };
  } catch (e) {
    samples.push({ route, ms: performance.now() - t0, ok: false, status: e.name === "AbortError" ? "timeout" : "neterr" });
    return { ok: false, body: "" };
  } finally {
    clearTimeout(timer);
  }
}

// static chunks referenced by a page's HTML (scripts + styles)
const chunksOf = (html) => [...new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((m) => m[1]))];

async function player(n) {
  await sleep((n / PLAYERS) * RAMP_MS);
  const cached = new Set(); // per-player browser cache
  for (const step of FLOW) {
    const { body } = await hit(step.page, `page ${step.page.replace(/\/play\/\d+/, "/play/:id")}`);
    const assets = [...chunksOf(body), ...(step.assets || [])].filter((a) => !cached.has(a));
    // browsers fetch a page's assets in parallel (≈6 per host)
    for (let i = 0; i < assets.length; i += 6) {
      await Promise.all(assets.slice(i, i + 6).map((a) => {
        cached.add(a);
        const route = a.startsWith("/_next/image") ? "image optimizer" : a.startsWith("/_next/static") ? "static chunk" : `asset ${a}`;
        return hit(a, route);
      }));
    }
    await sleep(rand(THINK[0], THINK[1]));
  }
}

const pct = (arr, p) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.ceil((p / 100) * s.length) - 1)];
};

const t0 = Date.now();
console.log(`Load test: ${PLAYERS} players, case ${CASE}, ${BASE}${SB ? " (+ room images via optimizer)" : ""}`);
await Promise.all(Array.from({ length: PLAYERS }, (_, i) => player(i)));
const secs = (Date.now() - t0) / 1000;

const groups = {};
for (const s of samples) (groups[s.route] ||= []).push(s);
const rows = Object.entries(groups).map(([route, ss]) => {
  const ms = ss.map((s) => s.ms);
  const errs = ss.filter((s) => !s.ok);
  return {
    route, requests: ss.length,
    errors: errs.length,
    errorKinds: [...new Set(errs.map((e) => e.status))].join(","),
    p50: Math.round(pct(ms, 50)), p95: Math.round(pct(ms, 95)), max: Math.round(Math.max(...ms)),
  };
}).sort((a, b) => b.p95 - a.p95);

const all = samples.map((s) => s.ms);
const errors = samples.filter((s) => !s.ok).length;
const summary = {
  base: BASE, players: PLAYERS, case: CASE, seconds: Math.round(secs),
  requests: samples.length, errors, errorRate: +(errors / samples.length * 100).toFixed(2),
  p50: Math.round(pct(all, 50)), p95: Math.round(pct(all, 95)), p99: Math.round(pct(all, 99)),
  rps: +(samples.length / secs).toFixed(1),
};
console.table(rows);
console.log(summary);
if (args.json) {
  const fs = await import("node:fs");
  fs.writeFileSync(args.json, JSON.stringify({ summary, rows }, null, 2));
  console.log(`saved ${args.json}`);
}
