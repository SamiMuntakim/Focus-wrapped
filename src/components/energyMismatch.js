// Q2 chart 1 (Sami): does too-intense music cost focus on hard tasks?
// Ported from the Observable Notebooks 2.0 cell. Encoding and logic are unchanged;
// colors and type follow the dashboard theme, rows come from the shared loader,
// and the person comes from the global "Whose Wrapped?" selector.
import * as Plot from "npm:@observablehq/plot";
import * as d3 from "npm:d3";
import {EASY, HARD, INK, MUTED, GRID, SURFACE, PERSON_COLOR, CREDITS, MIN_N, plotStyle, figure, linkKey} from "./theme.js";

const SERIES = ["Easy", "Hard"];
const MM = [-3, -2, -1, 0, 1, 2, 3];
const tick = (m) => (m <= -3 ? "−3" : m >= 3 ? "+3" : m > 0 ? `+${m}` : m < 0 ? `−${-m}` : "0");

// Rows used by this chart: easy and hard tasks only, exercise excluded.
export const mismatchRows = (rows) => rows.filter((d) => (d.task === "Easy" || d.task === "Hard") && !d.exercise);

export function focusChart(allRows, {person = "Everyone", width = 760, minN = MIN_N} = {}) {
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
  const over = (a) => (a.length ? Math.round((100 * a.filter((d) => d.mismatch > 0).length) / a.length) : 0);
  const hardPts = pts.filter((d) => d.task === "Hard");
  const peak = hardPts.find((d) => d.m === 0), low = hardPts.at(-1);
  const drops = peak && low && peak.mean - low.mean >= 0.5;
  const subject = person === "Everyone" ? "" : `${person}: `;
  const ends = SERIES.map((t) => pts.filter((d) => d.task === t).at(-1)).filter(Boolean);
  const callouts = drops ? [peak, low] : [];
  const narrow = width < 560;
  // Put the peak callout below its dot when the easy line sits right above it.
  const easyAtPeak = peak && pts.find((d) => d.task === "Easy" && d.m === 0);
  const peakDy = easyAtPeak && easyAtPeak.mean >= peak.mean - 0.1 && easyAtPeak.mean - peak.mean < 0.6 ? 20 : -16;

  const plot = Plot.plot({
    width, height: narrow ? 320 : 380, marginLeft: 36, marginRight: narrow ? 70 : 96, marginTop: 20, marginBottom: 52,
    style: plotStyle,
    x: {domain: [-3.4, 3.4], ticks: MM, tickFormat: tick, tickSize: 0, label: null},
    y: {domain: [1, 5], ticks: [1, 2, 3, 4, 5], tickFormat: "d", tickSize: 0, label: "Focus (1–5)", labelAnchor: "top", labelArrow: "none"},
    color: {domain: SERIES, range: SERIES.map((t) => COLOR[t])},
    r: {type: "sqrt", domain: [0, d3.max(pts, (d) => d.n) || 1], range: [0, 10]},
    marks: [
      Plot.gridY([1, 2, 3, 4, 5], {stroke: GRID, strokeOpacity: 1}),
      Plot.ruleX([0], {stroke: "#4a4a4a", strokeDasharray: "2,3"}),
      Plot.text([narrow ? "Calmer" : "Calmer than wanted"], {frameAnchor: "bottom-left", dy: 40, fill: MUTED}),
      Plot.text(["Matched"], {x: 0, frameAnchor: "bottom", dy: 40, fill: MUTED}),
      Plot.text([narrow ? "More intense" : "More intense than wanted"], {frameAnchor: "bottom-right", dy: 40, fill: MUTED}),
      Plot.ruleX(pts, {x: "x", y1: "lo", y2: "hi", stroke: "task", strokeOpacity: 0.45, strokeWidth: 1.5}),
      Plot.line(pts, {x: "x", y: "mean", z: "task", stroke: "task", strokeWidth: 2}),
      Plot.dot(pts, {x: "x", y: "mean", r: "n", fill: "task", stroke: SURFACE, strokeWidth: 1.5}),
      Plot.text(ends, {x: "x", y: "mean", text: (d) => (d.task === "Hard" ? "Hard tasks" : "Easy tasks"), dx: 14, textAnchor: "start", fill: INK}),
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

  return figure({
    title: `${subject}${drops ? "On hard tasks, music more intense than you wanted cuts focus" : "Intense music didn’t clearly cut focus on hard tasks"}`,
    sub: `${over(hard)}% of hard-task songs were more intense than wanted, compared with ${over(easy)}% of easy-task songs. Larger dots mean more songs.`,
    plot,
    credit: CREDITS.q2a,
    note: `Energy and focus are self-rated. Exercise and medium tasks are excluded. Vertical lines show 95% confidence intervals; points with fewer than ${minN} songs are hidden.`
  });
}
