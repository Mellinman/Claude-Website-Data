# jaredmellinger.com: notes for Claude

Read this before you change the site. It covers where everything lives, how the pages are built and how a change goes live. Keep it up to date when you change how the site works.

## The short version

- **Source of truth:** this repo, `Mellinman/Claude-Website-Data` on GitHub (branch `main`). Every file the site serves is in `public/`.
- **Hosting:** Cloudflare Worker **`claude-website-data`** (static assets only, no server code), account `jaredmellinger00@gmail.com`.
- **Going live:** commit and push to `main`. Cloudflare Workers Builds sees the push and runs `npx wrangler deploy`. The site updates in about a minute. You don't need the Cloudflare API to make a change.
- **Undo:** `git revert <commit>` and push. Every pushed commit is a saved version of the site.
- **Preview first (optional):** push to any branch other than `main` to get a preview link without touching the live site.

Jared builds and updates the site from Claude chats, not from his own computer. In a new chat, attach this repo, clone it, edit `public/`, commit, push to `main`, wait about 90 seconds, then load https://jaredmellinger.com/ and check the change. Add `?v=2` or similar to the URL to skip the cache.

## What's on Cloudflare, and what to leave alone

| Thing | What it is | Status |
|---|---|---|
| Worker `claude-website-data` | Serves jaredmellinger.com and www.jaredmellinger.com through zone routes `jaredmellinger.com/*` and `www.jaredmellinger.com/*`. Also at claude-website-data.jaredmellinger00.workers.dev | **Live.** Deployed from this repo |
| Zone `jaredmellinger.com` | DNS and routes for the domain | Live |
| Pages project `jaredmellinger` | An **older** copy of the site (only 5 pages). The domain is still listed on it, but the Worker routes take over, so it serves nothing on jaredmellinger.com | **Stale.** Don't deploy to it or edit it |
| Worker `gokart-media` / repo `Mellinman/gokart-media` | Older experiment for hosting go-kart media. The site doesn't use it: its media is in `public/gokart-media/` | Unused |
| Worker `ucla-rooms` | Serves `/api/rooms` (zone routes `jaredmellinger.com/api/rooms*` and `www.jaredmellinger.com/api/rooms*`), KV namespace `ucla-rooms`, crons `*/4 * * * *` and `13 9 * * *`. Source copy in `workers/ucla-rooms/` | **Live.** Deployed through the Cloudflare API, not by pushes |
| Worker `ucla-crowds` | Serves `/api/crowds` (zone routes `jaredmellinger.com/api/crowds*` and `www.jaredmellinger.com/api/crowds*`), D1 database `ucla-crowds`, cron `*/5 * * * *`. Source copy in `workers/ucla-crowds/` | **Live.** Deployed through the Cloudflare API, not by pushes |
| Worker `chess` | Serves `/chess` (zone routes `jaredmellinger.com/chess`, `/chess/*` and the same two on www), Durable Object class `Game`, secret `PASSWORD`, service binding `SITE` to `claude-website-data`. Source in `workers/chess/` | **Live.** Deployed through the Cloudflare API, not by pushes (the page itself is in `public/`, see "Chess") |
| Repo `Mellinman/pintpack-medi` | Older media repo for the Onewheel page | Unused by the site |

The Worker's version list includes versions 8–10 from Dec 17, 2026, labeled "temp source view / temp test (not deployed)". They were never deployed and can be ignored.

Don't upload assets to the Worker by hand through the API or dashboard. The next push to `main` overwrites anything that isn't in this repo.

## Layout of the site

```
public/
  index.html        /           Homepage: hero line + grid of project cards
  about.html        /about      About page (has the LinkedIn link; opened by tapping Jared's name in the header of every page; not in the nav since 2026-12-22)
  simulators.html   /simulators Simulators: cards for the drone sim, the go-kart game, then chess last (in the nav)
  gokart.html       /gokart     Electric go-kart (Sur-Ron powertrain, drift videos)
  kart.html         /kart       Go-kart driving game (noindex; linked from /simulators and the end of the Track section on /gokart)
  kart-media/                   three.js 0.160.0, used by /kart
  baja.html         /baja       Destructive gearbox testing rig for UCLA Baja
  onewheel.html     /onewheel   Custom Onewheel Pint battery pack (styles in onewheel.css)
  drones.html       /drones     FPV drones (5" and 2.5")
  drone-sim.html    /drone-sim  FPV drone simulator (noindex; linked from /simulators and the last line of /drones)
  drone-sim-media/              three.js r128, used by /drone-sim; `jungle/` holds the Jungle temple's scanned textures and models, `redwood/` the extra ones for Redwoods in fog, `park/` the wet asphalt for Night carnival, `battersea/` the brick, plaster, steel and sky for Battersea ruins, `ship/` the hull paint, mud, sand and sky for Shipbreaking beach, `boelter/` the paving, plaster, asphalt, sky and light grid for Boelter courtyard, `campus/` the survey, ground map and light grid for UCLA south campus, `alcatraz/` the survey, textures, sky and far shore for Alcatraz, `taj/` the stone, grass and sunrise sky for the Taj Mahal
  chess-media/                  Chess page (app.html, built from workers/chess), icon and /simulators card picture; /chess itself is the `chess` Worker
  spline.html       /spline     7075 driveshaft spline torque test for UCLA Baja
  amradio.html      /amradio    Hand-built AM radio receiver
  metalwork.html    /metalwork  Metal and woodworking gallery (12 builds)
  tools.html        /tools      Tools: cards linking the non-project pages below (in the nav)
  study.html        /study      Study sets: flashcards, Learn, Match (linked from /tools, noindex)
  study-data/sets.json          The study sets that /study shows (edit only with tools/add_study_set.py)
  sheets.html       /sheets     Equation sheets by class (linked from /tools, noindex)
  sheets-data/sheets.json       The list of classes and sheets (edit only with tools/add_sheet.py)
  sheets/<class-id>/            The sheet files (PDFs and images)
  dining.html       /dining     UCLA dining hall mains today (linked from /tools, noindex)
  crowds.html       /crowds     UCLA dining hall occupancy: live, typical day, people per day, halls compared (linked from /tools, noindex)
  rooms.html        /rooms      UCLA classrooms free right now (linked from /tools, noindex)
  courses.html      /courses    Course tracker: UCLA MechE requirements, what to take next, roadmap (linked from /tools, noindex)
  courses-data/mae.json         Requirements, prerequisites and usual terms for /courses (see "Course tracker")
  courses-data/mine.json        Jared's courses and grades for /courses (edit only from his transcript)
  crunch.html       /crunch     Crunch weeks: exam/deadline load planner (linked from /tools, noindex, browser-only)
  grade.html        /grade      Grade calculator: what do I need on the final (linked from /tools, noindex, browser-only)
  weld.html         /weld       Weld symbols and joint types (linked from /tools, noindex, browser-only)
  rods.html         /rods       Rod finder (base metal + process -> filler) and shop rod inventory (linked from /tools and /weld, noindex, browser-only)
  workmanship.html  /workmanship  Visual weld defects: drawings, causes, fixes, acceptance limits, checkers (linked from /tools and /weld, noindex, browser-only)
  fits.html         /fits       ISO 286 limits and fits calculator (linked from /tools, noindex, browser-only)
  gdt.html          /gdt        GD&T symbols reference and feature control frame builder (linked from /tools, noindex, browser-only)
  swipes.html       /swipes     Meal swipes and dining-dollar pace calculator (linked from /tools, noindex, browser-only)
  prefixes.html, movein.html, quarter.html, uncert.html, units.html, constants.html, materials.html, beam.html,
  mohr.html, gears.html, pack.html, threads.html, feeds.html, bend.html, focus.html, stackup.html, springs.html,
  shaft.html, pipe.html, circuits.html, boltcircle.html, thermal.html, hardness.html, heat.html, deadlines.html,
  interp.html, matrix.html, section.html, fatigue.html, columns.html, vibration.html, cpk.html, drawing.html,
  keys.html, gauges.html, belts.html, taper.html, fillet.html, boltgroup.html
                    Dec 20 batches of engineering and campus tools (see "Engineering and campus tools"), all browser-only, noindex
  rooms-data/rooms.json         Permanent room info for /rooms: 190 general-assignment classrooms plus 24 Boelter/MS department rooms (building, seats, kind, seating, AV, photo, UCLA page)
  _headers                      Security headers Cloudflare adds to every page (not to /api/*)
  404.html                      Shown for any URL that doesn't exist
  <project>-media/              Photos/videos for that project page
tools/add_study_set.py          Adds a study set to public/study-data/sets.json (not served)
tools/add_sheet.py              Adds an equation sheet to /sheets (not served)
tools/kart/                     Source of the go-kart game (index.html), tosite.py (builds public/kart.html) check.py and wheel-check.js (not served)
tools/drone-sim/                Source of the drone simulator and build.py, which builds public/drone-sim.html (not served)
workers/ucla-crowds/worker.js   Copy of the separate ucla-crowds Worker behind /api/crowds (not served, not auto-deployed)
workers/ucla-rooms/worker.js    Copy of the separate ucla-rooms Worker behind /api/rooms (not served, not auto-deployed)
workers/chess/                  Source, build and tests for the chess game behind /chess (see "Chess")
wrangler.jsonc                  Cloudflare deploy settings (read its comments)
README.md                       Human-readable version of these notes
```

Pages are served without `.html` (`public/gokart.html` is `/gokart`, and `/gokart.html` redirects there). This comes from `html_handling: auto-trailing-slash` in `wrangler.jsonc`.

### Where to find things

