# Focus Wrapped: design notes

Running log of design and implementation decisions, for the final report.

## Stack and deployment
- **Observable Framework 1.13** (static site, Plot/D3/Inputs built in). Course-sanctioned tool.
- **GitHub Pages via GitHub Actions** (`.github/workflows/deploy.yml`, from the Framework docs). Deploys on every push to `main`. Relative links mean no base-path config is needed for the `/Focus-wrapped/` subpath.
- Deployed a placeholder page first (Fri Nov 28) to remove deployment risk before building.
- Sidebar, pager, TOC and default footer turned off: the dashboard is one scrolling story, not a docs site.

## Data pipeline
- `src/data/clean.js` is the single source of definitions. The Framework data loader `src/data/music.json.js` and the analysis script `analysis/analyze.js` both import it, so the numbers in this log and on the page come from the same code.
- Columns renamed to camelCase (`name, song, activity, genre, lyrics, energy, wanted, need, fit, focus, time, completion, difficulty, moodBefore, moodAfter, familiarity`); `title`/`artist` split on " - ", " – " or " — ".
- Derived: `mismatch = clamp(energy − wanted, −3, 3)`, `task` = Easy (need 1–2) / Medium (3) / Hard (4–5), `load = need + energy` (2–10), `exercise` flag.
- Rows with any rating outside 1–5 are dropped. The file has 1,231 rows (Manavpreet 201, not 200), and none were dropped.

## Data caveats found (Nov 28 analysis; outputs in `analysis/`)
- **Manavpreet looks templated.** Studying: 2 distinct rating combos across 32 rows, one (3,2,5,4,3) = 91%. Exercising: 88% one combo. Socializing: 1 combo. 100% lyrics. Every headline below was rechecked without Manavpreet and holds (output-no-manavpreet.txt).
- **Exercise excluded from hard-task analysis.** Tausif rated exercise as need 4.19 on average; workouts are physical, not cognitive focus.
- **Lyrics confounded with person.** Instrumental rows: Sneegha 170, Ishika 56, Sami 54, Tausif 13, Manavpreet 0. Q1 therefore uses within-person comparisons.
- **Several findings lean on Sami's data** (see Q2 and Q3). Sami's hard-task ratings are the most polarized in the team.
- Self-reported, same-moment ratings: association only. No silent baseline.

## Portfolio audit (samimuntakim.com Wrapped section)
- Source: `MyPortfolio/src/components/Wrapped.tsx` + `Wrapped.css` (React 18, Vite, Tailwind). Slide index state, segmented clickable progress bars, prev/next arrows, 400 ms fade/scale/blur swap, 0.8 s `fadeInScale` entry with `cubic-bezier(0.16,1,0.3,1)`, per-slide gradient wash on `#121212`/black, indigo `#6366f1` accent, 900-weight headlines at −0.04em / 0.95 line height.
- **Kept:** segmented progress bar (now driven by scroll position, still clickable), one idea per screen, the fadeInScale reveal (only for chapter openers), heavy display type with the same tracking and leading, `#121212` surface, `#b3b3b3` secondary text, indigo as Sami's colour and the intro field.
- **Changed:** gradient washes became flat colour fields (closer to real Wrapped colour blocking, and gradients were on the rejected list). The single indigo accent became one field per chapter. Uppercase tracked labels, the grain overlay (an external image URL), blob glows, rounded shadowed cards and emoji were dropped.
- **Plain JS, not React:** the slide logic is ~30 lines of state, Plot returns plain page elements, and Framework's reactivity (`Generators.input`, `resize`) already handles re-rendering. React would add a runtime and JSX for no gain.
- **Scroll, not slide index:** a scrolling page stays linkable, keyboard-scrollable and printable, and charts taller than a phone screen still work. Scroll snapping (`proximity`) is desktop-only.

