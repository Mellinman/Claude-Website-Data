// UCLA dining menu API for Jared's widget. Reads UCLA's menu pages, keeps only the main meat dishes.
// GET /api/dining           -> every place
// GET /api/dining?hall=deneve
// GET /api/deneve           -> De Neve only (old path)
// The /dining page itself lives in the site repo (Mellinman/Claude-Website-Data).
// These need &key= matching the Worker's KICK_KEY secret (?refresh without it just returns the cached menu):
// ?refresh scrape now, ?debug=<hall> full parse, ?debug=trucks food trucks, ?raw=<hall>&q=<text> HTML around text
const PLACES = {
  deneve:     { name: "De Neve",     url: "https://dining.ucla.edu/de-neve-dining/",
                stations: [["The Front Burner","Front Burner"],["The Kitchen","Kitchen"],["Harvest Kitchen","Chicken/Pork"]],
                watch: [{ label: "Ceviche", find: /ceviche|shrimp/i }] },
  bplate:     { name: "Bruin Plate", url: "https://dining.ucla.edu/bruin-plate/",        stations: null },
  epicuria:   { name: "Epicuria",    url: "https://dining.ucla.edu/epicuria-at-covel/",  stations: null },
  feast:      { name: "Feast",       url: "https://dining.ucla.edu/spice-kitchen/",      stations: null },
  rendezvous: { name: "Rendezvous",  url: "https://dining.ucla.edu/rendezvous/",         stations: null, special: true, match: /special/i },
  bcafe:      { name: "Bruin Café",  url: "https://dining.ucla.edu/bruin-cafe/",         stations: null, special: true, match: /special/i },
};
const SKIP_ITEMS = [/rosemary chicken breast/i, /syrup/i, /salsa/i, /dressing/i, /gravy/i, /sauce$/i, /^salad bar$/i, /bar$/i];
const MEALS = ["breakfast", "brunch", "lunch", "dinner", "extended dinner", "late night"];
const VEG_RE = /(vegetarian|vegan)\.png|title=["'](vegetarian|vegan)["']/i;

function clean(s) {
  return s.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#8217;|&rsquo;/g, "’")
    .replace(/&#8211;|&ndash;/g, "–").replace(/&nbsp;/g, " ").replace(/&#0?39;/g, "'")
    .replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
}

function parseMenu(html) {
  const menu = {};
  const re = /<h([23])[^>]*>([\s\S]*?)<\/h\1>/gi;
  const heads = [];
  let m;
  while ((m = re.exec(html)) !== null) heads.push({ lvl: m[1], text: clean(m[2]), end: re.lastIndex, start: m.index });
  let meal = null, station = null;
  heads.forEach((h, i) => {
    const lower = h.text.toLowerCase();
    if (h.lvl === "2") {
      if (MEALS.includes(lower)) { meal = lower; station = null; menu[meal] ||= {}; }
      else if (/icon legend|location|contact|hours/i.test(h.text)) { meal = station = null; }
      else if (meal) { station = h.text; menu[meal][station] ||= []; }
    } else if (meal && station && h.text) {
      const after = html.slice(h.end, heads[i + 1] ? heads[i + 1].start : h.end + 4000);
      menu[meal][station].push({ name: h.text, veg: VEG_RE.test(after) });
    }
  });
  return menu;
}

function pickMains(place, stations) {
  const list = place.stations || Object.keys(stations).filter(k => !place.match || place.match.test(k)).map(k => [k, k]);
  return list.map(([name, label]) => {
    const key = Object.keys(stations).find(k => k.toLowerCase() === name.toLowerCase());
    const items = (key ? stations[key] : []).filter(i => !SKIP_ITEMS.some(r => r.test(i.name)));
    const pick = items.find(i => !i.veg);
    if (pick) return { station: label, dish: pick.name };
    if ((place.stations || place.match) && items.length) return { station: label, dish: items.slice(0, 2).map(i => i.name).join(" · "), veg: true };
    return { station: label, dish: null };
  }).filter(r => place.stations || r.dish).concat((place.watch || []).map(wch => {
    for (const k of Object.keys(stations)) {
      const hit = stations[k].find(i => wch.find.test(i.name));
      if (hit) return { station: wch.label, dish: hit.name, watch: true };
    }
    return { station: wch.label, dish: "Not today", watch: true, missing: true };
  }));
}

const todayLA = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Los_Angeles" });

async function getHtml(url) {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (ucla-dining worker)" } });
  if (!res.ok) throw new Error(url + " returned " + res.status);
  return res.text();
}

const TRUCKS_URL = "https://dining.ucla.edu/meal-swipe-exchange/";
const MONTHS = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
function dayKey(text) {
  const m = /(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s*(\d{1,2})/i.exec(text || "");
  return m ? m[1].toLowerCase() + " " + (+m[2]) : null;
}
function todayKey() {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: "America/Los_Angeles", month: "numeric", day: "numeric" }).formatToParts(new Date());
  const g = t => +p.find(x => x.type === t).value;
  return MONTHS[g("month") - 1] + " " + g("day");
}
function cells(rowHtml) {
  const out = [], re = /<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi;
  let m;
  while ((m = re.exec(rowHtml)) !== null) out.push(m[1]);
  return out;
}
function truckNames(cellHtml) {
  return cellHtml.split(/<br\s*\/?>|<\/p>|<\/li>|\n|\s\/\s|,\s*(?=[A-Z])/i).map(clean)
    .filter(t => t && !/^closed$/i.test(t) && !/^[-–—]$/.test(t) && !/^tbd$/i.test(t));
}
function parseTrucks(html) {
  const locs = {};
  let slots = null;
  const re = /<h3[^>]*>([\s\S]*?)<\/h3>(?:(?!<h[23])[\s\S])*?<table[^>]*>([\s\S]*?)<\/table>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const loc = clean(m[1]);
    const rows = m[2].split(/<\/tr>/i).map(cells).filter(r => r.length > 1);
    if (!rows.length) continue;
    if (!slots) slots = rows[0].slice(1).map(clean);
    const days = {};
    for (const r of rows.slice(1)) {
      const k = dayKey(clean(r[0]));
      if (k) days[k] = r.slice(1).map(truckNames);
    }
    locs[loc] = days;
  }
  const today = todayKey();
  const lateIdx = slots ? slots.findIndex(s => /9:00\s*p|12:00\s*a|midnight/i.test(s)) : -1;
  const at = {};
  for (const [loc, days] of Object.entries(locs)) {
    const row = days[today] || null;
    at[loc] = { posted: !!row, slots: row ? row.map((names, i) => ({ time: slots[i], trucks: names })) : [], late: row && lateIdx >= 0 ? row[lateIdx] : [] };
  }
  return { date: today, lateTime: lateIdx >= 0 ? slots[lateIdx] : "9:00 p.m. – 12:00 a.m.", locations: at };
}
async function scrapeTrucks() { return parseTrucks(await getHtml(TRUCKS_URL)); }

