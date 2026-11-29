# Adding your chart to Focus Wrapped

Each research question has two chart slots. Five slots are still placeholders:

| Slot | Question |
|---|---|
| `q1b` | Q1 Lyrics and cognitive load (chart 2; `q1a` is done) |
| `q3a`, `q3b` | Q3 Genre by task type |
| `q4a`, `q4b` | Q4 Individual thresholds |

Each placeholder on the live page shows what the data says for that question.

## Run it locally
You need Node 18 or later.

```sh
npm install
npm run dev        # opens http://127.0.0.1:3000
npm run analyze    # prints the analysis numbers for all four questions
```

## Plug in your chart
1. Create `src/components/<yourChart>.js`:

   ```js
   import * as Plot from "npm:@observablehq/plot";
   import * as d3 from "npm:d3";
   import {figure, PERSON_COLOR, CREDITS, plotStyle, GRID, MUTED, stat} from "./theme.js";

   export function myChart(rows, {person = "Everyone", width = 760} = {}) {
     const data = rows.filter((d) => person === "Everyone" || d.name === person);
     const plot = Plot.plot({width, style: plotStyle, marks: [/* ... */]});
     return figure({
       title: "One sentence that states the finding",
       sub: "At most one line of context.",
       plot,
       credit: CREDITS.q1a,
       note: "Small footnote: n, CI, exclusions."
     });
   }
   ```

2. In `src/components/charts.js`, import it and add `render: myChart` to your slot.
3. In `src/components/theme.js`, put your name in `CREDITS`.

## Rows you get (from `src/data/clean.js`; don't re-clean)
`name, title, artist, activity, genre, lyrics (Yes/No/Unsure), energy, wanted, need, fit, focus` (ratings are 1–5 numbers), `time, completion, difficulty, moodBefore, moodAfter, familiarity`, plus:
- `mismatch` = energy − wanted, capped to −3…+3
- `task` = "Easy" (need 1–2), "Medium" (3) or "Hard" (4–5)
- `load` = need + energy (2–10)
- `exercise` = true for Exercising rows. **Exclude these from hard-task analysis** (team decision).

## Chart rules (so all 8 charts look like one dashboard)
- The title states the finding. Add one line of context at most; put details in tooltips and the footnote.
- Use `PERSON_COLOR` for people, always. Use `EASY`/`HARD` for task type. Don't introduce new colours for identity.
- Thin marks, `GRID` gridlines, one y-axis, and direct labels instead of a legend when there are 4 or fewer series.
- Show n and 95% CIs when comparing averages (`stat(values)` gives `{n, mean, lo, hi}`). Hide or grey groups below the minimum n (5; 10 for genres).
- Every chart needs a `Plot.tip(..., Plot.pointer(...))` tooltip with exact values. Charts drawn with D3 or HTML use `hoverTip()` from `theme.js` instead.
- Respond to `person` (the global "Whose Wrapped?" selector): filter, or highlight that person.
- Say "linked to", not "causes". Lyrics are confounded with person (Sneegha logged most instrumental songs), so compare within person. Don't rely on Manavpreet's rows for a headline, because they look templated.