## Design system
- **Colours.** Chart surface `#121212`, ink `#fff`, secondary `#b3b3b3`, faint `#8a8f98`, grid `#2a2a2a`.
- **Chapter fields:** intro indigo `#5b5ef0` with white text (4.9:1), Q1 coral `#ff5a4e` with ink (6.1:1), Q2 cobalt `#2747c9` with white (7.4:1), Q3 saffron `#ffb000` with ink (10.2:1), Q4 pink `#ff8fc7` with ink (8.9:1). Contrast was computed with a script, not judged by eye.
- **Person colours** (identity, the same in every chart): Ishika `#9c5420`, Sneegha `#1a8cbd`, Sami `#7a52bd`, Tausif `#a8902a`, Manavpreet `#d24080`. Checked with the dataviz palette validator on `#121212`, all pairs: lightness band pass, CVD ΔE ≥ 8.4, normal-vision ΔE ≥ 15.9, contrast ≥ 3:1. The first attempt (Okabe-Ito-style orange/sky/indigo/yellow/pink) failed: the sky–indigo pair was ΔE 11.7 and the lightness was too high for a dark surface. Orange vs gold kept failing under deuteranopia until orange became a darker rust.
- **Task type:** Easy `#8a8f98` grey (recessive), Hard `#f2f2f2` near-white. When a person is selected, Hard takes that person's colour, which is how "Whose Wrapped?" re-colours the story.
- **Closing cards** pick white or ink text per card, whichever has more contrast.
- **Type:** Figtree 800/900 for display (a free geometric face close to the portfolio's intended Circular), Inter for body and charts (what the portfolio actually renders).
- **Motion:** see "Motion pass" below (Nov 30). Story charts never animate. Dashboard charts animate on filter changes only (Dec 1, `src/team-dashboard/motion.js`): marks matched by `data-motion-key` tween from old to new values (dots glide, radar morphs, vinyl segments and rings sweep, numbers count, changed cells flip), and the energy-match Plot redraws. Everything is off under `prefers-reduced-motion`.

## Q2 chart 1 (Sami) (updated Dec 1)
- One chart, `energyMatch(rows, {width})` in `src/components/energyMatch.js`, used in both places: the story's Q2 chart 1 slot (via `energyMismatch.js`, which applies "Whose Wrapped?" and adds the credit line) and the dashboard's "Focus by energy match" panel (fed the fully filtered rows).
- Two parts: a stacked bar of lower / matched / higher energy than wanted (hard-task songs when there are at least 10), then mean focus by energy match for easy and hard tasks, with the focus lost after "matched" shaded. Averages from fewer than 3 songs are hidden; exercise is left out unless it is the only activity selected.
- The dashboard panel no longer has click-to-filter on gap or demand (the new chart has no clickable marks).

## Q1 chart 1 and Q2 chart 2 (Sneegha): port notes
- Source: Sneegha's notebook `@sneegha-mr/group-11-sneeghas-visuals` (v56). Design kept: activity rings (outer = no lyrics, inner = with lyrics, centre = gap, sorted by focus needed, outcome switch) and mood journey + energy check (activity pills, most common start/end mood, wanted vs played energy track).
- Both now read the shared cleaned rows and follow the global "Whose Wrapped?" selector; her per-chart Listener dropdowns were removed.
- **Rings, Everyone view:** lyrics are confounded with person, so only people who logged both kinds (Ishika, Sneegha, Sami, Tausif) are included, and each rating is centred on that person's own average. Result: Studying gap −1.5 (95% CI −1.8 to −1.2); r = −0.92 between focus needed and the lyrics effect across 6 activities (Exercise excluded from r, team decision).
- **Rings verdicts** ("lyrics worse/better") now need a 95% CI on the gap that excludes zero; otherwise "about the same" (under her threshold) or "no clear gap". Groups under MIN_N are hidden.
- **Colours:** her lyrics orange `#e76624` / no-lyrics blue `#338ced` passed the validator on `#121212` (CVD ΔE 27.5) and were kept. Her wanted/played pair (`#9ad1ff`/`#f2a93b`) failed the lightness band and chroma floor, so it became `#4c95e8`/`#c4841a` (CVD ΔE 26.4). Values and labels are in text tokens, with coloured dots carrying identity.
- **Mood chart:** her emoji faces are kept (in the faces, headline and the ✅ chip), with the mood word under each face. Wanted and played energy show 95% CI bars and a tooltip. Her notebook computed focus for songs 2+ steps off the wanted energy but didn't show it; it now sits next to the "within 1 step" chip (Studying, everyone: 3.8 vs 2.2).
- Both charts are width-responsive (rings reflow from one row of 7 to rows of 2 on phones) and keyboard-focusable for tooltips.

## Q1 chart 2 and Q4 chart 2 (Tausif): port notes
- Source: Tausif's notebook `d/9555afe18bee19f0`. Design kept: "Words on. Focus off?" (10×10 outcome mosaics per focus-required level, with vs without lyrics, outcome highlight, detail panel) and "Find your groove" (two records, familiar vs less familiar songs, five energy grooves split into distracted / no effect / helped, tipping-point ring, tonearm, person row, detail panel).
- **Outcome colours:** his pink/grey/green (`#f5a4d0`/`#808080`/`#b5ed78`) failed the lightness band on `#121212`. Re-stepped to `#c95f8f`/`#6b6b6b`/`#6aa33a` (validator: all pass, CVD ΔE 10.9, normal ΔE 27.7). They live in `theme.js` as `OUTCOME_COLOR` and Ishika's faces use the same "distracted" fill.
- **Mosaic, Everyone view:** only people who logged both kinds of song (drops Manavpreet), Exercise left out, and the hard-task gap (focus required 4–5) gets a 95% CI. It's checked within person: lyrics distracted more on hard tasks for all four people (pooled 47% vs 6%; easy tasks 7% vs 13%, no clear gap). Mosaics under MIN_N are greyed. On phones each level becomes a row (no sideways scroll).
- **Grooves:** his listener tabs now set the global "Whose Wrapped?" selector (`choosePerson()` in `theme.js`). Activity dropdown dropped; the default focus-required filter is Hard (4–5, no Exercise) to match chapter 4 and chart 1. Arcs are drawn with `d3.arc` and small gaps between segments. The tonearm doesn't animate (one motion moment rule); uppercase "FOCUS VINYL" label text removed. Headline skips Manavpreet.

## Q3 chart 1 and Q4 chart 1 (Ishika): port notes
- Source: Ishika's notebook `@ishikaghosh04/ishika-ghosh-viz` (v26). Design kept: "Focus contour" (genres around a circle, distance = average rating, nested contour lines, top genre marked, ranking with song lists) and "Where does focus drop?" (five faces by song energy that fill and frown as median focus falls, drop endpoints outlined, songs on click).
- **Contour:** rating dropdown became a Focus / Fit switch; radius fixed to 1–5 instead of the data extent; genres under 10 songs are skipped and their labels faint (her gaps broke the shape into fragments and hid lone genres such as Hip-hop when both neighbours were thin); her orange-gold-teal gradient became plain ink (gradients are on the rejected list); top genre in the accent `#ffb000`. "Highest/lowest" in the title needs the two genres' 95% CIs to separate. Tooltip names each genre's top contributor because genre is linked to person.
- **Faces, Everyone view:** one row per person (small multiples), since a drop point is personal. Activity and lyrics dropdowns became Task (Hard tasks / Studying / All) and Lyrics switches. Drop endpoints need MIN_N songs (her notebook used 2); faces under MIN_N are greyed. Result: on hard tasks only Sami's focus drops (energy 3 → 4); headline skips Manavpreet.

## Q3 chart 2 (Manavpreet): port notes
- Source: Manavpreet's notebook `@manavpreet-singh/untitled/2` (v11). Design kept: "Genre and task demand" dumbbells (one row per genre, easy-task dot vs hard-task diamond joined by a line, session / listener counts on the right, hollow marks for thin groups, listener vs session weighting, sort order, selected genre's raw 1–5 rating mix underneath).
- His notebook embedded a 649-row snapshot with anonymised listeners; the port reads the shared cleaned rows (all 1,231). His Listener dropdown became the global "Whose Wrapped?" selector, Activity became pills, Minimum-sessions became the house rule (under MIN_N hidden, under 10 or one person hollow).
- Teal/orange became the EASY/HARD tokens (Hard takes the person's colour). Exercise is left out of hard tasks. Per-song means get 95% CI bars; per-listener weighting shows none (2–5 listeners). Rating-mix bars use a grey ramp, 1 dark to 5 light. Row height raised so neighbouring value labels don't collide.
- Headline compares the top and bottom well-sampled genres on hard tasks and needs their CIs to separate; it skips Manavpreet's rows. Everyone: Classical 4.7 vs Hip-hop 1.7 on hard tasks; easy-task genres sit within 0.9 (this uses n ≥ 10 and ≥ 2 people, so it's wider than the chapter lede's 3.4–3.9, which used a different cut).

## Placeholder slots
All eight slots are filled. `src/components/charts.js` is the registry; an emptied slot falls back to a dashed placeholder. CONTRIBUTING.md is the plug-in contract.

## Dashboard page (src/dashboard.md, src/team-dashboard/) (Dec 1)
- Replaced our own dashboard (src/components/dashboard.js, src/dashboard.css) with the group's version from ishikaghosh04/CPSC-482-Final-Project--Data-Viz, ported from Vite to Framework.
- Same route (`./dashboard`), so the story's top-bar link and closing CTA still point at it.
- Chart files in `src/team-dashboard/charts/` are copied unchanged. `main.js` lost the `import.meta.glob` (static imports now) and became `mount(root, rows)`; `load.js` became `parseRows(text)` and reads our cleaned `data/music.tsv` instead of the repo's `music.txt` (same rows, but ours has the quoting and encoding fixes).
- The page sets `style: team-dashboard/style.css` in its front matter, so this page's CSS replaces the story stylesheet here only. That file keeps the group's layout and chart classes but uses the story's look: #121212 surface, Figtree/Inter, the story top bar, a flat colour-field hero like the chapter openers (intro blue, then the picked listener's PERSON_COLOR), white pill buttons, and the story's demand (EASY/HARD) and outcome colours. The per-listener purple-hue glow and drifting waves were dropped.
- Three hard-coded colours in focusDrop.js / focusVinyl.js now use CSS variables (`--bad`, `--accent`, `--surface`) so they follow the theme.
- The `lock` / `onGenre` / `onEnergy` dashboard-mode options in `src/components/*` and the linked-hover helpers in `theme.js` came from the old dashboard and are no longer used by any page.

