# Change log

Newest first. Add a line here for every change visitors would notice.

- 2026-12-31: `/gokart`: added the frame refinish to Chassis, drivetrain & handling, with two photos (paint ground off and welded, then painted blue).
- 2026-12-31: `/crowds`: added gyms (Wooden Center, Bruin Fitness Center, Kinross): latest staff count per zone, a typical day by the hour, and a CSV download.
- 2026-12-31: No visible change: shared styles and scripts moved to `public/css/` and `public/js/`, nav and checks in `tools/site.py`, CLAUDE.md split into `docs/` and per-folder notes.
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
