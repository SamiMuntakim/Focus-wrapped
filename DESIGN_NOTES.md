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
- **Motion:** one moment, the chapter-opener reveal. It's disabled under `prefers-reduced-motion`.

## Q2 chart 1 (Sami): port notes
- Encoding and logic unchanged from the notebook cell. Restyled for the dark surface: dot ring is the surface colour instead of white, Hard line is near-white or the person's colour, ticks print as integers.
- The person selector moved to the global "Whose Wrapped?" control.
- Fix: when a person's easy line sits just above the matched hard point (e.g. Sami: 4.3 vs 4.1), the peak callout moves below the dot to avoid a collision.
- On narrow screens the x-axis end labels shorten to "Calmer" and "More intense", and the right margin shrinks.
- Title rewrite verified: Sami shows the drop; Sneegha, Ishika, Tausif and Manavpreet get the "didn't clearly cut focus" title, matching the per-person analysis.

## Placeholder slots
Seven of the eight charts come from teammates. Each slot renders a dashed placeholder showing the question, a suggested angle and the analysis numbers, so the story reads end to end now. `src/components/charts.js` is the registry; CONTRIBUTING.md is the plug-in contract.
