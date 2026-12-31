// ucla-crowds: logs how full UCLA's dining halls are, for /crowds on jaredmellinger.com.
//
// Every 5 minutes (cron "*/5 * * * *") it reads Waitz's public live feed for UCLA
// (https://waitz.io/live/ucla: people, capacity, isOpen per location, from Occuspace's
// Wi-Fi/Bluetooth sensors) and writes to the D1 database "ucla-crowds" (binding DB):
//   samples  one row per open location per poll (raw, kept forever)
//   slots    15-minute buckets per day and location (sum of people, sample count, peak)
//   days     one row per day and location (person-minutes, samples, peak and when)
//   locs     location names and capacities
//   meta     the latest poll (k='last') as JSON
// Days and slots use UCLA time (America/Los_Angeles). Closed locations are not recorded.
//
// GET /api/crowds                 latest poll + last 60 days of `days` (?days=N, max 400)
// GET /api/crowds?day=YYYY-MM-DD  that day's 15-minute slots for every location
// GET /api/crowds?pattern=1       average people by weekday and slot (?weeks=N, default 8, max 26)
// GET /api/crowds?csv=days        the whole days table as CSV
// GET /api/crowds?csv=raw&day=YYYY-MM-DD   that day's raw samples as CSV
// GET /api/crowds?status=1&key=   last poll, row counts (counts every sample, so it needs the KICK_KEY secret)
// GET /api/crowds?init=1&key=     create the tables (same key)
//
// Gyms: the same cron also reads UCLA Recreation's counts (Connect2 "GoBoard", the feed behind the
// Live Counts widget on recreation.ucla.edu). Staff enter those by hand, so a count can be hours or
// weeks old and the feed still says "open". A reading is saved only when its own timestamp changes:
//   gym_samples  one row per zone per staff count; `at` is UCLA wall-clock time
// The latest feed is in meta (k='gyms'). Needs the GYM_KEY secret (the widget's key).
// GET /api/crowds?gyms=live             latest count for every zone
// GET /api/crowds?gyms=pattern&weeks=N  average people by zone, weekday and hour (default 8, max 26)
// GET /api/crowds?csv=gyms              every gym reading as CSV
// Source copy lives in the site repo at workers/ucla-crowds/worker.js (see CLAUDE.md).

const FEED = "https://waitz.io/live/ucla";
const GYM_FEED = "https://goboardapi.azurewebsites.net/api/FacilityCount/GetCountsByAccount?AccountAPIKey=";
const INTERVAL = 5; // minutes between polls; must match the cron
const TZ = "America/Los_Angeles";

const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS locs(id INTEGER PRIMARY KEY, name TEXT, cap INTEGER, updated INTEGER)",
  "CREATE TABLE IF NOT EXISTS samples(loc INTEGER, ts INTEGER, people INTEGER, cap INTEGER, PRIMARY KEY(loc, ts)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS slots(day TEXT, loc INTEGER, slot INTEGER, dow INTEGER, sum INTEGER, n INTEGER, peak INTEGER, PRIMARY KEY(day, loc, slot)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS days(day TEXT, loc INTEGER, dow INTEGER, pm INTEGER, n INTEGER, peak INTEGER, peak_min INTEGER, PRIMARY KEY(day, loc)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS gym_samples(at TEXT, loc INTEGER, gym INTEGER, people INTEGER, cap INTEGER, PRIMARY KEY(at, loc)) WITHOUT ROWID",
  "CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY, v TEXT)",
];

const fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", weekday: "short", hourCycle: "h23",
});
const DOW = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function laParts(ms) {
  const p = {};
  for (const x of fmt.formatToParts(new Date(ms))) p[x.type] = x.value;
  const min = (+p.hour) * 60 + (+p.minute);
  return { day: `${p.year}-${p.month}-${p.day}`, dow: DOW[p.weekday], min, slot: Math.floor(min / 15) };
}

