// ucla-rooms: which UCLA classrooms are free right now.
// Serves jaredmellinger.com/api/rooms*. Not deployed by the site's push-to-main build:
// this file is a copy of the separate Cloudflare Worker "ucla-rooms" (see CLAUDE.md, "UCLA open rooms").
//
// How it works
//   A crawl walks the public Schedule of Classes (sa.ucla.edu/ro/Public/SOC) for the current term:
//   every subject area -> every course page -> every course's section list (GetCourseSummary),
//   and every lecture's discussion list. Each section row gives days, time and room.
//   Cloudflare caps how many fetches one run may make, so the crawl is a queue in KV that a
//   cron run every minute works through, BATCH fetches at a time. A full crawl takes a few hours.
//   It crawls once per quarter: every night it checks which quarter is next (TERMS below) and starts a
//   crawl only if that quarter hasn't been built yet, about a week before instruction begins.
//   The last finished crawl is what /api/rooms serves.
//
// Endpoints
//   /api/rooms            -> {term, built, rooms:{"Building Room":[[day,startMin,endMin,"label"],...]},
//                             details:{"boelter 5440":{name,url,img,seats,type,av,inputs,feat:[...]}}}
//   /api/rooms?status     -> crawl progress
//   debug and kick need ?key= matching the Worker's KICK_KEY variable (Cloudflare dashboard -> ucla-rooms -> Settings)
//   /api/rooms?debug=URL  -> raw SOC response for a path (&parse=home|models|sections, &grep=text)
//   /api/rooms?debug=dts  -> parsed room photos/details from dts.ucla.edu (&raw for the HTML)
//   /api/rooms?kick       -> start a crawl now (&term=27S to pick a quarter)

const SOC = 'https://sa.ucla.edu';
const BATCH = 25;            // fetches per cron run (free plan: 50 subrequests and little CPU per run)
const HDR = { 'User-Agent': 'jaredmellinger.com open-rooms (personal project)', 'X-Requested-With': 'XMLHttpRequest' };
const FLAGS = { enrollment_status: 'O,W,C,X,T,S', advanced: 'y', meet_days: 'M,T,W,R,F,S,U', start_time: '1:00 am', end_time: '11:59 pm',
  meet_locations: null, meet_units: null, instructor: null, class_career: null, impacted: null, enrollment_restrictions: null,
  enforced_requisites: null, individual_studies: null, summer_session: null };
const DAYS = { M: 1, T: 2, W: 3, R: 4, F: 5, S: 6, U: 0 };

// Quarters: Schedule of Classes term code, first day of instruction, end of finals (registrar.ucla.edu/calendars).
// Add next year's quarters each summer (also in public/rooms.html). Past the last row it stops starting
// new crawls (summer has no regular schedule) and keeps serving the last one.
const TERMS = [
  { term: '27W', start: '2027-01-04', end: '2027-03-19' },
  { term: '27S', start: '2027-03-29', end: '2027-06-11' },
];
const LEAD_DAYS = 7; // crawl this many days before instruction begins

function targetTerm(today) { // today = 'YYYY-MM-DD' in Pacific time
  const lead = t => new Date(Date.parse(t.start) - LEAD_DAYS * 864e5).toISOString().slice(0, 10);
  const cur = TERMS.find(t => today >= lead(t) && today <= t.end);
  if (cur) return cur.term;
  const next = TERMS.find(t => today < lead(t));
  return next ? (TERMS.indexOf(next) ? TERMS[TERMS.indexOf(next) - 1].term : next.term) : null;
}
const laDate = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());

