# Page map

Every page and folder, with its address.

```
public/
  index.html        /           Homepage: hero line + grid of project cards
  about.html        /about      About page (has the LinkedIn link; opened by tapping Jared's name in the header of every page; not in the nav since 2026-12-22)
  simulators.html   /simulators Simulators: cards for the drone sim, the go-kart game, then chess last (in the nav)
  gokart.html       /gokart     Electric go-kart (Sur-Ron powertrain, drift videos)
  kart.html         /kart       Go-kart driving game (noindex; linked from /simulators and the end of the Track section on /gokart)
  kart-media/                   three.js 0.160.0, used by /kart
  baja.html         /baja       Destructive gearbox testing rig for UCLA Baja
  css/                          Shared styles: site.css (every page), tool.css (tools), calc.css (calculators), project.css (projects)
  js/tool.js                    Shared helpers for the calculators
  js/ucla-terms.js              UCLA quarter dates for /crunch, /swipes, /quarter and /rooms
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
  crowds.html       /crowds     UCLA dining hall and gym occupancy: live, typical day, people per day, halls compared (linked from /tools, noindex)
  rooms.html        /rooms      UCLA classrooms free right now (linked from /tools, noindex)
  courses.html      /courses    Course tracker: UCLA MechE requirements, what to take next, roadmap (linked from /tools, noindex)
  courses-data/mae.json         Requirements, prerequisites and usual terms for /courses (see docs/campus-tools.md)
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
                    Dec 20 batches of engineering and campus tools (see docs/engineering-tools.md), all browser-only, noindex
  rooms-data/rooms.json         Permanent room info for /rooms: 190 general-assignment classrooms plus 24 Boelter/MS department rooms (building, seats, kind, seating, AV, photo, UCLA page)
  _headers                      Security headers Cloudflare adds to every page (not to /api/*)
  404.html                      Shown for any URL that doesn't exist
  <project>-media/              Photos/videos for that project page
tools/site.py                   Writes the nav into every page, and checks the site before a push (not served)
tools/add_study_set.py          Adds a study set to public/study-data/sets.json (not served)
tools/add_sheet.py              Adds an equation sheet to /sheets (not served)
tools/kart/                     Source of the go-kart game (index.html), tosite.py (builds public/kart.html) check.py and wheel-check.js (not served)
tools/drone-sim/                Source of the drone simulator and build.py, which builds public/drone-sim.html (not served)
workers/deneve-menu/worker.js   Copy of the separate deneve-menu Worker behind /api/dining (not served, not auto-deployed)
workers/ucla-crowds/worker.js   Copy of the separate ucla-crowds Worker behind /api/crowds (not served, not auto-deployed)
workers/ucla-rooms/worker.js    Copy of the separate ucla-rooms Worker behind /api/rooms (not served, not auto-deployed)
workers/chess/                  Source, build and tests for the chess game behind /chess (see workers/chess/CLAUDE.md)
wrangler.jsonc                  Cloudflare deploy settings (read its comments)
README.md                       Human-readable version of these notes
```

Pages are served without `.html` (`public/gokart.html` is `/gokart`, and `/gokart.html` redirects there). This comes from `html_handling: auto-trailing-slash` in `wrangler.jsonc`.