## Story structure: questions, then charts, then answers (Nov 30)
- **Problem:** each chapter opened with its finding, the numbers were typed into the page (still 1,231 songs after the data grew to 1,281), and the story never said what we collected or what we asked.
- **Order now:** intro → how we collected the data (the fields and the five 1–5 ratings) → the dataset (totals, top activities and genres, one row per listener) → the four research questions in full → for each question: an opener with the question and how we tested it, the two charts, then a written answer → a summary of all four answers → personal cards → caveats.
- **No extra charts.** The eight team charts are the evidence. The answer screens are text only and name the charts they summarise, so the story can't be confused with the charts.
- **Numbers are computed, not typed:** `src/components/discoveries.js` works them out from the shared rows and follows "Whose Wrapped?". It uses the same rules as the charts: Exercise left out of task comparisons, a gap claimed only when its 95% CI excludes zero, MIN_N, lyrics compared within each person (centred on their own average in the Everyone view), genres need n ≥ 10 and ≥ 2 people, and Manavpreet left out of thresholds.
- **Data cache:** the Framework loader cache doesn't watch `music.tsv`. After editing the TSV, run `npm run clean` before previewing.
- Framework's default 1440px body cap is removed so the colour fields reach the screen edges on wide monitors.

## Motion pass (Nov 30)
- **Goal:** more of the Wrapped feel without adding any graphics that could be mistaken for the eight charts.
- **Screen entrances:** each text screen and colour field plays once when its top quarter is in view. Headlines rise word by word from behind a mask, then the rest follows in order (80 ms stagger). The answer headline lands with a slight overshoot. Picking a new person in "Whose Wrapped?" replays the entrance for the redrawn screens.
- **Numbers:** the dataset totals count up from zero. The real value is in the markup and a timer restores it, so a paused tab never shows a wrong number.
- **Decoration, not data:** two flat shapes drift behind the intro title; a strip of the most logged activities and genres scrolls along the bottom of the intro; each chapter opener and answer screen has its question number as a huge outlined numeral that slides up and drifts slowly. The closing cards deal in with alternating tilts.
- **Easing** is the portfolio's `cubic-bezier(0.16, 1, 0.3, 1)`, plus `cubic-bezier(0.34, 1.56, 0.64, 1)` for the overshoot.
- Code: `prepare()` and `countUp()` in `story.js` (word splitting, stagger order, counters, replay via a MutationObserver); the CSS sits under "motion" in `style.css`.

## Dashboard branch reconciliation (Dec 1)
- Retained the current team dashboard in `src/team-dashboard/`, its coordinated filters, animations, chart credits and story links. Removed the superseded dashboard renderer and stylesheet instead of restoring a second implementation.
- Preserved the responsive closing-card layout from the dashboard-refresh branch: three plus two cards at desktop sizes, five across on wide screens, two columns on tablets and one on phones.
- The earlier dashboard-refresh commits remain in Git history; their summaries, comparison controls and layout modes describe that earlier implementation, not the replacement team dashboard.
- Retained the updated story structure and computed findings from main. No dataset values or chart analysis definitions were changed during conflict resolution.