const unesc = s => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ');
const text = h => unesc(h.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').trim();

async function get(path) {
  const r = await fetch(SOC + path, { headers: HDR });
  if (!r.ok) throw new Error(r.status + ' ' + path.slice(0, 120));
  return r.text();
}

// ---- parsing ----------------------------------------------------------------

function parseTerm(html) {
  const m = html.match(/<option[^>]*value="(\d\d[A-Z1])"[^>]*selected/i) || html.match(/<option[^>]*selected[^>]*value="(\d\d[A-Z1])"/i);
  return m && m[1];
}

function parseSubjects(html) {
  // `var subjects = '[{&quot;label&quot;:...,&quot;value&quot;:...}]'` (older) or a JSON array in a data attribute / script
  const m = html.match(/subjects\s*=\s*['"]?(\[[\s\S]*?\])['"]?\s*;/) || html.match(/(\[\{(?:&quot;|")label(?:&quot;|")[\s\S]*?\}\])/);
  if (!m) return [];
  try { return JSON.parse(unesc(m[1])).map(s => s.value).filter(Boolean); } catch { return []; }
}

// AddToCourseData('COMSCI0035L', {...}) appears in result pages and summaries; each is something to expand.
function parseCourseModels(html) {
  const out = [];
  const re = /AddToCourseData\(\s*['"]([^'"]+)['"]\s*,\s*(\{[\s\S]*?\})\s*\)/g;
  let m;
  while ((m = re.exec(html))) { try { out.push({ key: m[1], model: JSON.parse(unesc(m[2])) }); } catch {} }
  return out;
}

function parseMoreCoursePages(html) {
  const pc = html.match(/id="pageCount"[^>]*value="(\d+)"/) || html.match(/pageCount["']?\s*[:=]\s*["']?(\d+)/);
  const sd = html.match(/SearchPanel\.SearchData\s*=\s*JSON\.stringify\((\{[\s\S]*?\})\)/);
  return { pages: pc ? +pc[1] : 1, model: sd ? sd[1] : null };
}

function parseTime(t) {
  // "2pm-3:50pm", "10am-12pm", "9:30am-10:45am"
  const m = t.replace(/\s/g, '').match(/^(\d{1,2})(?::(\d\d))?(am|pm)-(\d{1,2})(?::(\d\d))?(am|pm)$/i);
  if (!m) return null;
  const mins = (h, mm, ap) => ((+h % 12) + (ap.toLowerCase() === 'pm' ? 12 : 0)) * 60 + (+mm || 0);
  return [mins(m[1], m[2], m[3]), mins(m[4], m[5], m[6])];
}

// Section rows (GetCourseSummary): each row is <div id="<classId>_<PATH>"> with column divs whose ids end in
// "-section", "-days_data", "-time_data", "-location_data". The time column repeats the days (for phones),
// and a section that meets more than once lists one <p> per meeting in each column.
const TIME_RE = /(\d{1,2}(?::\d\d)?\s*[ap]m)\s*-\s*(\d{1,2}(?::\d\d)?\s*[ap]m)/gi;
function parseSections(html, label) {
  const meets = [];
  const ids = new Set();
  for (const m of html.matchAll(/id="([^"\s]+)-days_data"/g)) ids.add(m[1]);
  const chunk = (id, from, to) => {
    const i = html.indexOf(`id="${id}-${from}"`);
    if (i < 0) return '';
    const j = html.indexOf(`id="${id}-${to}"`, i + 1);
    return html.slice(i, j < 0 ? i + 4000 : j);
  };
  for (const id of ids) {
    const sec = text(chunk(id, 'section', 'status_data').replace(/<[^>]*hide-above-small[\s\S]*?<\/div>/i, ''));
    const sm = sec.match(/\b(Lec|Dis|Lab|Sem|Tut|Act|Fld|Stu|Rgp|Clin|Res|Rec|Tap|Col|Fil|Prc|Qiz)\s+[\w-]+/i);
    const sect = sm ? sm[0] : sec.split(/\s+/).slice(0, 2).join(' ');
    const dayHtml = chunk(id, 'days_data', 'time_data');
    let days = [...dayHtml.matchAll(/>\s*([MTWRFSU]{1,7})\s*<\/button>/g)].map(m => m[1]);
    if (!days.length) days = text(dayHtml).split(/\s+/).filter(w => /^[MTWRFSU]{1,7}$/.test(w));
    const times = [...unesc(chunk(id, 'time_data', 'location_data').replace(/<wbr\s*\/?>/gi, '').replace(/<[^>]+>/g, ' ')).matchAll(TIME_RE)]
      .map(m => parseTime(m[1] + '-' + m[2])).filter(Boolean);
    const locs = [...chunk(id, 'location_data', 'units_data').matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map(m => text(m[1]).replace(/\s+/g, ' ')).filter(Boolean);
    for (let k = 0; k < days.length; k++) {
      const d = days[k], t = times[k] || times[0], loc = locs[k] || locs[0] || '';
      if (!t || !loc || /online|tba|not scheduled|no location|varies|to be arranged/i.test(loc)) continue;
      for (const ch of d) meets.push([loc, DAYS[ch], t[0], t[1], (label + ' ' + sect).trim()]);
    }
  }
  return meets;
}

// ---- room photos and details (UCLA DTS classroom pages) ---------------------
// https://dts.ucla.edu/classroom-search lists every general-assignment classroom as a card:
// a photo, a link to /classroom/<slug>, then "Capacity:", "Room Type:", "AV Display:", "Source Options:"
// and short feature lines ("Movable Tables", "Zoom Streaming"). Room pages can add a note such as
// "Room is not available for use after 6pm".
const DTS = 'https://dts.ucla.edu';
const roomKey = s => { const w = s.trim().split(/\s+/); return (w[0] + ' ' + w[w.length - 1]).toLowerCase(); };

function parseDts(html) {
  const out = {};
  const links = [...html.matchAll(/<a[^>]+href="([^"]*\/classroom\/([a-z0-9-]+))"[^>]*>([\s\S]*?)<\/a>/gi)];
  for (let i = 0; i < links.length; i++) {
    const m = links[i], prevEnd = i ? links[i - 1].index + links[i - 1][0].length : 0;
    const name = text(m[3]);
    if (!/\d/.test(name)) continue;
    const before = html.slice(prevEnd, m.index);
    const imgs = [...before.matchAll(/<img[^>]+>/gi)];
    let img = null;
    if (imgs.length) {
      const tag = imgs[imgs.length - 1][0];
      const src = (tag.match(/\bdata-src="([^"]+)"/) || tag.match(/\bsrc="([^"]+)"/) || [])[1];
      if (src && !/^data:/.test(src)) img = src.startsWith('http') ? src : DTS + (src.startsWith('/') ? '' : '/') + src;
    }
    const end = i + 1 < links.length ? links[i + 1].index : m.index + 6000;
    let body = html.slice(m.index + m[0].length, end);
    const ni = body.search(/<img/i); if (ni >= 0) body = body.slice(0, ni);
    const lines = text(body.replace(/<\/(div|p|li|tr|td|th|dd|dt|h\d)>/gi, '\n')).split('\n').map(l => l.trim()).filter(Boolean);
    const grab = label => { const j = lines.findIndex(l => l.toLowerCase().startsWith(label)); if (j < 0) return null;
      const rest = lines[j].slice(label.length).trim(); return rest || (lines[j + 1] || null); };
    const used = new Set();
    lines.forEach((l, j) => { if (/^(capacity|room type|av display|source options):/i.test(l)) { used.add(j); if (!l.split(':')[1].trim()) used.add(j + 1); } });
    const feat = lines.filter((l, j) => !used.has(j) && l.length < 40 && !/^\d+$/.test(l));
    const cap = grab('capacity:');
    out[roomKey(name)] = { name, url: DTS + '/classroom/' + m[2], img, seats: cap ? +cap.replace(/\D/g, '') || null : null,
      type: grab('room type:'), av: grab('av display:'), inputs: grab('source options:'), feat: feat.slice(0, 6) };
  }
  return out;
}

async function getDts() {
  const r = await fetch(DTS + '/classroom-search', { headers: { 'User-Agent': HDR['User-Agent'] } });
  if (!r.ok) throw new Error('dts ' + r.status);
  return parseDts(await r.text());
}

// ---- crawl ------------------------------------------------------------------
// One KV key "crawl" holds the whole job, so a run costs one KV write (free plan: 1,000 writes a day).
// state = {term, started, queue:[task], seen:{key:1}, done, errors, meets:[[loc,day,start,end,label]]}
// task = ['subj', code] | ['page', subj, model, n] | ['course', key, model, label]

async function startCrawl(env, want) {
  const home = await get('/ro/Public/SOC');
  const term = want || targetTerm(laDate()) || parseTerm(home);
  const subjects = parseSubjects(home);
  let details = {};
  try { details = await getDts(); } catch (e) { details = JSON.parse(await env.ROOMS.get('details') || '{}'); }
  if (Object.keys(details).length > 20) await env.ROOMS.put('details', JSON.stringify(details));
  const state = { term, started: Date.now(), queue: subjects.map(s => ['subj', s]), seen: {}, done: 0, errors: 0, lastError: null, subjects: subjects.length, meets: [] };
  await env.ROOMS.put('crawl', JSON.stringify(state));
  return state;
}

async function step(env) {
  const state = JSON.parse(await env.ROOMS.get('crawl') || 'null');
  if (!state || !state.queue.length) return state;
  const partial = state.meets || (state.meets = []);
  const ff = encodeURIComponent(JSON.stringify(FLAGS));
  let n = 0;
  while (state.queue.length && n < BATCH) {
    const task = state.queue.shift();
    n++;
    try {
      if (task[0] === 'subj') {
        const html = await get(`/ro/Public/SOC/Results?t=${state.term}&sBy=subject&subj=${encodeURIComponent(task[1])}&catlg=&cls_no=&btnIsInIndex=btn_inIndex`);
        enqueueCourses(state, html, task[1]);
        const more = parseMoreCoursePages(html);
        for (let p = 2; p <= more.pages && more.model; p++) state.queue.push(['page', task[1], more.model, p]);
      } else if (task[0] === 'page') {
        const html = await get(`/ro/Public/SOC/Results/CourseTitlesView?search_by=subject&model=${encodeURIComponent(task[2])}&pageNumber=${task[3]}&filterFlags=${ff}`);
        enqueueCourses(state, html, task[1]);
      } else if (task[0] === 'course') {
        const html = await get(`/ro/Public/SOC/Results/GetCourseSummary?model=${encodeURIComponent(JSON.stringify(task[2]))}&FilterFlags=${ff}`);
        for (const m of parseSections(html, task[3])) partial.push(m);
        enqueueCourses(state, html, task[3].split(' ').slice(0, -1).join(' ') || task[3], task[3]);
      }
      state.done++;
    } catch (e) { state.errors++; state.lastError = String(e).slice(0, 200); }
  }
  if (!state.queue.length) {
    // finished: dedupe and publish
    const rooms = {};
    const key = new Set();
    for (const [loc, d, s, e, lab] of partial) {
      const k = loc + d + s + e;
      if (key.has(k)) continue;
      key.add(k);
      (rooms[loc] ||= []).push([d, s, e, lab]);
    }
    for (const r of Object.values(rooms)) r.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const out = { term: state.term, built: new Date().toISOString(), crawlMinutes: Math.round((Date.now() - state.started) / 60000),
      requests: state.done, errors: state.errors, rooms, details: JSON.parse(await env.ROOMS.get('details') || '{}') };
    if (Object.keys(rooms).length > 20) { // keep the old data if a crawl comes back empty
      await env.ROOMS.put('rooms', JSON.stringify(out));
      await env.ROOMS.put('builtTerm', state.term);
    }
    state.finished = out.built;
    state.roomCount = Object.keys(rooms).length;
    state.seen = {};
    state.meets = [];
  }
  await env.ROOMS.put('crawl', JSON.stringify(state));
  return state;
}

function enqueueCourses(state, html, subj, parentLabel) {
  // Course titles on result pages: <h3 ...id="COMSCI0035L-title">35L - Software Construction</h3> (label falls back to the key)
  for (const { key, model } of parseCourseModels(html)) {
    if (state.seen[key]) continue;
    state.seen[key] = 1;
    let label = parentLabel;
    if (!label) {
      // "0051A M " -> "M51A", "0122 C" -> "C122", "0035L" -> "35L"
      const cm = String(model.CatalogNumber || '').trim().match(/^0*([0-9]+[A-Z]*)\s*([A-Z]{0,2})$/);
      const num = cm ? cm[2] + cm[1] : String(model.CatalogNumber || '').trim().replace(/^0+/, '');
      label = `${String(subj).trim()} ${num}`;
    }
    state.queue.push(['course', key, model, label]);
  }
}

// ---- HTTP ---------------------------------------------------------------

const json = (o, extra = {}) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json; charset=utf-8',
  'access-control-allow-origin': '*', 'cache-control': 'public, max-age=300', ...extra } });

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    if (u.searchParams.has('status')) {
      const s = JSON.parse(await env.ROOMS.get('crawl') || 'null');
      return json(s ? { term: s.term, started: new Date(s.started).toISOString(), left: s.queue.length, done: s.done, errors: s.errors,
        lastError: s.lastError, subjects: s.subjects, meetings: (s.meets || []).length, finished: s.finished || null, roomCount: s.roomCount || null } : null, { 'cache-control': 'no-store' });
    }
    const authed = env.KICK_KEY && u.searchParams.get('key') === env.KICK_KEY;
    if (['debug', 'kick', 'step'].some(k => u.searchParams.has(k)) && !authed) return new Response('Forbidden', { status: 403 });
    if (u.searchParams.has('step')) return json(await step(env).then(s => ({ left: s && s.queue.length, done: s && s.done, errors: s && s.errors, lastError: s && s.lastError })), { 'cache-control': 'no-store' });
    if (u.searchParams.get('debug') === 'dts') {
      const r = await fetch(DTS + '/classroom-search', { headers: { 'User-Agent': HDR['User-Agent'] } });
      const h = await r.text();
      return u.searchParams.has('raw') ? new Response(h, { headers: { 'content-type': 'text/plain; charset=utf-8' } })
        : json(parseDts(h), { 'cache-control': 'no-store' });
    }
    if (u.searchParams.has('debug')) {
      const p = u.searchParams.get('debug') || '/ro/Public/SOC';
      const h = await get(p.startsWith('/') ? p : '/' + p);
      const what = u.searchParams.get('parse'), grep = u.searchParams.get('grep');
      if (grep) { const hits = []; let i = -1; while ((i = h.indexOf(grep, i + 1)) >= 0 && hits.length < 8) hits.push(h.slice(Math.max(0, i - 300), i + 500));
        return json({ length: h.length, hits }, { 'cache-control': 'no-store' }); }
      if (what === 'models') return json(parseCourseModels(h), { 'cache-control': 'no-store' });
      if (what === 'sections') return json(parseSections(h, 'debug'), { 'cache-control': 'no-store' });
      if (what === 'home') return json({ term: parseTerm(h), subjects: parseSubjects(h) }, { 'cache-control': 'no-store' });
      return new Response(h, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
    }
    if (u.searchParams.has('kick')) {
      const s = await startCrawl(env, u.searchParams.get('term') || undefined);
      return json({ term: s.term, subjects: s.subjects }, { 'cache-control': 'no-store' });
    }
    const data = await env.ROOMS.get('rooms');
    return data ? new Response(data, { headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': 'public, max-age=900' } })
      : json({ error: 'not built yet' }, { 'cache-control': 'no-store' });
  },
  async scheduled(ev, env) {
    // 09:13 UTC (1:13 am Pacific): start a crawl if a new quarter needs one; every minute: work the queue
    if (ev.cron === '13 9 * * *') {
      const want = targetTerm(laDate());
      const crawl = JSON.parse(await env.ROOMS.get('crawl') || 'null');
      const running = crawl && crawl.queue.length && crawl.term === want;
      if (want && want !== await env.ROOMS.get('builtTerm') && !running) await startCrawl(env, want);
      return;
    }
    await step(env);
  },
};