async function poll(env) {
  const res = await fetch(FEED, { headers: { "User-Agent": "jaredmellinger.com crowd log (5 min)", Accept: "application/json" } });
  if (!res.ok) throw new Error("waitz " + res.status);
  const data = (await res.json()).data || [];
  const now = Date.now();
  const ts = Math.floor(now / 1000);
  const t = laParts(now);
  const stmts = [];
  const last = [];
  for (const l of data) {
    const people = Math.max(0, Math.round(+l.people || 0));
    const cap = Math.round(+l.capacity || 0);
    const open = !!l.isOpen && l.isAvailable !== false;
    last.push({ id: l.id, name: l.name, cap, people, open, pct: cap ? Math.round(people / cap * 1000) / 10 : null });
    stmts.push(env.DB.prepare("INSERT INTO locs(id,name,cap,updated) VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, cap=excluded.cap, updated=excluded.updated").bind(l.id, l.name, cap, ts));
    if (!open) continue;
    stmts.push(env.DB.prepare("INSERT OR IGNORE INTO samples(loc,ts,people,cap) VALUES(?,?,?,?)").bind(l.id, ts, people, cap));
    stmts.push(env.DB.prepare("INSERT INTO slots(day,loc,slot,dow,sum,n,peak) VALUES(?,?,?,?,?,1,?) ON CONFLICT(day,loc,slot) DO UPDATE SET sum=sum+excluded.sum, n=n+1, peak=max(peak,excluded.peak)").bind(t.day, l.id, t.slot, t.dow, people, people));
    stmts.push(env.DB.prepare("INSERT INTO days(day,loc,dow,pm,n,peak,peak_min) VALUES(?,?,?,?,1,?,?) ON CONFLICT(day,loc) DO UPDATE SET pm=pm+excluded.pm, n=n+1, peak_min=CASE WHEN excluded.peak>peak THEN excluded.peak_min ELSE peak_min END, peak=max(peak,excluded.peak)").bind(t.day, l.id, t.dow, people * INTERVAL, people, t.min));
  }
  stmts.push(env.DB.prepare("INSERT INTO meta(k,v) VALUES('last',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(JSON.stringify({ ts, day: t.day, min: t.min, interval: INTERVAL, locs: last })));
  await env.DB.batch(stmts);
  return { ts, n: last.length };
}

async function pollGyms(env) {
  const res = await fetch(GYM_FEED + encodeURIComponent(env.GYM_KEY || ""), { headers: { "User-Agent": "ucla-crowd-log/1.0", Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error("goboard " + res.status);
  const data = await res.json();
  if (!Array.isArray(data) || !data.length) throw new Error("goboard: no locations");
  const locs = data.map(g => ({
    id: g.LocationId, gym: g.FacilityId, gymName: String(g.FacilityName || "").replace(/ - FITWELL$/, ""), name: g.LocationName,
    cap: Math.round(+g.TotalCapacity || 0), people: Math.max(0, Math.round(+g.LastCount || 0)), closed: !!g.IsClosed,
    at: /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d/.test(g.LastUpdatedDateAndTime || "") ? g.LastUpdatedDateAndTime.slice(0, 19) : null,
  }));
  const stmts = locs.filter(l => l.at && !l.closed).map(l =>
    env.DB.prepare("INSERT OR IGNORE INTO gym_samples(at,loc,gym,people,cap) VALUES(?,?,?,?,?)").bind(l.at, l.id, l.gym, l.people, l.cap));
  stmts.push(env.DB.prepare("INSERT INTO meta(k,v) VALUES('gyms',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(JSON.stringify({ ts: Math.floor(Date.now() / 1000), locs })));
  await env.DB.batch(stmts);
}

async function handleGyms(q, env) {
  const row = await env.DB.prepare("SELECT v FROM meta WHERE k='gyms'").first();
  const last = row ? JSON.parse(row.v) : null;
  if (q.get("csv") === "gyms") {
    const by = Object.fromEntries((last?.locs || []).map(l => [l.id, l]));
    const r = await env.DB.prepare("SELECT at, gym, loc, people, cap FROM gym_samples ORDER BY at, loc").all();
    return csv(r.results.map(x => ({ counted_at_la: x.at, gym: by[x.loc]?.gymName ?? x.gym, zone: by[x.loc]?.name ?? x.loc, people: x.people, cap: x.cap })), "ucla-gyms.csv");
  }
  if (q.get("gyms") === "pattern") {
    const weeks = Math.min(26, Math.max(1, +q.get("weeks") || 8));
    const from = laParts(Date.now() - weeks * 7 * 86400000).day;
    // Average within each day's hour first, so an hour counted twice doesn't weigh double.
    const r = await env.DB.prepare("SELECT loc, dow, hour, avg(p) p, count(*) d FROM (SELECT loc, CAST(strftime('%w',at) AS INTEGER) dow, CAST(substr(at,12,2) AS INTEGER) hour, substr(at,1,10) day, avg(people) p FROM gym_samples WHERE at>=? GROUP BY loc, day, hour) GROUP BY loc, dow, hour").bind(from).all();
    return json({ from, weeks, pattern: r.results.map(x => [x.loc, x.dow, x.hour, Math.round(x.p * 10) / 10, x.d]) }, 3600);
  }
  return json({ last }, 120);
}

function json(obj, maxAge) {
  return new Response(JSON.stringify(obj), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": `public, max-age=${maxAge}`, "Access-Control-Allow-Origin": "*" },
  });
}
function csv(rows, name) {
  const esc = v => (v == null ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  const head = rows.length ? Object.keys(rows[0]) : [];
  const body = [head.join(","), ...rows.map(r => head.map(k => esc(r[k])).join(","))].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "public, max-age=300" } });
}
const okDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s || "");

async function handle(url, env) {
  const q = url.searchParams;
  if (q.get("init") === "1") { await env.DB.batch(SCHEMA.map(s => env.DB.prepare(s))); return json({ ok: true }, 0); }
  if (q.has("gyms") || q.get("csv") === "gyms") return handleGyms(q, env);
  const lastRow = await env.DB.prepare("SELECT v FROM meta WHERE k='last'").first();
  const last = lastRow ? JSON.parse(lastRow.v) : null;

  if (q.get("status")) {
    const c = await env.DB.batch([
      env.DB.prepare("SELECT count(*) n FROM samples"),
      env.DB.prepare("SELECT count(*) n, min(day) first, max(day) lastDay FROM days"),
    ]);
    return json({ last, samples: c[0].results[0].n, days: c[1].results[0] }, 30);
  }
  if (q.get("csv") === "days") {
    const r = await env.DB.prepare("SELECT d.day, d.dow, d.loc, l.name, l.cap, d.n samples, d.pm person_minutes, round(1.0*d.pm/(d.n*" + INTERVAL + "),1) avg_people, d.peak, d.peak_min FROM days d LEFT JOIN locs l ON l.id=d.loc ORDER BY d.day, d.loc").all();
    return csv(r.results, "ucla-dining-days.csv");
  }
  if (q.get("csv") === "raw") {
    const day = q.get("day");
    if (!okDay(day)) return json({ error: "day=YYYY-MM-DD needed" }, 0);
    const start = Date.parse(day + "T00:00:00Z") / 1000 - 86400, end = start + 3 * 86400; // wide window, filter by LA day
    const r = await env.DB.prepare("SELECT s.ts, s.loc, l.name, s.people, s.cap FROM samples s LEFT JOIN locs l ON l.id=s.loc WHERE s.ts BETWEEN ? AND ? ORDER BY s.ts, s.loc").bind(start, end).all();
    const rows = r.results.filter(x => laParts(x.ts * 1000).day === day).map(x => ({ time_utc: new Date(x.ts * 1000).toISOString(), ...x }));
    return csv(rows, `ucla-dining-${day}.csv`);
  }
  const locs = (await env.DB.prepare("SELECT id, name, cap FROM locs ORDER BY id").all()).results;
  if (q.get("day")) {
    const day = q.get("day");
    if (!okDay(day)) return json({ error: "day=YYYY-MM-DD needed" }, 0);
    const r = await env.DB.prepare("SELECT loc, slot, sum, n, peak FROM slots WHERE day=? ORDER BY loc, slot").bind(day).all();
    return json({ day, interval: INTERVAL, locs, slots: r.results.map(x => [x.loc, x.slot, Math.round(x.sum / x.n * 10) / 10, x.peak, x.n]) }, day === last?.day ? 120 : 3600);
  }
  if (q.get("pattern")) {
    const weeks = Math.min(26, Math.max(1, +q.get("weeks") || 8));
    const from = laParts(Date.now() - weeks * 7 * 86400000).day;
    const r = await env.DB.prepare("SELECT loc, dow, slot, sum(sum) s, sum(n) n, count(*) d FROM slots WHERE day>=? GROUP BY loc, dow, slot").bind(from).all();
    return json({ from, weeks, interval: INTERVAL, locs, pattern: r.results.map(x => [x.loc, x.dow, x.slot, Math.round(x.s / x.n * 10) / 10, x.d]) }, 1800);
  }
  const ndays = Math.min(400, Math.max(1, +q.get("days") || 60));
  const from = laParts(Date.now() - ndays * 86400000).day;
  const r = await env.DB.prepare("SELECT day, dow, loc, pm, n, peak, peak_min FROM days WHERE day>=? ORDER BY day, loc").bind(from).all();
  return json({ last, interval: INTERVAL, locs, days: r.results.map(x => [x.day, x.dow, x.loc, x.pm, x.n, x.peak, x.peak_min]) }, 120);
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const noCache = url.searchParams.has("init") || url.searchParams.has("status");
    if (noCache && !(env.KICK_KEY && url.searchParams.get("key") === env.KICK_KEY)) return new Response("Forbidden", { status: 403 });
    // Cache on the known parameters only, so made-up ones can't skip the cache.
    const keyUrl = new URL("/api/crowds", url.origin);
    for (const k of ["csv", "day", "pattern", "weeks", "days", "gyms"]) if (url.searchParams.has(k)) keyUrl.searchParams.set(k, url.searchParams.get(k));
    const cacheKey = new Request(keyUrl.toString());
    const cache = caches.default;
    if (!noCache) { const hit = await cache.match(cacheKey); if (hit) return hit; }
    let res;
    try { res = await handle(url, env); }
    catch (e) { return json({ error: String(e && e.message || e) }, 0); }
    if (!noCache && res.status === 200) ctx.waitUntil(cache.put(cacheKey, res.clone()));
    return res;
  },
  async scheduled(event, env, ctx) {
    // Separate, so one feed failing doesn't stop the other.
    const log = k => e => env.DB.prepare("INSERT INTO meta(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(k, JSON.stringify({ ts: Math.floor(Date.now() / 1000), error: String(e && e.message || e) })).run();
    ctx.waitUntil(poll(env).catch(log("error")));
    ctx.waitUntil(pollGyms(env).catch(log("gyms_error")));
  },
};
