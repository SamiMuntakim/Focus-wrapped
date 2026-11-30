// Chart registry: one slot per visualization, two per research question.
// To add your chart: create src/components/<yourFile>.js exporting a function
// (rows, {person, width}) => HTMLElement (use figure() from theme.js), import it
// here, and set `render` on your slot. See CONTRIBUTING.md.
import {focusChart} from "./energyMismatch.js";
import {lyricsRings} from "./lyricsRings.js";
import {moodEnergy} from "./moodEnergy.js";
import {lyricsMosaic} from "./lyricsMosaic.js";
import {genreContour} from "./genreContour.js";
import {focusFaces} from "./focusFaces.js";
import {familiarityGroove} from "./familiarityGroove.js";
import {CREDITS} from "./theme.js";

export const SLOTS = {
  q1a: {question: "Q1 chart 1", render: lyricsRings},
  q1b: {question: "Q1 chart 2", render: lyricsMosaic},
  q2a: {question: "Q2 chart 1", render: focusChart},
  q2b: {question: "Q2 chart 2", render: moodEnergy},
  q3a: {question: "Q3 chart 1", render: genreContour},
  q3b: {
    question: "Q3 chart 2",
    hint: "Genre partly stands in for energy: compare each genre's average energy with its hard-task focus.",
    data: "Mean energy: Lo-fi 1.8, Jazz 2.2, Classical 2.4, Other 2.5, Romantic 2.5, R&B 2.8, Pop 3.0, Electronic 3.6, Rock 3.6, Hip-hop 4.4."
  },
  q4a: {question: "Q4 chart 1", render: focusFaces},
  q4b: {question: "Q4 chart 2", render: familiarityGroove}
};

export function renderSlot(id, rows, opts) {
  const s = SLOTS[id];
  if (s.render) return s.render(rows, opts);
  const el = document.createElement("div");
  el.className = "slot";
  el.innerHTML = `
    <span class="tag">${s.question}, coming from ${CREDITS[id]}</span>
    <p class="slot-title">Chart in progress</p>
    <p>${s.hint}</p>
    <p>What the data shows: ${s.data}</p>
    <p>Plug in at <code>src/components/charts.js</code>, slot <code>${id}</code>.</p>`;
  return el;
}