async function scrapePlace(id) {
  const place = PLACES[id];
  const full = parseMenu(await getHtml(place.url));
  const meals = {};
  for (const meal of MEALS) if (full[meal]) meals[meal] = pickMains(place, full[meal]);
  return { pub: { id, name: place.name, special: !!place.special, meals }, full };
}

async function refreshAll(env) {
  const old = JSON.parse((await env.MENU.get("all")) || "{}");
  const places = {};
  await Promise.all(Object.keys(PLACES).map(async id => {
    try { places[id] = (await scrapePlace(id)).pub; }
    catch (e) { places[id] = (old.places && old.places[id]) || { id, name: PLACES[id].name, meals: {}, error: String(e) }; }
  }));
  let trucks;
  try { trucks = await scrapeTrucks(); } catch (e) { trucks = old.trucks || { error: String(e), locations: {} }; }
  const data = { date: todayLA(), updated: new Date().toISOString(), places, trucks };
  await env.MENU.put("all", JSON.stringify(data));
  return data;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const json = { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300" };
    const authed = env.KICK_KEY && url.searchParams.get("key") === env.KICK_KEY;
    if ((url.searchParams.has("debug") || url.searchParams.has("raw")) && !authed) return new Response("Forbidden", { status: 403 });
    try {
      if (url.searchParams.get("debug") === "trucks") {
        const html = await getHtml(TRUCKS_URL);
        return new Response(JSON.stringify(parseTrucks(html), null, 2), { headers: json });
      }
      const dbg = url.searchParams.get("debug");
      if (dbg && PLACES[dbg]) return new Response(JSON.stringify(await scrapePlace(dbg), null, 2), { headers: json });
      const raw = url.searchParams.get("raw");
      if (raw && PLACES[raw]) {
        const html = await getHtml(PLACES[raw].url);
        const q = url.searchParams.get("q") || "<h3";
        const i = Math.max(0, html.indexOf(q));
        return new Response(html.slice(Math.max(0, i - 500), i + 3000), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
      }
      let body = await env.MENU.get("all");
      let data = body && JSON.parse(body);
      if (!data || data.date !== todayLA() || (authed && url.searchParams.has("refresh"))) data = await refreshAll(env);
      let hall = url.searchParams.get("hall");
      if (url.pathname.startsWith("/api/deneve")) hall = "deneve";
      const out = hall ? { date: data.date, updated: data.updated, ...data.places[hall] } : data;
      return new Response(JSON.stringify(out), { headers: json });
    } catch (e) {
      return new Response(JSON.stringify({ error: String(e) }), { status: 502, headers: json });
    }
  },
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshAll(env));
  },
};
