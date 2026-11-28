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
