// Q2 chart 1 (Sami): does too-intense music cost focus on hard tasks?
// Ported from the Observable Notebooks 2.0 cell. Encoding and logic are unchanged;
// colors and type follow the dashboard theme, rows come from the shared loader,
// and the person comes from the global "Whose Wrapped?" selector.
import * as Plot from "npm:@observablehq/plot";
import * as d3 from "npm:d3";
import {EASY, HARD, INK, GRID, SURFACE, PERSON_COLOR, CREDITS, MIN_N, plotStyle, figure, keyItem, linkKey} from "./theme.js";

const SERIES = ["Easy", "Hard"];
const MM = [-3, -2, -1, 0, 1, 2, 3];
const tick = (m) => (m <= -3 ? "−3" : m >= 3 ? "+3" : m > 0 ? `+${m}` : m < 0 ? `−${-m}` : "0");

// Rows used by this chart: easy and hard tasks only, exercise excluded.
export const mismatchRows = (rows) => rows.filter((d) => (d.task === "Easy" || d.task === "Hard") && !d.exercise);

export function focusChart(allRows, {person = "Everyone", width = 760, minN = MIN_N, lock = false} = {}) {
  const rows = mismatchRows(allRows).filter((d) => person === "Everyone" || d.name === person);
  const hardColor = person === "Everyone" ? HARD : PERSON_COLOR[person];
  const COLOR = {Easy: EASY, Hard: hardColor};
  const pts = [];
  for (const t of SERIES) {
    const tr = rows.filter((d) => d.task === t);
    for (const m of MM) {
      const c = tr.filter((d) => d.mismatch === m);
      if (c.length < minN) continue;
      const mean = d3.mean(c, (d) => d.focus);
      const ci = (1.96 * d3.deviation(c, (d) => d.focus)) / Math.sqrt(c.length);
      pts.push({task: t, m, n: c.length, share: c.length / tr.length, mean,
        lo: Math.max(1, mean - ci), hi: Math.min(5, mean + ci), x: m + (t === "Easy" ? -0.06 : 0.06)});
    }
  }
  const hard = rows.filter((d) => d.task === "Hard"), easy = rows.filter((d) => d.task === "Easy");
  const over = (a) => (a.length ? `${Math.round((100 * a.filter((d) => d.mismatch > 0).length) / a.length)}%` : "not enough data");
  const hardPts = pts.filter((d) => d.task === "Hard");
  const peak = hardPts.find((d) => d.m === 0), low = hardPts.at(-1);
  const drops = peak && low && peak.mean - low.mean >= 0.5;
  const subject = person === "Everyone" ? "" : `${person}: `;
  const callouts = drops ? [peak, low] : [];
  const narrow = width < 560;
  // Put the peak callout below its dot when the easy line sits right above it.
  const easyAtPeak = peak && pts.find((d) => d.task === "Easy" && d.m === 0);
  const peakDy = easyAtPeak && easyAtPeak.mean >= peak.mean - 0.1 && easyAtPeak.mean - peak.mean < 0.6 ? 20 : -16;

  const plot = Plot.plot({
    width, height: narrow ? 320 : 380, marginLeft: 48, marginRight: narrow ? 18 : 28, marginTop: 20, marginBottom: 64,
    style: plotStyle,
    x: {domain: [-3.4, 3.4], ticks: MM, tickFormat: tick, tickSize: 0, label: "Played energy − wanted energy"},
    y: {domain: [1, 5], ticks: [1, 2, 3, 4, 5], tickFormat: "d", tickSize: 0, label: "Focus (1–5)", labelAnchor: "top", labelArrow: "none"},
    color: {domain: SERIES, range: SERIES.map((t) => COLOR[t])},
    r: {type: "sqrt", domain: [0, d3.max(pts, (d) => d.n) || 1], range: [0, 10]},
    marks: [
      Plot.gridY([1, 2, 3, 4, 5], {stroke: GRID, strokeOpacity: 1}),
      Plot.ruleX([0], {stroke: "#4a4a4a", strokeDasharray: "2,3"}),
      Plot.ruleX(pts, {x: "x", y1: "lo", y2: "hi", stroke: "task", strokeOpacity: 0.45, strokeWidth: 1.5}),
      Plot.line(pts, {x: "x", y: "mean", z: "task", stroke: "task", strokeWidth: 2}),
      Plot.dot(pts, {x: "x", y: "mean", r: "n", fill: "task", stroke: SURFACE, strokeWidth: 1.5}),
      Plot.text(callouts.slice(0, 1), {x: "x", y: "mean", text: (d) => d.mean.toFixed(1), dy: peakDy, fill: INK, fontWeight: 600}),
      Plot.text(callouts.slice(1), {x: "x", y: "mean", text: (d) => d.mean.toFixed(1), dx: -12, textAnchor: "end", fill: INK, fontWeight: 600}),
      Plot.tip(pts, Plot.pointer({
        x: "x", y: "mean",
        channels: {
          Tasks: (d) => (d.task === "Hard" ? "Hard (need 4–5)" : "Easy (need 1–2)"),
          "Energy vs wanted": (d) => tick(d.m) + (d.m === 3 ? " or more" : d.m === -3 ? " or less" : ""),
          Focus: (d) => `${d.mean.toFixed(2)} (95% CI ${d.lo.toFixed(1)}–${d.hi.toFixed(1)})`,
          Songs: (d) => `${d.n}, ${Math.round(d.share * 100)}% of ${d.task.toLowerCase()}-task songs`
        },
        format: {x: false, y: false, stroke: false, fill: false, r: false}
      }))
    ]
  });

  // Linked hover: tag each series' marks (lines, dots, CI rules) by task.
  for (const t of SERIES) {
    plot.querySelectorAll(`[stroke="${COLOR[t]}"], [fill="${COLOR[t]}"]`).forEach((e) => e.setAttribute("data-link", linkKey({task: t})));
  }

  const key = document.createElement("div");
  key.className = "chart-key";
  key.append(keyItem(COLOR.Easy, "Easy tasks"), keyItem(COLOR.Hard, "Hard tasks"));

  return figure({
    title: lock ? "Does energy match what we wanted?" : `${subject}${drops ? "On hard tasks, music more intense than you wanted cuts focus" : "Intense music didn’t clearly cut focus on hard tasks"}`,
    sub: hard.length && easy.length
      ? `${over(hard)} of ${hard.length} hard-task sessions and ${over(easy)} of ${easy.length} easy-task sessions were more intense than wanted. Dots show song counts; Easy and Hard remain compared when Task is selected.`
      : "Not enough hard- and easy-task sessions under the current filters to compare. Easy and Hard remain compared when Task is selected.",
    controls: key,
    plot,
    credit: CREDITS.q2a,
    note: `Energy and focus are self-rated. Exercise and medium tasks are excluded. Vertical lines show 95% confidence intervals; points with fewer than ${minN} songs are hidden.`
  });
}
