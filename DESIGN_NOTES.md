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
- **Motion:** see "Motion pass" below (Nov 30). Charts never animate; everything is off under `prefers-reduced-motion`.

## Q2 chart 1 (Sami): port notes
- Encoding and logic unchanged from the notebook cell. Restyled for the dark surface: dot ring is the surface colour instead of white, Hard line is near-white or the person's colour, ticks print as integers.
- The person selector moved to the global "Whose Wrapped?" control.
- Fix: when a person's easy line sits just above the matched hard point (e.g. Sami: 4.3 vs 4.1), the peak callout moves below the dot to avoid a collision.
- On narrow screens the x-axis end labels shorten to "Calmer" and "More intense", and the right margin shrinks.
- Title rewrite verified: Sami shows the drop; Sneegha, Ishika, Tausif and Manavpreet get the "didn't clearly cut focus" title, matching the per-person analysis.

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

## Dashboard page (src/dashboard.md, src/components/dashboard.js)
- Inspired by the prof's WEST example (coordinated views, linked highlighting). The story is unchanged; the dashboard is a second page linked from the top bar and the closing screen.
- **Simplified on purpose.** A first version (filter rail, generated headline, KPI strip, chips, tabs, Top Tracks, Shuffle) was too busy. It now has three parts: a short intro to the data, one sticky filter bar, and one row per research question with that question's two charts side by side. The row pairs share dimensions, so linked hover is visible without scrolling.
- **Only the team's own charts**, a size down, with methodology footnotes folded into "How to read this".
- **Coordinated filtering:** Whose Wrapped?, task difficulty, lyrics and activity in the bar; genre and energy level by clicking inside the question 3 and 4 charts (shown as removable chips). Each chart gets rows filtered by everything except what it compares (rings skip activity + lyrics, mosaic skips task + lyrics, mismatch skips task, contour skips genre, demand skips task + genre, faces skip energy, grooves skip person + energy).
- **Dashboard mode in the charts** (`lock: true`, opt-in; the story never passes it) hides controls that repeat a dashboard filter and follows the dashboard instead (activity passes through so chart titles name it). Chart-specific controls stay. Genre and energy picks report back through `onGenre` / `onEnergy`; person picks go through `choosePerson()` and a hidden `#whose` select.
- **Linked hover:** charts tag marks with what they stand for (`data-link`, built with `linkKey()` in theme.js): rings and mosaics by lyrics, mosaics and mismatch lines and demand marks by task, contour and demand by genre, faces and grooves by energy, face rows and groove chips by person. The filter buttons are tagged too. Hovering or focusing a tagged mark dims non-matching marks in the same dimension across every chart. One delegated listener on the page; the innermost tagged mark decides. The tags do nothing on the story page.
- If a filter mix leaves a chart unable to draw, its panel says so instead of breaking the page.

## Dashboard layout: many charts on one screen (Nov 29)
- **Problem:** one row per question showed about two charts per screen, so comparing question 1 with question 4 meant scrolling the whole page.
- **Measured first.** Rendered at a column width (~310px) with their side panels hidden, the charts are still 400–800px tall (the rings ~1,200px), so a plain 4-column grid doesn't fit them on one screen.
- **Layout switch** above the charts (kept out of the sticky bar so the bar stays one line), remembered per browser:
  - *4 per screen* (default): one column per question, colour-coded top rule, both charts stacked. The cards are as tall as the screen under the sticky bar, so a row of four (all the "A" charts, then all the "B" charts) fits on one screen. On a 1536×864 screen five charts draw at full size and the rest at 0.5–0.8.
  - *All 8:* two rows of cards, so all eight fit on one screen as live miniatures (0.3–0.7 scale): good for shapes and patterns at a glance.
  - *Detail:* the previous layout (one row per question, two charts side by side).
  - Phones (under 720px) always get one full-size column and no switch.
- **Overview cards** show the chart's own finding title at full size and a live miniature underneath, scaled to fit (`fitCard`). A chart much taller than wide is also tried at twice the width (its wide layout) and the better fit is kept. Within 5% of full size it draws at full size for crisp text. Controls, side/detail panels, the person row, the genre ranking and footnotes are hidden in miniatures: they repeat the filter bar or wait for Expand. A MutationObserver refits a card when a chart redraws itself.
- **Pin to compare:** any chart (up to 3) moves into a Compare strip above the grid at full size, side by side; its slot shows a dashed "pinned in Compare" stub. Pinning a fourth replaces the oldest. Pins persist per browser and are not cleared by Reset (Reset is for filters).
- **Expand:** opens the chart full size (up to 1100px) in a modal `<dialog>` with every control and note. Clicking a genre or an energy level inside it still filters the page (the dialog redraws on each render). Esc or the backdrop closes it, and focus returns to the Expand button.
- Filters, linked hover and click-to-filter work the same in all three layouts, in Compare and in Expand.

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