- **Homepage project cards:** `public/index.html`, inside `<section aria-label="Projects" class="s11">`. Each card is one `<a class="card-link" href="/page">` holding a cover image (or the go-kart's autoplay video), a "Project" label, a title, a one-line summary, three stat chips (`<span class="s16">`) and "Read more →". Card order on the page follows the order in the HTML. The **last card is always the "Check out the tools" suggestion** (`class="card-link tools-next"`, links to `/tools`): Jared wants it to stay last, so put new project cards before it.
- **Name, nav and footer:** repeated at the top and bottom of **every** page. The name links to `/about` (Jared, 2026-12-22), not the homepage; Projects is the way home. The nav has three links, Projects (`/`), Tools (`/tools`) and Simulators (`/simulators`). Changing them means editing every HTML file. On `index.html`, `about.html` and `onewheel.html` the current page's link uses the bold class (`.s4` or `.s5`, check the file); on the other pages it gets `class="on" aria-current="page"`. Study, Sheets, Dining and Rooms mark Tools as current.
- **Contact / LinkedIn:** `public/about.html`.
- **Images and video:** `public/<project>-media/`. Videos are `.mp4` with a `-poster.jpg` still beside them.
- **Fonts:** Google Fonts (Inter for body text, Space Grotesk for headings, IBM Plex Mono for labels), linked in each page's `<head>`.

## How the pages are built

- Plain hand-written HTML. **No build step, no framework, no shared stylesheet.** Each page has its own CSS in a `<style>` block in its `<head>`. The exception is `onewheel.html`, which uses `onewheel.css`.
- `index.html`, `about.html` and `onewheel.css` use generated short class names (`.s0`, `.s1`, …). The other project pages use readable names (`.hd`, `main`, `.intro`, `.eye`, `.lede`, `.card`, …). Find the rule by its value or its element, not by guessing a name.
- **A site-wide style change has to be made in every file.** Search with `grep -rn "<value>" public/`. Example: the space under the header is the `main` / `.s6` padding `padding:24px 24px 96px` (top, sides, bottom). It was 56px on top until Dec 17, 2026, when it was cut to 24px on all pages.
- Shared design tokens (keep new work consistent):
  - Background `#F7F7F4`, text `#16181D`, secondary text `#33353B` / `#44464D` / `#5A5C63`
  - Accent (links, labels) `#B4410C`, hover `#7C2D12`
  - Borders `#E2E0DA`, cards white with 12px radius
  - Content width `max-width:1080px`, side padding 24px
  - Eyebrow labels: IBM Plex Mono 13px, uppercase, accent color

## Common jobs

**Edit text or a number:** find it with `grep -rn "text" public/`, change it, commit, push.

**Remove a project:** delete its HTML and media folder, then remove its card from `index.html`.

**Replace a photo:** keep the same file name to avoid editing HTML. Otherwise update every `src`/`poster` that points to it.

## Tools page (/tools)

`/tools` lists the site's non-project pages (UCLA dining, Open classrooms, Course tracker, Study sets, Equation sheets) as cards, each with a label, a title, a one- or two-sentence purpose and "Open →". Each tool page ends with an "About <tool>" section (`<section class="about">`, after `</main>`) with a Features paragraph and a Design decisions paragraph; keep it accurate when the tool changes. To add a future tool: build its page, give it that section, then copy one `<div class="tool">` block in `public/tools.html` and set its link (`<h2><a href>`), label, title and description. Descriptions show as one line ending in "…" and expand when tapped; tapping anywhere else on the card opens the tool. In the new page's nav, mark Tools as current.

**Main grid and "More tools" (since 2026-12-21):** `/tools` shows only Jared's picks in the first grid, in this order: Welder workmanship, Rod finder, Open classrooms, Fits and tolerances, GD&T symbols, UCLA dining, Course tracker, Study sets, Equation sheets, Metric prefixes, Meal swipes. The grid ends with a dashed "More tools" card (`<button id="moreBtn">`, its count is typed in the text, so update it) that shows or hides the second grid `<section id="moreTools">` holding every other card. Open state is saved in localStorage `tools.more`; `/tools#more` opens it. New tools go into `#moreTools` unless Jared asks for them on the main grid. `#moreTools[hidden]{display:none}` is needed because `.grid{display:grid}` would otherwise override `hidden`.

## Crunch weeks, Grade calculator and Meal swipes (/crunch, /grade, /swipes)

Three small tools with **no server and no data files**: each page is a single HTML file whose script runs in the visitor's browser and saves to that browser's localStorage (`crunch.v1`, `grade.v1`, `swipes.v1`). Nothing is stored on the server, so there is nothing to update except the quarter dates.

- **/crunch:** items (class, name, type, load 1-3, date) are added to weeks 1-10 plus finals week of the chosen quarter. A week with load 4+ is "busy", 6+ is a "crunch"; it also warns about two heavy items on one day and three heavy items within four days. "Download calendar" writes an .ics file of all-day events. Dates are handled as plain calendar days (UTC day numbers), so time zones can't shift them. "Today" is the date in America/Los_Angeles.
- **/grade:** weighted parts with a blank score meaning "not taken yet". Shows the score needed on the remaining weight for each letter, using editable cutoffs (defaults A+ 97, A 93, A- 90, B+ 87, B 83, B- 80, C+ 77, C 73, C- 70, D 60). Weights that don't sum to 100 are scaled.
- **/swipes:** swipes and dining dollars left divided by days left (from today, or day 1 of the quarter if it hasn't started, through the last day; default is the Friday of finals week, start + 74 days). Compares with swipes used per day to give a leftover count or the day of running out. Treats swipes as one pool for the rest of the quarter. The "My plan" menu (11, 14 or 19 Premier) fills the starting swipes as weekly meals x 11 weeks (121, 154, 209; matches the 154 and 209 UCLA Housing quoted for 14 and 19 Premier in 2015, so check against the balance page), and a table shows all three plans' quarter totals and even-pace amounts today. If "Swipes at start of quarter" is filled in, it also shows the even-pace amount for today: start x days left / days in the quarter. The page links to UCLA's balance page (https://myhousing.hhs.ucla.edu/shib/swipes, the "Meal Plan Balances" link on dining.ucla.edu); the site can't read the balance itself because it is behind UCLA sign-in.
- **Quarter dates:** `TERMS` near the top of the script in `crunch.html` and `swipes.html` (start = the Monday of week 1; same dates as `rooms.html`). **Add next year's quarters each summer** along with the rooms page and Worker. Past the last row the pages stay on the last quarter.
- Each page has an "About" section like the other tools; keep it accurate if the tool changes. `/grade` and `/swipes` are linked from `/tools`; **`/crunch` is hidden for now (its card was removed from `/tools` on 2026-12-20, the page still works at /crunch)**: to show it again, copy a `<div class="tool">` block back with href `/crunch`, label School, title Crunch weeks. All three set `noindex`.

## Engineering and campus tools (Dec 20 batch)

Thirty-nine static, browser-only pages added on 2026-12-20 in four batches (14, 10, 9, then 6) when Jared asked for "as many engineering or UCLA tools as you want" so he can turn them on and off. Their cards sit **at the very bottom of `/tools`** (after Weld reference), in this order: Metric prefixes, Move-in and dining dates, Quarter countdown, Lab uncertainty, Unit converter, Constants and formulas, Material properties, Beam calculator, Mohr's circle, Gear and sprocket calculator, Battery pack builder, Threads and drills, Speeds and feeds, Sheet metal bends. **To turn one off**, delete its `<div class="tool">` block from `tools.html` (the page keeps working at its URL, like `/crunch`); to turn it back on, copy a block back. Each page saves its inputs in localStorage `<slug>.v1` and has an About section.

- **/prefixes:** SI prefixes (quetta to quecto, incl. the 2022 additions) table, "common" filter, binary prefixes, converter. Array `P`.
- **/movein:** move-back-in and dining reopening dates for the current break, from Res Life (reslife.ucla.edu/winterstaythrough) and UCLA Housing. **Hand-updated each quarter**: the `BREAKS` list at the top of the script (return date, first meal, timeline events, break dining table, sources). UCLA doesn't post a single return time for continuing residents, so the page uses front desks returning to 24 hours (Sat Jan 2, 2027 for winter) and says so. Winter 2026-27 values: last plan meal lunch Fri Dec 11, BruinCards off 10 pm Dec 11, closure Dec 23-Jan 1, first meal dinner Sun Jan 3 (Res Life's own schedule also lists lunch that day). Spring break 2027 is "not posted yet": fill it in around March.
- **/quarter:** week of the quarter, class days left, days to finals/break, upcoming dates, 11-week calendar, personal countdowns. Quarter dates in `TERMS` (same dates as rooms/crunch/swipes; add next year each summer).
- **/uncert:** error propagation with numerical partial derivatives; formulas are parsed by a small built-in parser (no eval). Rounds uncertainty to 1 sig fig (2 if leading 1). Sig fig counter below.
- **/units:** 18 kinds of unit, all shown at once. Table `C` (factor to SI); temperature handled separately.
- **/constants:** constants, air/water properties and formulas, table `K`.
- **/materials:** 30 materials, typical values, table `M` (density, E, yield, UTS, elongation, k, CTE, max temp, note), weight calculator.
- **/beam:** 6 support/load cases, 5 sections, closed-form deflection and moment at 241 points, SVG diagrams. Checked: 500 lbf at midspan of 36 in, 1x2 in steel gives 0.0251 in and 6750 psi.
- **/mohr:** plane stress, principal stresses, von Mises/Tresca SF, circle with τ plotted positive down (Hibbeler), rotatable element.
- **/gears:** spur gears (module/DP), roller chain incl. #219 kart chain (8.75 mm), speed/torque/ground speed.
- **/pack:** Li-ion pack S×P calculator with 9 cell presets (`C`), charge time, range, layout suggester.
- **/threads:** UNC/UNF #0-1 in and metric M1.6-M24 tap drills and clearances (`IN`, `MM`), bolt torque estimate (SAE J429 / ISO 898-1 proof strengths, T = KdF), full drill chart and nearest-drill finder.
- **/feeds:** speeds and feeds for 9 material groups (`MAT`), HSS/carbide, mill/drill/turn, conservative starting values.
- **/bend:** flat pattern with any number of bends, BA = θ(R + K·T), outside setback, bend line positions, V-die and 575T²/V tonnage.
- **Second batch (same day, cards after the first batch):** Focus timer (/focus: Pomodoro, per-class weekly log in localStorage), Tolerance stack-up (/stackup: worst case and RSS, unequal tolerances centered first), Spring calculator (/springs: Shigley k = Gd⁴/8D³Na, Bergsträsser factor, Sut = A/dᵐ Table 10-4, allowable 0.45 Sut), Shafts and bearings (/shaft: P-n-T from any two, τ = Tr/J, shear yield 0.577 Sy, L10 with ISO 281 a1), Pipe flow (/pipe: Darcy–Weisbach, Colebrook, K values), Circuits helper (/circuits: color code both ways, Ohm, divider with E12 picker, LED resistor, AWG table), Bolt circle and triangles (/boltcircle), Thermal expansion and shrink fits (/thermal: Lamé fit pressure, LN₂ option), Hardness and surface finish (/hardness: approximate steel table interpolated on HV, N grades, process chart), Weld heat input and preheat (/heat: ASME IX/AWS heat input without efficiency by default, CE IIW and AWS, rule-of-thumb preheat bands).
- **Third batch (cards after the second):** UCLA deadlines (/deadlines: Registrar 2026-27 Term Calendar dates for Winter and Spring 2027 in the `T` object, copied as printed, including two oddities flagged in the page (Winter week-7 L&S drop printed as Feb 12, Spring week-2 study list printed as Sun Apr 11); **add next year's from registrar.ucla.edu each summer**; .ics download), Interpolation (/interp: single, double with work shown, pasted table), Matrix solver (/matrix: Gauss–Jordan with pivoting, Jacobi eigen for symmetric), Centroid and moment of inertia (/section: composite areas, holes negative, principal axes), Fatigue life (/fatigue: Shigley Marin factors, Goodman/Gerber/Soderberg/ASME-elliptic, S-N life), Columns and pressure vessels (/columns: Euler/Johnson with AISC design K, thin/Lamé vessel), Vibration (/vibration: SDOF, magnification and transmissibility plots), Process capability (/cpk: within sigma = MR̄/1.128, Pp/Ppk from sample sd, I-chart), Drawing reference (/drawing: callouts, abbreviations, line types, projection symbols, sheet sizes). Checked: matrix example x = (2, 3, −1); T-beam Ix 30.75; 0.5 MPa/220 °C steam h 2897.9 kJ/kg.
- **Fourth batch (cards after the third):** Keys and keyways (/keys: ANSI B17.1 square/rectangular `IN` and DIN 6885 A `MM` tables, keyseat depth, chordal height and feed from shaft top, Shigley key shear F/(wL) and crushing on half height (metric: smaller of t1 and h−t1), shear yield 0.577 Sy, materials `KM`), Sheet metal gauges (/gauges: Manufacturers' Standard `MSG`, galvanized `GAL`, stainless `SS`, B&S formula `BS` for Al/Cu/brass, weights from densities, nearest-gauge finder), Belts and pulleys (/belts: open/crossed length, exact C from length, timing mode with profiles `PF`, rounds to whole belt teeth), Lathe tapers (/taper: half angle atan((D−d)/2l), tailstock offset (D−d)/2·L/l with a warning past 1/4 in, sine bar set to the included angle, Morse 0-6 / 7:24 / 1:20 / Jarno presets `PS`). Checked: 1 in shaft 1/4 key, 0.0159 chordal; 25 mm shaft 8×7, t1 4, t2 3.3; 3/6 in pulleys at 12 in = 38.32 in belt; MT3 2.875° included. Then Fillet weld strength (/fillet: AISC 360 J2, Rn = 0.60 F_EXX·0.707w·L·(1 + 0.5 sin^1.5 θ), Ω 2.00 / φ 0.75, Table J2.4 minimum size; checked 0.928 kip/in per sixteenth ASD) and Bolt group loads (/boltgroup: elastic method P/n + M·r/Σr², shear strength 0.577 × proof on shank, grades `GR`; checked 2×2 at 3 in with 2000 lbf at 7.5 in gives 2151 lbf worst bolt). These six were built with a small generator (same template as the others); edit the HTML directly.
- Greek letters (σ, τ, µ, Ω…) inside uppercase labels are wrapped in `<i class="g">` with `text-transform:none`, because CSS uppercase turns σ into Σ and µ into a capital M look-alike. Keep that when editing labels.
- The pages were generated from a shared template (same header, nav, styles, About and footer as `grade.html`); edit each HTML file directly now.

## Go-kart game (/kart)

`/kart` (`public/kart.html`) is a first-person 3D driving game in one HTML file, browser-only, with three.js in `public/kart-media/`. It is linked from `/simulators` (Jared, 2026-12-22; before that it was unlisted) and from the bottom of the Track section on `/gokart` (a sentence, a short description and the screenshot `gokart-media/game.jpg`; keep the numbers there matching the game). Don't add it to the homepage or `/tools`.

- **Tracks:** `TR` index 0 kart circuit, 1 Bolinas-Fairfax Road (USGS centreline and lidar in `ROAD`, night only), 2 Jared's Dirt Track (`LAP`: time, speed, heading read from the onboard video, with the bends made about 1.8x stronger at Jared's request), 3 Sonoma Raceway (below). First-time visitors open on track 2.
- **Sonoma Raceway:** `SON` + `buildSonoma()`, the 2.52 mi course the GT3s race (Turn 6 carousel, 9A chicane, long Turn 11), at 42% (a 1.9 m kart over a 4.6 m GT3 car): 1.05 mi a lap, 20 m of climb, 2 laps. Shape joined from OpenStreetMap ways 12, 4 and 11 of the venue (ODbL: keep the credit in the menu text `how()`), heights from USGS 3DEP lidar. The road is 5.6 m wide, a bit wider than true scale. No corner is tighter than about 7 m. Walls, stands, buildings, trees and boards are invented. Checked: 2.51 mi full size against 2.52 official, 49 m of climb against 49 m; the test driver laps in about 1:31.
- **Ghost:** `GT` is the ghost's lap time in seconds on the dirt track (19, set by Jared). The ghost kart is modelled from his night photo of the kart.
- **Dirt brake:** on the dirt track only, the brake acts on the back axle only. Below 75% pedal (`DT.on`) it uses at most `DT.b` = 50% of the back tyres' grip and the kart stays nearly in line (Jared's request). At 75% or more the back wheels lock and it swings the tail out. Only the brake starts a drift (`k.dr`); after that the gas holds it at roughly 45-50° (`DT.f` less sliding grip, `DT.w` wheelspin, `DT.hold`/`DT.d` spin damping), further at low speed (`DT.slow`), about 55° at most in the two tight corners. Steering hard into the slide gives the back its grip again, so the driver can always get out. The other tracks brake on all four wheels.
- **Dirt mounds:** hitting the mounds beside the dirt track slows the kart (`k.mound`, `MD`): about 27 to 16 mph in a second on the gas. The grass past them slows it only a little.
- **Picture on `/gokart`:** `gokart-media/game.jpg` copies the freeze frame of `track-onboard.mp4` (15.0 s into it): dirt track sample 215, camera tilted and wider than in play, no on-screen boxes. It has a `?v=` in the page, so raise that number when the picture changes. The big tree on the right there was added to the game to match.
- **Dirt steering:** the dirt track has more steering lock than the others (`LK`: 40° max against 30°), to hold and catch slides.
- **Keyboard:** S or down arrow only slows the kart (`calm`: the brake eases and the kart is steadied before the tail can swing; about 6° at most on the grippy tracks, 15° on dirt). Space is the drift brake on every track (`hand`: locks the back wheels and cuts the gas while held). Phones keep the one variable brake pedal.
- **Steering wheel and pedals (2026-12-22):** "Wheel and pedals" in the menu (hidden on phones until something is plugged in). Uses the browser's Gamepad API; each control is bound to one axis or button of one USB device, so separate pedals and handbrakes work. Setup asks for steering, gas, brake and a drift brake in turn; Restart and Pause can be assigned too. The kart's steering ratio is the same at every speed (`RIG`, `wheelSteer()`), 180° lock to lock by default, and a brake pedal behaves like the phone's (no `calm` help). Settings are in `kart.wheel`.
  - **Force feedback** needs Chrome or Edge and an older-protocol Logitech wheel (`FFW`: G25, G27, G29, DFGT, DFP, PlayStation G923), sent as 7-byte commands over WebHID (from Linux's `hid-lg4ff`). The force comes from the front tyres (`k.ft` in `step`). Browsers can't drive other wheels' motors. **Tested only with emulated devices, not a real wheel.**
  - `node tools/kart/wheel-check.js [picture folder]` tests all of it on made-up USB devices (about 20 s). The artifact copy may not be allowed to read wheels; the site can.
- **Karts:** `KARTS`; Jared's uses the figures on `/gokart` (8 kW, 0-30 mph in 2.5 s, 47 mph, 2 g) and assumes 160 kg with driver.
- **Phone layout:** on touch screens (`.tc`) the map is top left and the lap box (lap count, lap times, ghost gap) is bottom right; on desktop they are the other way round (Jared's request). The countdown clock is top centre on both.
- **Gas touch area:** bigger than the drawn button on purpose (`over()`): 80 px to the right over the lap box when the phone is sideways, 70 px below the button when upright. Keep it invisible (Jared's request).
- **Quit:** the Pause menu has Quit, Resume and Restart. Quit (`quit()`) drops the run and goes back to the track menu; track and kart buttons are locked while paused.
- **Full screen:** button on the driving screen and in the menu (F key). iPhone browsers have no page full screen, so there it explains Add to Home Screen, which opens full screen thanks to the `apple-mobile-web-app` tags and `kart-media/icon.png`.
- Best times and settings are saved in each visitor's browser (localStorage keys starting `kart.`).
- The same game is also a private Claude artifact, "Kart time trial" (https://claude.ai/artifact/LgFeUztFG4bLNbHjDKrrpS). This copy differs only in the three.js path, the head tags, the default track and the "Back to the go-kart" link. When the game changes, update both.
- **How to change the game:** the source is `tools/kart/index.html` (not served). Edit that, never `public/kart.html`. Then run `python3 tools/kart/check.py` (laps, slides, screenshots), run `python3 tools/kart/tosite.py` to rebuild `public/kart.html`, commit and push, and update the artifact with the same `tools/kart/index.html`. Tests can use the `window.__k` hook in the page.

## Drone simulator (/drone-sim)

`/drone-sim` is a browser-only 3D FPV drone simulator. Jared asked for one line linking to it at the very end of `/drones`; keep that line last on the page. Since 2026-12-22 it is also the first card on `/simulators` (picture: `drone-sim-media/card.jpg`). It isn't on the homepage or `/tools`.

- **What's open right now (Jared, 2026-12-22):** the Jungle temple, Redwoods in fog, Night carnival, Battersea, Shipbreaking beach, Boelter courtyard, UCLA south campus, Alcatraz, the Taj Mahal and the other six wonders (Great Wall, Machu Picchu, Christ the Redeemer, Chichén Itzá, Petra, Colosseum), starting in Acro. All but the carnival fly the 5-inch race drone. Night carnival switches to the 65 mm whoop by itself (`quad` on the map) and switches back when another map is picked. The other maps, drones and Flight school are hidden, not deleted: add their ids to `LIVE` near the top of `game.js` to bring them back (Flight school shows when `meadow` and `freestyle` are both in it). The table on the Physics tab covers the race drone and the whoop.
- **How to change it:** edit the files in `tools/drone-sim/`, never `public/drone-sim.html`: `physics.js` (flight model and flight controller, no rendering), `world.js` (first 3 maps and collisions), `rich.js` (textured surfaces, leaves, water, glow for the detailed maps), `jungle.js`, `redwood.js`, `bench.js`, `park.js`, `battersea.js`, `ship.js`, `boelter.js`, `campus.js`, `alcatraz.js`, `taj.js`, `wall.js`, `machu.js`, `rio.js`, `chichen.js`, `petra.js` and `rome.js` (one map each), `lux.js` (light, plants, building fronts and water for all seven wonders), `wonder.js` (scenery kit for the last six; the Taj Mahal borrows its stone), `night.js` (renderer for night maps), `mario.js` (how the 5-inch drones look), `game.js` (input, race, lessons, sound, menu), `shell.html` (page and CSS). Then run `python3 tools/drone-sim/build.py`, commit and push. `node tools/drone-sim/test.js` and `coast.js` print flight numbers to compare before and after a physics change.
- **Same thing as a private Claude artifact,** "FPV drone sim" (https://claude.ai/artifact/629ztaKzEpDSaLBNMCKhZm). When the sim changes, build that copy with `build.py out.html` and update both. The artifact also holds the scans from `public/drone-sim-media/jungle/` as `jungle/*` `redwood/` as `redwood/*` `park/` as `park/*` and `battersea/` as `battersea/*` and `ship/` as `ship/*` and `boelter/` as `boelter/*` and `campus/` as `campus/*` `alcatraz/` as `alcatraz/*` and `taj/` as `taj/*`.
- **Feel, set from Jared's feedback:** thrust starts at the bottom of the throttle and hovers at 35% (`hoverAt`); letting go in Easy or Angle brakes the climb and holds height (`letGo`); Acro is fully manual. Default field of view is 135°.
- **Detailed maps:** `jungle` (Jungle temple) and `bench` (Giant workbench, a garage at true scale in metres; it switches the visitor to the 65 mm whoop). A new one goes in its own file as `WORLD.MAPS.<id>`, added to the list in `build.py`. Options on `w`: `exposure` (turns on film tone mapping), `unit` (scale for respawns), `cell` (collision grid size), `near`, `eye`, `sunAt`, `update(t, p)`. `lite` is true on phones: use fewer leaves and lights.
- **Photo-real look (`real.js`):** Jared picked concept A, "dawn mist", for the Jungle temple. `real.js` has the scanned stone, bark, ground and leaves, blocks laid as masonry (collisions still use the plain boxes), low mist, flames, and the finishing passes (bloom, sun rays, film curve; `w.post = true`, skipped on phones and dropped if a computer stays slow). A map using it needs `pre: () => REAL.load()`. Its files in `public/drone-sim-media/jungle/` are made by `tools/drone-sim/assets.py` (Blender's `bpy`) from Poly Haven scans, which are CC0, so no credit is needed. If they fail to download, the sim falls back to the meadow, or shows a Try again button while the meadow is hidden. Other looks not picked: monsoon, midday sun, torchlit dusk.
- **Jungle light grid (`light.bin`):** bounced light and sun visibility were traced through the real map into an 80×38×108 grid that every jungle shader reads. **After moving or adding big things in `jungle.js`, trace it again**, or old shadows stay behind: serve `public/` on port 8123, `node tools/drone-sim/light-export.js <dir>`, then `python tools/drone-sim/light.py <dir> public/drone-sim-media/jungle/light.bin` (needs `embreex trimesh scipy`, about 90 s). Without the file the map still works with plain lighting. The grid also feeds the water's reflections, sun shafts (these also read the shadow map) and contact shadows, all in `REAL.post`.
- **Redwoods in fog (`redwood.js`, 2026-12-22):** 12 gates, about 750 m: a living tree you fly through, a hollow log, a rope village, then up out of the fog into the sun and back down. Jared asked for real sunlight above the fog. The fog is a bank with a rolling top at about 45 m (`look.bank` in `REAL.sky`, `bank()` in `real.js`: height, softness, thickness); a denser layer sits just under the top. Its light grid is worked out in the browser from the tree positions each time the map loads, so there is **no file to re-trace** after moving things. `off(x, z)` keeps trees and plants away from the racing line: change `line` when you move a gate. The four files made from Poly Haven scans (`fir.webp`, `rbark*`, `duff*`, `plank*`) come from `assets-redwood.py`.
- **Night carnival (`park.js`, 2026-12-22):** a night amusement park for the whoop, 15 gates: entrance arch, booth hatch, carousel, coaster loop, under the pirate ship, up inside the drop tower, big wheel, clown's mouth, fun house, bumper cars, doughnut, ticket booth. Rides really move and hit you: `Rides` in `night.js` moves instanced meshes and tests collisions in each ride's own frame, and passes the surface speed to `physics.js` (`Q.vx/vy/vz`). About 390 lamps are baked into a light grid in the browser at load, so there is **no file to re-trace** after moving things. Signs share one drawn picture (`art()`, 2048 x 2560); the console says `atlas full` if it overflows. Phones get the same renderer without contact shade, light beams in the air or motion blur (`w.phone`); Graphics set to Low, or a device that stays slow, gets a flat version. `w.clock` freezes ride time for screenshots. The asphalt is Poly Haven `asphalt_02` (CC0).
- **Battersea (`battersea.js`, 2026-12-22):** Battersea Power Station as a roofless ruin at true scale, late afternoon sun, 16 gates, about 950 m. +z is the river (north), +x is west. Lap: jetty, hole in the front wall, boiler house steelwork, west turbine hall under swinging crane hooks, between the blades of a turning fan, up and down inside the north-west chimney, out at its foot, east hall and up through the roof trusses, under the inflatable pig, over the Thames, between the quay crane's legs. The 103 m chimneys and 160 x 170 m footprint follow published figures; tower, boiler house and hall details are estimates, and the damage and obstacles are invented.
  - Its light is traced like the jungle's. **After moving big things in `battersea.js`, trace it again** (about 45 s): serve `public/` on port 8123, `node tools/drone-sim/light-battersea.js <dir>`, then `python3 tools/drone-sim/light-battersea.py <dir> <sky.npy> public/drone-sim-media/battersea/light.bin`. `assets-battersea.py <work dir>` makes the textures and `sky.npy` from Poly Haven scans (CC0).
  - `node tools/drone-sim/lap-battersea.js` flies a line through all 16 gates and reports anything it hits. Run it after moving a gate or an obstacle. `node tools/drone-sim/shots.js <map> <out dir> <shots.json>` takes pictures of any map.
  - The picture brightens inside the halls and chimney, as eyes would (`w.exposure` in `w.update`).
- **The 5-inch model (`mario.js`, 2026-12-22):** both 5-inch drones (`race` and `freestyle`) look like Jared's own quad, from `drones-media/5inch.jpg` and the parts list on `/drones`: Mario 5 XH frame, teal XING2 motors, smoky tri-blades, silver 6S pack with a SpeedyBee strap, yellow TPU parts, two rear antennas. Drawn in millimetres, nose towards -z. It changes looks only: flight numbers stay in `physics.js`. The nose, underside and side panels aren't visible in the photo, so those are estimates; correct them if Jared sends more photos. The whoop and cinewhoop are still built in `buildQuad` in `game.js`.
- **Shipbreaking beach (`ship.js`, 2026-12-22):** a 190 m bulk carrier run up on a mudflat and half cut up, low sun over the sea, 14 gates, about 660 m, 5-inch drone. +z is land, -z the sea; the cut face is at z = 0, the stern at z = -122, and the bow stands by itself up the beach at about (14, 62). Lap: ring, cut hull, three holds (a plate swinging from the crane in the second, a hook in the third), engine room, up inside the funnel, round the propeller, through a stripped coaster's ribs, under two propped slabs, over the bow and a dive off it. The ship is invented, at true scale; no people are shown.
  - `sheet()` builds every hull, deck and bulkhead as plate with thickness, torch-cut holes and matching collisions. `half(y, z)` is the hull's shape.
  - Its light is traced with the Battersea scripts. **After moving big things, trace it again** (about a minute): serve `public/` on port 8123, `node tools/drone-sim/light-battersea.js <dir> ship`, then `python3 tools/drone-sim/light-battersea.py <dir> <sky.npy> public/drone-sim-media/ship/light.bin ship`. `assets-ship.py <work dir>` makes the textures and `sky.npy` from Poly Haven scans (CC0). It also uses Battersea's rust (`brust*`).
  - `node tools/drone-sim/lap-ship.js` walks a line through all 14 gates, then flies it through the game's own race timer.
- **Boelter courtyard (`boelter.js`, 2026-12-22):** UCLA's Boelter Hall and its courtyard at true scale, early afternoon, 13 gates, about 530 m, 5-inch drone. +x is east, +z south, y = 0 the courtyard paving. Lap: courtyard, behind the lecture hall (BH 3400) and over it, west roof under the steel frames, down into the Palm Court and straight up out of it, red deck on the east wing, down the south alley, home through the breezeway.
  - **What is measured:** wall positions, roof heights, storey spacing, the lecture hall's outline, ground, neighbours and where tree leaves are come from USGS lidar and Overture/OpenStreetMap outlines. `survey-boelter.py <download dir>` turns them into `boelter-data.js` (don't edit that by hand). OpenStreetMap is ODbL: **keep the credit in the map's menu text.**
  - **From photos:** brick, piers, louvres, storefront, breezeway, bollards, paving pattern, red deck, CNSI terrace. **Estimated:** trunk positions, tree kinds, garden planting, roof machinery details, CNSI and the neighbours' windows, room interiors. The gates and distant city are invented. Correct these if Jared sends photos.
  - Its light is traced with the Battersea scripts. **After moving big things, trace it again** (about a minute): serve `public/` on port 8123, `node tools/drone-sim/light-battersea.js <dir> boelter`, then `python3 tools/drone-sim/light-battersea.py <dir> <sky.npy> public/drone-sim-media/boelter/light.bin boelter`. `assets-boelter.py <work dir>` makes the textures and `sky.npy` from Poly Haven scans (CC0).
  - `node tools/drone-sim/lap-boelter.js` walks a line through all 13 gates, then flies it through the game's own race timer.
- **UCLA south campus (`campus.js`, 2026-12-22):** the engineering and science side of campus at true scale, about 40 buildings on a 512 m square, 17 gates, about 1.7 km, 5-inch drone. Same axes as the Boelter map, and it calls `WORLD.MAPS.boelter.build` with hooks (`C` in `boelter.js`), so **a change to `boelter.js` changes both maps**. Lap: Court of Sciences, past the curved Orthopaedic lab, under the Life Sciences bridge, up through CNSI's open middle, Boelter breezeway and roof, Moore Hall, under the Knudsen bridge, down over the Inverted Fountain, between Franz and Pritzker, under Slichter and out through Young Hall.
  - **What is measured:** ground, roof heights and levels, tree positions and leaves, and crosswalks (USGS lidar); outlines and paths (Overture/OpenStreetMap, ODbL: **keep the credit in the map's menu text**). `masses-campus.py <work dir>` splits buildings into roof levels and `survey-campus.py <work dir> <out dir>` writes `campus/survey.bin` and `campus/cmap.png`; don't edit those by hand.
  - **From photos:** facade styles (the `S` table). **Estimated:** exact window counts, sides with no photo, roof machinery, cars, lamps along paths, planting, tree kinds, and the health sciences buildings and neighbours, which only have measured outlines and heights. The gates and distant city are invented. Correct these if Jared sends photos.
  - `mass()` and `wall()` make a building from an outline, a roof height and a style. `tile(name)` starts a bundle that is skipped when off-screen; small parts go in `fine()` and vanish with distance.
  - The map isn't centred on 0: `w.range` and `ground.cx/cz` tell `game.js` where "Out of range" starts.
  - Its light is traced with the Battersea scripts. **After moving big things, trace it again** (about a minute): serve `public/` on port 8123, `node tools/drone-sim/light-battersea.js <dir> campus`, then `python3 tools/drone-sim/light-battersea.py <dir> <sky.npy> public/drone-sim-media/campus/light.bin campus` (`sky.npy` from `assets-boelter.py`).
  - `node tools/drone-sim/lap-campus.js` walks a line through all 17 gates, then flies it through the game's own race timer.
- **Alcatraz (`alcatraz.js`, 2026-12-23):** the whole island at true scale, with the buildings lost in 1970 and 1971 put back, 17 gates, about 1.3 km, 5-inch drone. +x is east, +z south, y = metres above the sea. Lap: dock, over the officers' cottages, round the duplex and the staff apartments, past the lighthouse, in the prison's front door, down Broadway between the cell blocks, out the yard door, over the yard, through New Industries (in one side door, out the other), Model Industries roof, power house chimney, between the water tower's legs, club road, dock.
  - **What is measured:** ground, building outlines, roof heights and tree positions (USGS lidar, Overture/OpenStreetMap; ODbL: **keep the credit in the map's menu text**). **From old photos and maps:** the lost buildings (Warden's House, Officers' Club, apartments, cottages, duplex), so their details are reconstructions. **Estimated:** window counts, room interiors, props. It is the real island, not a copy of any game's map.
  - Ported from the private Claude artifact "Alcatraz Island in 3D" (https://claude.ai/artifact/Gpz9zowTLS1JpTFnfJFDwq), which has day and dusk. The two are separate code now: a change to one doesn't change the other.
  - A `Builder` draws the buildings, and its boxes, beams and cylinders also become collision shapes. `b.poly`, `b.quad` and `b.tri` only draw, so **a new roof or floor made with them needs `addFloor()` too**.
  - Lighting comes from the sky picture, with one fixed shadow map drawn at load (`w.ownShadow`), so there is **no file to re-trace** after moving things. `w.nogi` turns off the passes that need a light grid, `w.grade` softens the film look, and the picture brightens indoors.
  - The gates are in `gates` at the bottom of the file; leaves are kept out of them.
  - Checks (serve `public/` on port 8123 first): `node tools/drone-sim/lap-alcatraz.js` walks a line through all 17 gates, then flies it through the game's own race timer. `node tools/drone-sim/solid-alcatraz.js` lists roofs and floors you can see but not hit (a few patches of 3 to 9 m² are normal).
- **Seven Wonders series (Jared, 2026-12-23):** he asked for the seven wonders as hyper-real, very high quality maps. Taken as the New Seven: Taj Mahal, Great Wall, Petra, Christ the Redeemer, Machu Picchu, Chichén Itzá, Colosseum. He chose Taj Mahal first, then asked for the rest the same day; all seven are built. On 2026-12-24 he asked for them to look as good as the Jungle temple, so all seven were redone on `lux.js`.
- **Wonders' finish (`lux.js`, 2026-12-25):** what the seven maps share.
  - `light()` sets the sun, haze and a second sharp shadow map that follows the drone (computers only). `bake()` works out bounced light in the browser from the collision shapes at load, so there is **no file to re-trace**. `fill` in a map's `begin` call is the least light shade gets: raise it if shade goes black.
  - `forest()` plants scanned trees (three levels of detail), `meadow()` grass that follows the drone, `town()` building fronts, `water()` rippled water, `bronze()` the ring gates. Plants use the jungle's pictures.
  - Stone has real depth: the blue channel of every `_n.jpg` in `wonders/` and `taj/` is height. `assets-relief.py` makes these files. A `+` after a scan's name in a map's `WK.load` list loads the 2048 px `_d2`/`_n2` pair on computers. **Running `assets-wonder.py` again overwrites the height**, so run `assets-relief.py` after it. `even: 1` in `stone()` is for smooth dressed stone.
  - Keep new trees off the racing line, then run the lap checks below. Checked only in software rendering, not on a real graphics card or phone.
- **Taj Mahal (`taj.js`):** sunrise, 19 gates, about 1.6 km, 5-inch drone. +x east, +z south (river at -z), y = metres above the garden, tomb at 0,0. Lap: great gate, long pool, through the mosque, along the river, up over the tomb and finial, in the south door and out the north (opened for the lap), through the guest house, back through the gate.
  - **No survey:** sizes are from published figures and memory; OpenStreetMap could not be reached. Details, interiors, surroundings and inlay patterns are invented or estimated. **The inlay bands are decoration, not real script** (the menu text says so).
  - `water()` adds a mirror view for the pools, on computers at the higher graphics levels only.
  - Textures and sky are CC0 scans from Poly Haven (`marble_01`, `red_sandstone_wall`, `red_sandstone_pavement`, `leafy_grass`, `qwantani_sunrise_puresky`).
  - `node tools/drone-sim/lap-taj.js` checks the lap (serve `public/` on 8123 first).
- **The other six wonders (2026-12-23):** built on `wonder.js` (`WK`: scanned stone, terrain material, sky, plants, walls with arch holes, solids that also collide). Media in `drone-sim-media/wonders/` (CC0 Poly Haven scans and skies, AWS terrain tile heights), made by `assets-wonder.py <work dir>`; `route-wall.py` finds the Great Wall's ridge line. No light grid to re-trace.
  - **Great Wall (`wall.js`)**, Mutianyu in autumn: real mountains; the wall follows the real ridge but its line is not surveyed. **Machu Picchu (`machu.js`)**: real mountains; buildings and terraces placed by eye. **Christ the Redeemer (`rio.js`)**: real mountains, bay and coast; summit sharpened by hand, statue hand-modelled, city blocks invented. **Chichén Itzá (`chichen.js`)**, **Petra (`petra.js`)** and **Colosseum (`rome.js`)**: flat or invented ground, laid out by eye from published sizes and memory; Petra's distances are shortened and carvings are simplified.
  - Each map's menu text says what is invented; keep it that way. OpenStreetMap was not used.
  - `node tools/drone-sim/lap-wonder.js <map>` walks a line through the gates, then flies it through the game's race timer (serve `public/` on 8123 first).
  - `node tools/drone-sim/drop.js <map>` spawns like a visitor and checks the drone rests on the ground you see (`idle` should match `p0`); on the Great Wall it also compares the walkway with its invisible floor all the way along. The lap checks never touch the ground, so run this too. `K.solid`'s last argument makes a sloped floor.
- **Jungle extras:** `assets2.py` makes the ground-cover pictures (`cover.webp`) and the 2048 px surfaces (`*2.jpg`, computers only; phones load the smaller ones).
- **Map votes (2026-12-21):** Jared saw eight concept pictures and picked jungle (first), workbench, steel mill, canyon village, ice cave wreck and broken cargo ship. The cargo ship became Shipbreaking beach. **Still to build: steel mill, canyon, ice cave.** Not picked: neon city, launch pad. The concept scenes are in `tools/drone-sim/concepts/` (`SC.mill`, `SC.canyon`, `SC.ice`, `SC.ship`; pictures only, no collisions).
- The 5-inch motors use published bench data. The two small drones, drag and propwash strength are estimates.
- **USB radio (Jared flies a RadioMaster Pocket):** read through the browser's Gamepad API in `game.js`, on a computer only. EdgeTX sends channels 1-8 as axes 0-7. Default order is AETR; TAER is recognised from where the throttle rests; anything else is set with Assign on the Controls tab. With several devices, the one that moved last flies. Unplugging pauses the sim. Safari hides a controller until a button is pressed (sticks don't count), so the Controls tab tells Safari users to use Chrome or Edge. Tested with emulated radios; Jared's Pocket was seen by the sim in the Claude window.
- **Reset button (2026-12-22):** the Controls tab has a Reset row with Assign, for any button or switch on the gamepad or radio. A radio starts on channel 5 (axis 4), the usual arm switch, and a flip either way resets; a gamepad starts on A. Saved per device in `S.resets` (`resetBind()`, `resetFlip()` in `game.js`). It calls the same `reset()` as the on-screen button and the R key. Tested with emulated devices only.
- **Restart button (Jared, 2026-12-29):** next to Reset on the flying screen, T on the keyboard (`again()` in `game.js`). It goes back to the start and clears the clock, laps, gates and gaps; best time stays. Reset still goes back to the last gate with the clock running. It has no gamepad or radio button.
- **Radio on an iPhone by audio cable (`ppm.js`, experimental, switched off by Jared 2026-12-22; set `LIVE.audio` to `true` in `game.js` to bring it back):** iOS hides USB and Bluetooth radios from web pages, so the sim can read the PPM signal from the radio's trainer (DSC) jack through the microphone input. It acts as one more gamepad in `choosePad()`. The cable needs an attenuator (suggested, unmeasured: radio signal through 100k and 1 µF in series to the mic contact, 2.2k from mic contact to ground). `node tools/drone-sim/ppm-test.js` checks the decoder on made-up signals. Not yet tried with a real cable. The artifact copy can't use the microphone; only the site can.
- **Graphics tab (Jared, 2026-12-22):** Auto (default), Ultra frame rate, Low, Medium, High, Super detailed, plus a frame rate counter. The levels are the `GFX` table in `game.js`; `LADDER` holds the steps Auto moves through. Auto drops a step when frames run late (under about 50 a second) and tries a step up after 8 calm seconds, without rebuilding the map in flight. It remembers its step per map (`fpv.auto.at.*`), and a computer that is slow even at the bottom gets the simple scenery next time (`fpv.auto.lite.*`); picking Auto again clears both. The other levels never change by themselves. For map code: `lite` is true for Ultra, Low and Medium (and Auto on phones), multiply plant draw distances by `REAL.U.dk.value`, and `w.fx` tells the finishing passes how much to do. Super detailed adds plants in `Field.thicken()` (no collisions), a 4096 shadow map and more samples.
- **Resolution (Jared, 2026-12-23):** a second picker on the Graphics tab, separate from the detail level: Auto (the level's `px` decides, as before) or 960 × 540 to 3840 × 2160 (`RES` and `resAt()` in `game.js`, saved as `S.res`; no 4K on phones). A fixed size draws that many pixels in total, fitted to the window's shape, so it is exact only in a 16:9 window. With a fixed size, Auto detail changes only effects and draw distance, and remembers its step per resolution (`@1080` on the end of the `fpv.auto.*` keys).
- Settings and best runs are saved in each visitor's browser (localStorage keys starting `fpv.`).

## Chess (/chess)

`/chess` is a two-player chess app styled like chess.com (own pieces, no chess.com assets), behind a password (Jared, 2026-12-30). Last card on `/simulators`; keep it at the bottom. Two modes: both players on one phone, or on two phones through a link or 6-character code.

- **Where it runs:** the Worker `chess` checks the password, serves the page and referees online games: one `Game` Durable Object per code checks every move and owns the clocks. Games are deleted 30 days after the last move (2 days if nobody joined).
- **Password:** the Worker's `PASSWORD` secret. **Never write it in this repo, which is public.** Change it in Cloudflare, Workers, `chess`, Settings, Variables and Secrets; that signs every device out. Ten wrong tries lock an address out for 15 minutes.
- **Source:** `workers/chess/`: `engine.js` (rules, shared by server and page), `worker.js`, `app.js`, `style.css`, `page.html`, `login.html`, `sw.txt` (offline cache). Never edit `public/chess-media/app.html`: it is built. It is stored without the rules, which the Worker adds after sign-in, so it doesn't play when opened directly.
- **To change it:** in `workers/chess/` run `npm install`, edit, `npm test` (checks the rules against chess.js and the server, about two minutes; it also builds). Changes to `app.js`, `style.css` or `page.html` go live with a push. Changes to `engine.js`, `worker.js`, `login.html` or `sw.txt` also need `dist/worker.js` uploaded: PUT `/accounts/{account}/workers/scripts/chess` as an ES module with bindings `GAMES` (durable_object_namespace, class `Game`) and `SITE` (service `claude-website-data`), `keep_bindings: ["secret_text"]`, and no `migrations` (v1 already made the class).
- Names, settings, the one-phone game and the list of online games are in each browser's localStorage, keys starting `pc.`. The random `pc.id` is what gives a phone its seat back.

## Study sets (/study)

`/study` is Jared's flashcard page (Flashcards, Learn multiple choice, timed Match). It has **no import or edit buttons on purpose**: only Jared adds sets, by giving them to Claude in a chat. Claude adds them to the repo and pushes to `main`.

- Sets live in `public/study-data/sets.json` as `{"sets":[{"id","title","cards":[{"id","t","d"}]}]}`. The page fetches it on load.
- Add a set: save the cards as a text file, one card per line, term TAB definition (Quizlet's Export, Copy text format), then run `python3 tools/add_study_set.py "Set title" cards.txt`. To add cards to an existing set: `--to <set-id>`. See all sets: `--list`. The script makes ids, so don't hand-edit ids: changing one resets visitors' progress for that card.
- From a screenshot or a pasted list, turn it into that text file first. Check the script's count against what Jared sent.
- Stars, Learn progress and Match best times are saved in each visitor's own browser (localStorage keys `study.prog.v1`, `study.star.v1`, `study.best.v1`), so they don't sync between devices.
- Anyone with the link can view the sets. The page has `noindex`; it's linked from `/tools` but has no homepage card.
- Links: `/study#<set-id>` opens a set, `/study#<set-id>/flash` (or `/learn`, `/match`) opens a mode.

## Equation sheets (/sheets)

`/sheets` lists Jared's equation sheets grouped by class. Like `/study`, it has no upload button: Jared sends a sheet to Claude, Claude adds it and pushes to `main`. `/study` and `/sheets` link to each other in their small label above the title.

- Add a sheet: `python3 tools/add_sheet.py "MAE 101 Statics" file.pdf "Midterm 1 sheet"`. The class is created if new (matched by name, case-insensitive). PDFs are copied as is; images are shrunk to 2400 px on the long side. List everything with `--list`.
- PDFs open in a new tab. Images open on their own page with an Open full size button.
- Each file must be under 25 MiB (Cloudflare's per-file limit; the script refuses bigger ones). Compress or split large PDFs.
- To remove a sheet, delete its file in `public/sheets/<class-id>/` and its entry in `sheets.json`.

## Course tracker (/courses)

`/courses` is Jared's own progress tracker for the UCLA Mechanical Engineering BS. It **opens on his transcript** (read-only, no mark buttons: like `/study`, only Jared changes it, by giving Claude his transcript) and shows what he is eligible to take next quarter, a quarter-by-quarter roadmap to the degree, eligible major field electives, and a GPA section (cumulative and per-term GPA, a what-if grade picker for courses in progress, and a target calculator). A **"Clear and enter your own" button** switches the page to "own" mode for any visitor: his transcript and the GPA section are hidden, each course gets Done / Taking now buttons, and the visitor can add technical breadth or other courses by name. Own-mode entries are saved only in that browser (localStorage `courses.v1`, mode in `courses.mode`, courses-per-quarter in `courses.perq`); "Show Jared's transcript" switches back. Nothing is stored on the server. The what-if grades live only in the page's memory.

- **His courses and grades:** `public/courses-data/mine.json`: `{updated, apUnits, credit:[{id,src}], terms:[{t:"26F", ip?:true, honors?:true, courses:[{id,u,g?,n?,cat?}]}]}`. `t` is year+quarter (25F = Fall 2025, 26W, 26S). Course `id` uses the schedule's names ("MECH&AE 101", "MATH 32A", "EC ENGR 100"). `g` is the letter grade (A+, A, A-, ..., F, or P). Terms with `ip:true` are in progress or already registered: a course there with a grade `g` counts as done and in the GPA (UCLA posts it before the term totals), a course without one is "in progress". `cat` ("ge", "breadth", "ethics", "other") plus `n` (title) are for courses that aren't in `mae.json`, like GE classes; they only count toward GPA and the "GE, breadth and other" list. `credit` is AP or transfer credit that satisfies a required course. The next-quarter planner starts the quarter after the latest term in this file.
- **Updating it:** when Jared sends a new transcript, edit `mine.json`: add or finish the terms, set grades, bump `updated`, push. Check the file's totals against the transcript (graded units 55 and 4.000 cumulative through Fall 2026; `honors` marks Dean's Honors List terms). Don't put his name or student ID in the file: the page and its data are public to anyone with the link (the page is `noindex`).
- **Data:** `public/courses-data/mae.json`: `courses` (id like "MECH&AE 103" or "MATH 31A" -> title `t`, units `u`, prereqs `pre`, usual terms `terms` as letters F/W/S, `""` = not offered in 2025-26), `required` (30 fixed courses), `groups` (4 choose-one groups: programming, thermo/heat transfer, basic lab, manufacturing), `electives` (39 eligible major field electives, need 2), `breadth` (need 3). `pre` is a list of clauses that must all hold; a clause is one course id or a list meaning "any of". Catalog year 2025-26 (UCLA Samueli catalog, seasoasa.ucla.edu `curric-25-26`).
- **Not exact:** non-MECH&AE prereqs and terms (MATH, PHYSICS, CHEM, EC ENGR, MAT SCI, COM SCI) are simplified and flagged `approx` ("check MyUCLA" chip). MECH&AE C156B and C171B are left out because their requisites weren't confirmed. EC ENGR 100 (Math 33A, MAE 82, Physics 1C) was checked against the catalog; MAT SCI 104 comes from the 2021-22 catalog. GE, ethics and writing are not tracked; technical breadth is only a counter of `cat:"breadth"` courses in `mine.json`. To change the data, edit `mae.json` (it was generated by a throwaway script from the catalog; hand edits are fine) and push.
- **What's offered:** the page fetches `/api/rooms` (the `ucla-rooms` Worker's schedule crawl) and reads each section label ("MECH&AE 103 Lec 1") to build the set of courses on that quarter's schedule. That set is used only for the quarter the crawl covers (`term`, e.g. 27W); other quarters use the catalog's usual terms. It is ignored if it holds under 200 courses. Courses with no room on the schedule would look missing.
- **Ranking:** score = 6 x length of the longest chain of remaining required courses it starts + 2 x courses it directly unlocks + a bonus for being offered in only one or two quarters. Courses in progress or already registered count as done when planning later quarters. The roadmap repeats this each quarter and fills leftover slots with electives and technical breadth.
- Default planning quarter is the quarter after the latest term in `mine.json` in his view, or the next quarter by calendar date in own mode (see `defaultTerm()` in the page). Update the catalog year in `mae.json` and the About text when a new catalog is adopted.

## UCLA dining (/dining and /api/dining)

`/dining` shows the main meat dishes at UCLA's dining halls today: De Neve, Bruin Plate, Epicuria at Covel, Feast at Rieber, plus only the special at Rendezvous and the daily special at Bruin Café. Jared also reads the same data in an iPhone Scriptable widget.

- The page is `public/dining.html` (style only). Its data comes from `/api/dining`, which is **not** in this repo: a separate Cloudflare Worker **`deneve-menu`** serves it through zone routes `jaredmellinger.com/api/dining*` and `jaredmellinger.com/api/deneve*`, plus the same two on `www.jaredmellinger.com`. Those routes are more specific than the site's `/*` routes, so they win; leave them alone. **Any new API route needs a www copy too**, or pages opened on www.jaredmellinger.com get a 404 for it.
- `deneve-menu` scrapes the dining.ucla.edu menu pages every hour (cron `7 * * * *`) and caches the result in KV namespace `deneve-menu`. It drops items with the vegetarian/vegan icon. When a configured station has no meat dish it falls back to that station's first two items, tagged `veg`.
- Which stations show is set in the `PLACES` list at the top of that Worker's code. De Neve: The Front Burner, The Kitchen, Harvest Kitchen (labelled Chicken/Pork), plus a "Ceviche" row that says whether a shrimp/ceviche dish is on any station. The Grill is left out on purpose. Rendezvous and Bruin Café keep only stations named like "special". Bruin Plate, Epicuria and Feast show every station's first meat dish until their stations get picked (menus were empty over winter break 2026).
- Breakfast, Lunch, Dinner and Late night tabs always show (Brunch only on days it's served). The page opens on the meal being served right now in UCLA time (breakfast 7–10, lunch 11–2, dinner 5–9, Late night 9–midnight) and on dinner between meals. The Scriptable widget uses the same rule.
- **Late night = food trucks only.** Jared doesn't want the halls' late-night menus, so the page skips them and its Late night tab lists which trucks are at Sproul and at Rieber for the 9 p.m.–midnight slot. The Worker reads them from the two tables (one `<h3>` per location) on https://dining.ucla.edu/meal-swipe-exchange/ and puts today's row in `trucks` in the feed. Debug at `https://deneve-menu.jaredmellinger00.workers.dev/?debug=trucks&key=…`.
- JSON shape: `{date, updated, places:{<id>:{id,name,special,meals:{<meal>:[{station,dish,veg?,watch?,missing?}]}}}, trucks:{date, lateTime, locations:{Sproul|Rieber:{posted, late:[names], slots:[{time,trucks}]}}}}`. `?hall=<id>` returns one place. Debug a hall's full parse at `https://deneve-menu.jaredmellinger00.workers.dev/?debug=<id>&key=…`. `?debug`, `?raw` and `?refresh` need `key=` matching the Worker's `KICK_KEY` secret (without it, debug and raw return 403 and refresh just returns the cached menu).

## UCLA dining crowds (/crowds and /api/crowds)

`/crowds` logs how full UCLA's dining halls are and shows: live % of capacity for every location, a "typical day" line chart for the chosen hall (Weekdays, Weekends or one weekday, 15-minute steps), people served per day (bars), a table comparing halls (avg inside while open, highest reading, people/day, share of dining traffic), and one day up close (busiest hour, time at or above 25/50/75%, longest such stretch). Hall, period, average stay and threshold are saved in localStorage `crowds.v1`.

- **Source:** Waitz's public UCLA feed `https://waitz.io/live/ucla` (Occuspace Wi-Fi/Bluetooth sensors; `people`, `capacity`, `isOpen` per location, ids like De Neve 78, Bruin Plate 77, Epicuria at Covel 88, Feast 100, Powell CLICC 104). The sensors count people inside right now, not entries, so "people served" = person-minutes / average stay (default 25 min, editable on the page). Capacities are Waitz's numbers, not necessarily fire code.
- **Worker `ucla-crowds`** (not deployed by pushes; `workers/ucla-crowds/worker.js` is the copy, keep it in sync). Cron `*/5 * * * *` polls the feed and writes to **D1 database `ucla-crowds`** (binding `DB`): `samples` (raw, open locations only, kept forever), `slots` (15-min buckets per LA day), `days` (person-minutes `pm`, samples `n`, `peak`, `peak_min` per LA day), `locs`, `meta` ('last' poll JSON, 'error' if the last poll failed). `INTERVAL` in the code must match the cron.
- Why 5 minutes: free plan allows 5 crons per account (now 4 used: deneve-menu, ucla-rooms x2, ucla-crowds) and 100,000 D1 rows written a day; 5-minute polls write about 20k rows/day while halls are open. Charts read the `days`/`slots` summaries, so a year of data stays far under the 5M rows-read/day limit. Raw samples grow about 1-1.5M rows a year (well under the 500 MB database cap).
- **API:** `/api/crowds` (latest poll + `days`, `?days=N` up to 400), `?day=YYYY-MM-DD` (15-min slots), `?pattern=1&weeks=N` (avg by weekday x slot, up to 26 weeks), `?csv=days`, `?csv=raw&day=…`, `?status=1&key=…` and `?init=1&key=…` (these two need the `KICK_KEY` secret). Responses are edge-cached 2 min (pattern 30 min). Debug at `https://ucla-crowds.jaredmellinger00.workers.dev/api/crowds?status=1&key=…`.
- To change the Worker: edit the copy, then PUT `/accounts/{account}/workers/scripts/ucla-crowds` as an ES module with a `d1` binding `DB` to database `ucla-crowds` (id d48fb2c9-b565-43ac-b153-acf3f52082fe). Logging started 2026-12-20 (winter break, most halls closed).

## UCLA open rooms (/rooms and /api/rooms)

`/rooms` lists UCLA classrooms with no class scheduled at a chosen time (now by default), how long each stays free, and filters for building (dropdown lists every building from the inventory and the schedule; quick buttons for Boelter and MS that can be combined and override the dropdown), size (seats), "free for at least", sort (free longest, building, biggest, smallest) and "Classrooms only" (every room in rooms.json: the 190 general-assignment rooms plus all Boelter and Math Sciences rooms with classes). Each room shows UCLA's photo; tapping it shows that day's schedule, seating and AV tags, a link to UCLA's room page and Apple Maps directions.

- **Two kinds of data.** Permanent room info lives in this repo as `public/rooms-data/rooms.json` (keyed "Building Room", e.g. "Boelter Hall 5249": `building, room, seats, kind` (Classroom / Seminar room / Auditorium, from the Registrar's Oct 2021 inventory), `type` (seating), `av`, `inputs`, `feat[]`, `img` (photo URL on dts.ucla.edu), `url` (UCLA's room page)). It only changes when someone edits it. The weekly class schedule is the only thing the Worker rebuilds each quarter.
- To change a room (new photo, seat count, a room UCLA added): edit `rooms.json` and push. To compare with UCLA's current classroom list, open `https://jaredmellinger.com/api/rooms?debug=dts&key=…` (UCLA calls Young Hall "WG Young" and writes "CS 24"; rooms.json uses the Registrar names). Photos are UCLA's and load from their site with a credit; if UCLA changes an image URL, update `img`.
- The page is `public/rooms.html`; all the free/busy math runs in the browser, joining the schedule to rooms.json by the building's first word plus room number. Schedule keys that hold two rooms ("Royce Hall 160 Boelter Hall 2444", "Boelter Hall 4283 Boelter Hall 4283") are split in `build()` and each room's classes merged into one entry. Jared only cares about Boelter and Math Sciences: every room in those two buildings that appears on the schedule is in rooms.json, the non-classroom ones as `kind: "Department room"` with `seats: null` and no photo (UCLA's DTS list has no page for them). When a new quarter's crawl shows a new Boelter or MS room, add it the same way. Quarter dates and holidays are in `TERMS` near the top of its script.
- Data comes from `/api/rooms`, served by the separate Worker **`ucla-rooms`** (not deployed by pushes to this repo; `workers/ucla-rooms/worker.js` is a copy, keep it in sync). It crawls the public Schedule of Classes (sa.ucla.edu/ro/Public/SOC): every subject, then course pages (CourseTitlesView for page 2+), then each course's sections (GetCourseSummary), then each lecture's discussions. Each section row gives days, time and room.
- **Crawls once per quarter.** The 1:13 am (09:13 UTC) cron checks `TERMS` in the Worker and starts a crawl when the next quarter (from 7 days before instruction) hasn't been built yet. The every-4-minutes cron works the queue 25 fetches at a time with one KV write per run, so a crawl takes about 2.5 days and at most 360 writes a day (free plan: 1,000 a day, and Cloudflare emails an alert at 50%). It ran every minute until 2026-12-21; the Winter 2027 crawl took about 930 runs. The last finished crawl stays live; a crawl with under 20 rooms is not published. **Add next year's quarters to `TERMS` in both the Worker and rooms.html each summer**; past the last row it stops crawling.
- Progress: `https://jaredmellinger.com/api/rooms?status=1`. Debugging, manual steps and restarts need `key=` matching the Worker's `KICK_KEY` secret (the same value is set on ucla-rooms, ucla-crowds and deneve-menu; Cloudflare can't show it, so if it's lost set a new one on all three under Settings, Variables and Secrets): `?kick=1&key=…` (add `&term=27S` to pick a quarter), `?step=1&key=…`, `?debug=dts&key=…`, `?debug=<SOC path>&parse=home|models|sections&key=…` or `&grep=text`.
- To change the Worker: edit `workers/ucla-rooms/worker.js`, then upload it with the Cloudflare API (PUT `/accounts/{account}/workers/scripts/ucla-rooms` as an ES module with bindings `ROOMS` = KV namespace `ucla-rooms` and `keep_bindings: ["secret_text"]` in the metadata, which keeps the `KICK_KEY` secret; the same goes for the other two Workers). GET `.../scripts/ucla-rooms/content/v2` returns the deployed source as multipart.
- JSON shape: `{term, built, crawlMinutes, requests, errors, rooms:{"Boelter Hall 5249":[[day 0-6, startMin, endMin, "COM SCI 35L Lec 1"],...]}}` (schedule only).

## Weld reference (/weld)

`/weld` (`public/weld.html`) is a single static page, browser-only, no data files: a weld symbol builder and library (AWS A2.4 basic and supplementary symbols drawn as SVG on a reference line, arrow side / other side / both) and the five joint types. Its header links to `/rods` and `/workmanship`.

- **Symbols:** the `S` array in the script. Each has a glyph path `g` drawn in arrow-side coordinates (y down from the reference line; other side is the same path flipped), example dimensions `dm`, and optional `mods`, `pre`, `arrowOnly`. The edge weld symbol is left out on purpose until its current A2.4 form is confirmed.
- The page has an About section; keep it accurate. Linked from `/tools` (label Shop), `noindex`.

## Rod finder (/rods)

`/rods` (`public/rods.html`) is its own static, browser-only page (split out of `/weld` on 2026-12-20 at Jared's request). Linked from `/tools` (label Shop) and the `/weld` header, `noindex`.

- **Rod finder:** the `R` array (filler `f`, process `p`, materials `m`, note `u`) and the material list `M`. ER wires show as TIG / MIG.
- **Shop inventory:** the `INV` array (`{f, size, p, brand, qty}`), empty at launch. Jared sends photos of the rods; read the AWS classification, diameter, brand and amount off each label, add rows, push. A rod is "In stock" in the finder when its `f` matches an `INV` row (case-insensitive), so use the exact classification (e.g. `E7018`, `ER70S-6`).
- Table cells carry `data-l` labels for the stacked phone layout.

## Welder workmanship (/workmanship)

`/workmanship` (`public/workmanship.html`) is a static, browser-only visual weld inspection reference, linked from `/tools` (label Shop) and from the `/weld` header. `noindex`.

- **Defects:** the `D` array in the script, 26 entries (the 24 conditions in the shipyard Welder's Visual Inspection Handbook, May 2013, plus edge-melt and sharp irregularities). Each has `g` (SVG drawing, viewBox 240x130, built with the `TEE`, `buttPlates`, `PLAN`, `lead`, `lbl`, `note` helpers), `d`, `why`, `cause`, `prev`, `fix`, `gauge`, `acc:{navy,aws,shop}` and `k` (knob directions for the chart: `up`, `dn`, `adj` or empty). Labels (`class="t"`) are hidden in the grid thumbnails and shown in the detail view. `#<id>` opens a defect.
- **Acceptance sources:** MIL-STD-271 / T9074-AS-GIB-010/271 has no acceptance criteria; Navy limits come from MIL-STD-2035 Section 4 via MIL-STD-1689 or S9074-AR-GIB-010/278. Only 2035 paragraphs that could be confirmed are quoted (cracks/burn-through/melt-through globules, 4.2.11 edge-melt, 4.2.13 roughness, 4.2.16 undercut as quoted in VT training material); everything else says to check the class. Don't fill those in from memory. AWS numbers are D1.1 Table 8.1 (static, nontubular) and the D1.1 profile and fit-up rules. If Jared gives the actual 2035 tables, update `acc.navy` and the checkers.
- Don't mention Mellinger Engineering anywhere on this page (Jared's request).
- **Checkers:** undercut, fillet convexity, undersized fillet, fillet porosity, all D1.1. Functions `uc`, `cx`, `us`, `po`.

## Fits and tolerances (/fits)

`/fits` (`public/fits.html`) is a static, browser-only ISO 286 limits and fits calculator, linked from `/tools` (label Shop, after Rod finder). `noindex`. Last size, unit and fit are saved in localStorage `fits.v1`; links like `/fits#25/H7-g6` or `/fits#1in/H7-p6` open a fit.

- **Input:** nominal size (mm or in; inches are converted to mm to pick the size range) and a code like `H7/g6`, `H7 g6`, `H7` or `g6`. Capital = hole, small = shaft.
- **Tables in the script:** `IT` (IT1-IT16 in µm, 13 main ranges to 500 mm), `DEV` (d, e, f, g, k, m, n, p by main range) and `SUB` (c, r, s, t, u by the 25 sub-ranges). Covered: holes C-H, JS, K, M, N, P-U; shafts c-h, js, k, m, n, p-u. Not covered: A, B, a, b, J, j, V-ZC, sizes over 500 mm, ANSI B4.1 inch classes (RC, LC, LT, LN, FN).
- **Explainer:** a `<details id="leg">` section, "What the letters and numbers mean", hidden until tapped (open state saved as `leg` in `fits.v1`). `legend()` draws every hole letter (C-U) and shaft letter (c-u) at the current size and grade (7 for holes, 6 for shafts if none typed) and highlights the typed ones, plus an IT5-IT12 table with µm, thou and `PROC` (typical process, a rough shop guide).
- **Hole rules:** A-H holes use EI = -es; K, M, N up to IT8 and P-U up to IT7 add Δ = IT(n) - IT(n-1) (Δ = 0 at 3 mm and under); M6 at 250-315 mm is -9 (ISO exception); N at 3 mm and under is ES -4. js/JS: ±IT/2, rounded down to even for odd IT7-IT11.
- Checked on 2026-12-20 against 29 printed table values (H7, g6, p6, s6, u6, K7, K8, M7, N7, N9, P7, S7, U7, c11, d9, n6, f7, H8, k6, js7, js9, F8, C11, G7, M6 at 300 mm, small sizes). Rerun a check like that after any edit to the tables.

## GD&T symbols (/gdt)

`/gdt` (`public/gdt.html`) is a static, browser-only GD&T reference (ASME Y14.5-2018), linked from `/tools` (label Shop, after Fits and tolerances). `noindex`. `/gdt#<id>` opens a symbol (`straight`, `flat`, `circ`, `cyl`, `pline`, `psurf`, `perp`, `ang`, `par`, `pos`, `conc`, `sym`, `crun`, `trun`). The builder's last frame is saved in localStorage `gdt.v1`.

- **Characteristics:** the `C` array, one entry per symbol: name, type, text character `u`, `what`, `zone`, `ref` (how to call it out), `chk` (inspection), `note`, example frames `ex`, and rules `r` (`d` datums no/req/opt, `dia` Ø allowed, `mc` Ⓜ/Ⓛ no/fos/yes, `dm` Ⓜ/Ⓛ on datums, `x` other modifiers allowed). Concentricity and symmetry are flagged `old` (removed in 2018, still ISO).
- **Builder:** `issues()` turns the rules into errors (✕) and tips; `reading()` writes the plain-English meaning; `bonusCalc()` does bonus tolerance and virtual condition at MMC/LMC. Frames are drawn as SVG by `frameSvg()`/`cellsOf()`; glyphs are paths in `G` (no GD&T font, since phones lack the characters).
- **Modifiers table:** the `MODS` array (drawn icon, name, meaning).
- The page has an About section; keep it accurate.

## Adding a new project

To add a project, make a new branch in the Claude-Website-Data repo. Copy an existing page like `public/amradio.html` to `public/yourproject.html` and rewrite the text. Put its photos in a new `public/yourproject-media/` folder and point the `<img>` tags at `/yourproject-media/photo.jpg`. Then add a card for it to the projects grid in `public/index.html`, copying one of the existing `<a class="card-link">` blocks.

Commit and push the branch, and Cloudflare gives you a preview link where you can check everything without touching the live site. When it looks right, merge the branch into `main` (or push straight to `main` for small edits). It goes live at jaredmellinger.com/yourproject in about a minute, and if anything breaks you can revert that commit on GitHub.

Keep everything in this one repo, with no more separate media repos or workers that patch pages, and keep each video under 25 MB because Cloudflare won't serve larger files.

Details that help:
- Update the new page's `<title>` and `<meta name="description">` too.
- Update the `og:` tags in its `<head>` as well, and add a 1200x630 `share-card.jpg` to its media folder for link previews.
- In the card, set `href="/yourproject"`, the cover image, the title, the one-line summary and the three stat chips (`<span class="s16">`). Cards appear in the order they're written in the HTML.
- Resize photos to about 1600px on the long side (JPEG) so pages load fast on phones.

## Checking your work

- After the push, wait about 90 seconds and load the live page in a browser (cache-bust with a query string). Look at it at phone width as well. Jared mostly checks the site on his iPhone.
- To confirm a deploy happened, look in Cloudflare → Workers → `claude-website-data` → Deployments (or call the API `GET /accounts/{account}/workers/scripts/claude-website-data/deployments`). A new deployment should appear within a minute or two of your push. The version doesn't record the commit message, so match it by time.
- Local preview, if a machine has Node: `npx wrangler dev` serves the site at http://localhost:8787.

## Change log

- 2026-12-30: `/metalwork`: added the homemade baseball bats (beech and maple), shown uncropped so the ends stay in frame.
- 2026-12-30: Added `/chess` (two-player chess, one phone or two, password) with its card at the bottom of `/simulators`, and the `chess` Worker behind it.
- 2026-12-29: Link previews: the homepage and the seven project pages have Open Graph tags. The picture is `public/share-card.jpg` for the homepage and `/gokart`, and `<project>-media/share-card.jpg` for the others (all 1200x630). Tools, simulators and About don't have them. If the picture changes, give the file a new name, because messaging apps cache it.
- 2026-12-29: `/drone-sim`: added a Restart button (T key) that starts the run over; Reset still returns to the last gate.
- 2026-12-29: Security pass: added `public/_headers`; Cloudflare now forces HTTPS (HSTS 30 days, TLS 1.2 minimum) with DNSSEC on; `KICK_KEY` is a secret and also locks `?refresh`, `?debug` and `?raw` on `deneve-menu` and `?status` and `?init` on `ucla-crowds`.
- 2026-12-25: `/drone-sim`: Great Wall: the floor now follows the slope of the walkway, so you no longer sink through it at the start.
- 2026-12-25: `/drone-sim`: all seven wonders redone to the Jungle temple's level: bounced light, sharper shadows, deep stone, scanned trees and grass.
- 2026-12-23: `/drone-sim`: added the other six wonders: Great Wall, Machu Picchu, Christ the Redeemer, Chichén Itzá, Petra and the Colosseum.
- 2026-12-23: `/drone-sim`: added the Taj Mahal at sunrise, the first of the seven wonders.
- 2026-12-23: `/drone-sim`: added Alcatraz, the whole island with its lost buildings put back.
- 2026-12-23: `/drone-sim`: pick a resolution (960 × 540 to 4K) on the Graphics tab, separate from the detail level.
- 2026-12-22: `/drone-sim`: Reset can be bound to any button or switch; on a radio it starts on the arm switch (channel 5).
- 2026-12-22: `/workmanship` is now titled "Welder workmanship" (page, `/tools` card, homepage chip); the address is unchanged.
- 2026-12-22: `/kart`: sim racing wheels, pedals and handbrakes work, with setup, and force feedback on some Logitech wheels.
- 2026-12-22: `/drone-sim`: added UCLA south campus, the engineering and science side of campus around the Court of Sciences.
- 2026-12-22: `/drone-sim`: added Boelter courtyard, UCLA's Boelter Hall built from lidar and photos.
- 2026-12-22: `/drone-sim`: added Shipbreaking beach, a cut-open cargo ship on a mudflat.
- 2026-12-22: `/drone-sim`: the 5-inch drone is now modelled on Jared's own freestyle quad.
- 2026-12-22: Added `/simulators` (drone sim, then go-kart sim) and put it in the nav on every page in place of About; phone header tightened (nav 14px, 12px gaps under 440px) so the longer word stays on one line. The name in the header now opens `/about` on every page.
- 2026-12-22: `/drone-sim`: added Battersea, the ruined power station by the Thames, with a dive down one of its chimneys.
- 2026-12-22: `/drone-sim`: added Night carnival, a night amusement park with moving rides, flown with the 65 mm whoop.
- 2026-12-22: `/drone-sim`: audio-cable radio input hidden for now; USB radios still work.
- 2026-12-22: `/drone-sim`: experimental radio input through the iPhone's microphone (audio cable from the trainer jack), on the Controls tab.
- 2026-12-22: `/drone-sim`: USB radios such as the RadioMaster Pocket work when plugged in, with setup steps on the Controls tab.
- 2026-12-21: `/drone-sim`: default field of view is now 135°.
- 2026-12-21: `/drone-sim`: only the Jungle temple and the 5-inch race drone are open for now, and it starts in Acro.
- 2026-12-21: `/kart`: on a keyboard, S slows down and Space drifts.
- 2026-12-22: `/drone-sim`: Jungle temple upgraded again: traced bounced light, real sun shafts, contact shadows, reflective water, motion blur, dense ground plants, overgrown pyramid, forest on the hills, aged copper rings.
- 2026-12-22: `/drone-sim`: Jungle temple rebuilt with photo-scanned stone, bark and plants, dawn mist, sun rays and film-style finishing.
- 2026-12-21: `/drone-sim`: Tuning tab is now Settings, with field of view first; the slider works on wide screens and previews the drone's view.
- 2026-12-21: `/drone-sim`: added two detailed maps, Jungle temple and Giant workbench.
- 2026-12-21: Added `/drone-sim` (FPV drone simulator, unlisted) and a line linking to it at the very end of `/drones`.
- 2026-12-21: Footer disclaimers: engineering and shop tools say "For reference only", UCLA tools say "Not affiliated with UCLA". New tools should get the matching line.
- 2026-12-21: `/gokart`: game picture now matches the onboard video's freeze frame. `/kart`: the dirt mounds slow you down; big tree added where the video has one.
- 2026-12-21: `/kart`: added Sonoma Raceway, the GT3 course at 42% scale.
- 2026-12-21: `/kart`: Quit button in the Pause menu, back to choosing a track.
- 2026-12-21: `/kart`: on phones the map and the lap box swapped places.
- 2026-12-21: `/kart`: the gas button takes touches over part of the map (looks the same).
- 2026-12-21: `/kart`: the tail slides out further in drifts, most of all in slow corners, and steering hard into the slide ends it.
- 2026-12-21: Added `tools/kart/`: the go-kart game's source, build script and test.
- 2026-12-21: `/kart`: the dirt brake only starts a drift from 75% pedal up.
- 2026-12-21: `/kart`: dirt brake slides the tail much more easily, and the gas holds the drift.
- 2026-12-21: `/kart`: more steering angle on the dirt track.
- 2026-12-21: `/kart`: rear-only brake on the dirt track, so braking in corners makes the kart drift.
- 2026-12-21: `/kart`: full screen button while driving, Home Screen icon and full-screen launch on iPhone.
- 2026-12-21: `/gokart`: added a screenshot and short description of the game; `/kart`: stronger bends on the dirt track, ghost kart remodelled from a photo.
- 2026-12-21: Added `/kart` (go-kart driving game, unlisted) and a sentence linking to it at the end of the Track section on `/gokart`.
- 2026-12-21: `/rooms`: added the 24 Boelter and Math Sciences department rooms with classes (8500, 7702, 4760, MS 2000, 7121, ...) to rooms.json so "Classrooms only" shows them; split schedule entries that name two rooms (Boelter 4283 showed twice and looked free when it wasn't).
- 2026-12-21: `/tools`: Open classrooms moved to third on the main grid, after Rod finder.
- 2026-12-21: `/tools`: Equation sheets moved up to the main grid, after Study sets.
- 2026-12-21: `/tools` main grid cut to ten picks; all other cards moved under a "More tools" card that expands.
- 2026-12-20: Added 6 more browser-only tools (/keys, /gauges, /belts, /taper, /fillet, /boltgroup) at the bottom of `/tools`.
- 2026-12-20: Added 9 more browser-only tools (/deadlines, /interp, /matrix, /section, /fatigue, /columns, /vibration, /cpk, /drawing) at the bottom of `/tools`.
- 2026-12-20: Added 10 more browser-only tools (/focus, /stackup, /springs, /shaft, /pipe, /circuits, /boltcircle, /thermal, /hardness, /heat) at the bottom of `/tools`, after the first batch.
- 2026-12-20: Added 14 browser-only tools (/prefixes, /movein, /quarter, /uncert, /units, /constants, /materials, /beam, /mohr, /gears, /pack, /threads, /feeds, /bend) with cards at the bottom of `/tools`.
- 2026-12-20: Added `/gdt` (GD&T symbols, frame builder, modifiers) and its card on `/tools` after Fits and tolerances.
- 2026-12-20: `/fits`: added the hideable "What the letters and numbers mean" chart and IT-grade table.
- 2026-12-20: Homepage: added a "Check out the tools" card linking to `/tools` as the last card in the projects grid (it always stays last).
- 2026-12-20: Added `/fits` (ISO 286 fits and tolerances calculator) and its card on `/tools` after Rod finder.
- 2026-12-20: `/tools` card order is now Weld workmanship, Rod finder, UCLA dining, Open classrooms, then the rest as before.
- 2026-12-20: Moved the rod finder and shop inventory from `/weld` to their own page `/rods`, with its own card on `/tools`.
- 2026-12-20: `/workmanship`: added Sharp irregularities as its own defect.
- 2026-12-20: Added `/workmanship` (visual weld defects with drawings, causes, fixes, acceptance limits, knob chart and D1.1 checkers), its card on `/tools` and a link from `/weld`.

- 2026-12-20: Added `/weld` (weld symbol reference, joint types, rod finder, shop rod inventory) and its card on `/tools`.

- 2026-12-20: Added `/crowds` (dining hall occupancy over time), its card on `/tools`, and the `ucla-crowds` Worker + D1 database behind `/api/crowds` (polls Waitz every 5 minutes).
- 2026-12-20: Added `/crunch` (exam/deadline load planner), `/grade` (grade calculator) and `/swipes` (meal swipe pace) with cards on `/tools`. Browser-only; quarter dates in `TERMS` on `crunch.html` and `swipes.html`.
- 2026-12-20: `/courses` opens on Jared's transcript but has a Clear button that lets any visitor enter their own courses (own mode, browser-only).
- 2026-12-20: `/courses` now shows Jared's own transcript (courses-data/mine.json, read-only) and has a GPA section (per-term GPA, what-if grades, target calculator).
- 2026-12-20: Added `/courses` (courses.html, courses-data/mae.json) and its card on `/tools`.

- 2026-12-20: Added www.jaredmellinger.com copies of the `/api/dining`, `/api/deneve` and `/api/rooms` routes (pages on www were getting 404 for their data).

- 2026-12-20: `/rooms` room info (seats, kind, seating, AV, photo, UCLA page) is now the permanent file `public/rooms-data/rooms.json` (replaces capacity.json); the `ucla-rooms` Worker now crawls only the schedule.

- 2026-12-20: `/rooms`: building dropdown lists every building (fills before the schedule loads); quick Boelter and MS buttons.

- 2026-12-20: Added `/rooms` (open classrooms) with building and size filters, sorting, UCLA room photos and details, its card on `/tools`, and the `ucla-rooms` Worker behind `/api/rooms` (crawls the Schedule of Classes once a quarter).

- 2026-12-20: `/dining` condensed to one line per hall (top 3 dishes, tap for stations), tabs Breakfast, Lunch, Dinner, LN (widget uses B, L, D, LN), dropped the "UCLA dining" eyebrow.
- 2026-12-20: `/tools`: UCLA dining first; descriptions collapse to one line and expand on tap.
- 2026-12-20: Header nav no longer overflows on phones (nav `flex-shrink:0`, 18px gap under 440px wide, on every page and onewheel.css). Removed the duplicate "Tools" eyebrow on /tools.
- 2026-12-20: `/dining` Late night tab now lists the food trucks at Sproul and Rieber instead of hall menus.
- 2026-12-20: Added "About" sections (features and design decisions) to the bottom of `/study`, `/sheets` and `/dining`.
- 2026-12-20: `/dining` now opens on the current meal period, or dinner between meals.
- 2026-12-20: Added a Tools tab to the nav on every page and `/tools` (tools.html) linking Study sets, Equation sheets and UCLA dining.
- 2026-12-20: Added `/dining` (dining.html), styled like `/sheets`, reading `/api/dining` from the separate `deneve-menu` Worker.
- 2026-12-20: Added `/sheets` (sheets.html, sheets-data/sheets.json, sheets/, tools/add_sheet.py) and a link to it from `/study`.
- 2026-12-20: Added `/study` (study.html, study-data/sets.json, tools/add_study_set.py). Not linked from the nav.
- 2026-12-17: Added the driveshaft spline torque test page (`/spline`, media in `public/spline-media/`) and its homepage card after FPV drones.
- 2026-12-17: Reduced the top padding under the header from 56px to 24px on all pages (commit "Tighten space under the header"). Added this file.
