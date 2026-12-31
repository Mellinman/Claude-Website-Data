# Shop references

Notes for /weld, /rods, /workmanship, /fits and /gdt. Read only the section for the page you are changing.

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
