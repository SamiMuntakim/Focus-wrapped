// Chart registry: one slot per visualization, two per research question.
// To add your chart: create src/components/<yourFile>.js exporting a function
// (rows, {person, width}) => HTMLElement (use figure() from theme.js), import it
// here, and set `render` on your slot. See CONTRIBUTING.md.
import {focusChart} from "./energyMismatch.js";
import {lyricsRings} from "./lyricsRings.js";
import {moodEnergy} from "./moodEnergy.js";
import {CREDITS} from "./theme.js";

export const SLOTS = {
  q1a: {question: "Q1 chart 1", render: lyricsRings},
  q1b: {
    question: "Q1 chart 2",
    hint: "Show whether the lyrics gap holds at every song-energy level on hard tasks.",
    data: "Hard tasks, lyrics vs instrumental focus by energy 1–5: 3.3/4.5, 2.9/4.5, 3.0/4.3, 2.3/3.5, 2.1/4.6."
  },
  q2a: {question: "Q2 chart 1", render: focusChart},
  q2b: {question: "Q2 chart 2", render: moodEnergy},
  q3a: {
    question: "Q3 chart 1",
    hint: "Average focus by genre for easy vs hard tasks, hiding genres with n < 10.",
    data: "Hard: Classical 4.72 (n 29), Lo-fi 4.11 (n 37) lead; Hip-hop 1.68 (n 28, 86% Sami). Easy: all genres 3.4–3.9, CIs overlap."
  },
  q3b: {
    question: "Q3 chart 2",
    hint: "Genre partly stands in for energy: compare each genre's average energy with its hard-task focus.",
    data: "Mean energy: Lo-fi 1.8, Jazz 2.2, Classical 2.4, Other 2.5, Romantic 2.5, R&B 2.8, Pop 3.0, Electronic 3.6, Rock 3.6, Hip-hop 4.4."
  },
  q4a: {
    question: "Q4 chart 1",
    hint: "Per person, hard-task focus by song energy (small multiples, person colors).",
    data: "Sami: ~4.1 at energy 1–3, ~1.3 at 4–5. Sneegha ≥ 4.0 at every level. Ishika flat ~2.7. Tausif n = 13. Manavpreet: steady 3.0 across energy levels."
  },
  q4b: {
    question: "Q4 chart 2",
    hint: "Per person, lyrics × energy on hard tasks: who needs calm instrumental music, who doesn't?",
    data: "Hard-task lyrics vs instrumental: Sami 2.1/4.3, Tausif 2.3/3.8, Ishika 2.6/3.4, Sneegha 4.0/4.5. Manavpreet has no instrumental rows."
  }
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
