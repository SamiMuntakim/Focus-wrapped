// Q2 · The music energy "mismatch" habit (Observable Plot, dark card)
// Pass in rows AFTER your dashboard filters (listener, genre, activity, lyrics).
// Each row needs numbers 1–5: energy (Perceived song energy), wanted (Music energy wanted),
// need (Focus required), focus (Perceived effect on focus); plus activity (string).
// Used by the story (Q2 chart 1 slot, src/components/charts.js) and the dashboard
// ("Focus by energy match", src/team-dashboard/main.js).
import * as Plot from "npm:@observablehq/plot";
import * as d3 from "npm:d3";

const STORY = {
  hard: "#ff8fc7", easy: "#ffb000", ink: "#ece9f5", muted: "#9d98ad",
  grid: "rgba(255,255,255,0.07)", lost: "rgba(255,143,199,0.18)",
  lower: "#3a3a3a", matched: "#5e5e5e", higher: "#9a9a9a"
};

// The dashboard defines a shared colour legend as CSS variables (task demand:
// --high / --low; energy split: --split-*). Use it when present; the story
// doesn't define these, so it uses the same values hard-coded above.
function palette() {
  const css = getComputedStyle(document.documentElement);
  const v = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
  const hard = v("--high", STORY.hard);
  return {
    ...STORY,
    hard,
    easy: v("--low", STORY.easy),
    lost: hard === STORY.hard ? STORY.lost : `color-mix(in srgb, ${hard} 18%, transparent)`,
    lower: v("--split-lower", STORY.lower),
    matched: v("--split-matched", STORY.matched),
    higher: v("--split-higher", STORY.higher),
    dotStroke: v("--panel", "#1d1828"),
  };
}
const MM = [-3, -2, -1, 0, 1, 2, 3];
const tick = (m) => (m === 0 ? "0" : m > 0 ? `+${m}` : `−${-m}`);
const MIN_N = 3; // hide averages from fewer songs than this

export function energyMatch(filteredRows, { width = 480 } = {}) {
  const C = palette();
  // Exercise needs physical, not mental, focus; leave it out unless it's all that's selected.
  const allExercise = filteredRows.length && filteredRows.every((d) => d.activity === "Exercising");
  const rows = filteredRows
    .filter((d) => allExercise || d.activity !== "Exercising")
    .map((d) => ({ ...d, mm: Math.max(-3, Math.min(3, d.energy - d.wanted)), task: d.need <= 2 ? "easy" : d.need >= 4 ? "hard" : null }))
    .filter((d) => d.task);

  const el = document.createElement("div");
  if (rows.length < MIN_N) {
    el.innerHTML = `<div style="color:${C.muted};font-size:14px;padding:40px 0">Not enough songs match these filters. Try removing one.</div>`;
    return el;
  }

  // ---- part 1: do we pick matching energy? (share of songs by match, for hard tasks if possible)
  const hardRows = rows.filter((d) => d.task === "hard");
  const base = hardRows.length >= 10 ? hardRows : rows;
  const baseName = base === hardRows ? "hard-task songs" : "songs";
  const pct = (f) => Math.round((100 * base.filter(f).length) / base.length);
  const split = [
    { k: "Lower", v: pct((d) => d.mm < 0), fill: C.lower },
    { k: "Matched", v: pct((d) => d.mm === 0), fill: C.matched },
    { k: "Higher", v: pct((d) => d.mm > 0), fill: C.higher }
  ];

  // ---- part 2: is higher-than-wanted energy linked to lower focus?
  const pts = [];
  for (const task of ["easy", "hard"]) for (const m of MM) {
    const c = rows.filter((d) => d.task === task && d.mm === m);
    if (c.length >= MIN_N) pts.push({ task, m, n: c.length, focus: d3.mean(c, (d) => d.focus) });
  }
  const story = pts.some((d) => d.task === "hard") ? "hard" : "easy";
  const line = pts.filter((d) => d.task === story);
  const matched = line.find((d) => d.m === 0);
  const after = line.filter((d) => d.m > 0);
  const worst = after.length ? after.reduce((a, b) => (b.focus < a.focus ? b : a)) : null;
  const lost = matched && worst ? matched.focus - worst.focus : 0;
  const shows = lost >= 0.5;
  const who = story === "hard" ? "hard tasks" : "easy tasks";

  el.innerHTML = `
    <div style="font-size:17px;font-weight:650;color:${C.ink};line-height:1.3">
      ${shows ? `Focus drops on ${who} when music is higher energy than wanted` : `No clear focus drop from higher-energy music here`}
    </div>
    <div style="font-size:13px;color:${C.muted};margin:4px 0 10px;line-height:1.4">
      ${split[2].v}% of ${baseName} had higher energy than the listener wanted; ${split[1].v}% matched.
    </div>`;

  // part 1 visual: one thin stacked bar
  el.appendChild(Plot.plot({
    width, height: 34, margin: 0, marginLeft: 28, marginRight: 78,
    style: { background: "transparent", color: C.muted, fontSize: "11px" },
    x: { domain: [0, 100], axis: null }, y: { axis: null },
    marks: [
      Plot.barX(split, Plot.stackX({ x: "v", fill: (d) => d.fill, inset: 1, rx: 3, y1: 0, y2: 14 })),
      Plot.text(split, Plot.stackX({ x: "v", text: (d) => (d.v >= 10 ? `${d.k} ${d.v}%` : ""), y: 24, fill: C.muted, textAnchor: "middle" }))
    ]
  }));

  // part 2 visual: focus by energy match
  const ends = ["easy", "hard"].map((t) => pts.filter((d) => d.task === t).at(-1)).filter(Boolean);
  const gap = shows ? [{ m: 0, top: matched.focus, bottom: matched.focus }, ...after.map((d) => ({ m: d.m, top: matched.focus, bottom: Math.min(d.focus, matched.focus) }))] : [];
  el.appendChild(Plot.plot({
    width, height: 250, marginLeft: 28, marginRight: 78, marginTop: 30, marginBottom: 40,
    style: { background: "transparent", color: C.muted, fontSize: "11px" },
    x: { domain: [-3.4, 3.4], ticks: MM, tickFormat: tick, tickSize: 0, label: null },
    y: { domain: [1, 5], ticks: [1, 2, 3, 4, 5], tickFormat: (d) => d, tickSize: 0, label: null },
    r: { type: "sqrt", domain: [0, 120], range: [2.5, 9], clamp: true },
    marks: [
      Plot.gridY([1, 2, 3, 4, 5], { stroke: C.grid, strokeOpacity: 1 }),
      Plot.ruleX([0], { stroke: C.muted, strokeOpacity: 0.4, strokeDasharray: "2,3" }),
      Plot.text(["Focus (1–5)"], { frameAnchor: "top-left", dx: -26, dy: -22, fill: C.muted }),
      Plot.text(["Lower energy than wanted"], { frameAnchor: "bottom-left", dy: 32, fill: C.muted }),
      Plot.text(["Higher energy than wanted"], { frameAnchor: "bottom-right", dy: 32, fill: C.muted }),
      // focus lost: shaded gap between the matched level and the line
      Plot.areaY(gap, { x: "m", y1: "bottom", y2: "top", fill: C.lost }),
      ...(shows ? [Plot.ruleY([matched.focus], { x1: 0, x2: worst.m, stroke: C.hard, strokeOpacity: 0.5, strokeDasharray: "3,3" })] : []),
      Plot.line(pts.filter((d) => d.task !== story), { x: "m", y: "focus", stroke: C.easy, strokeWidth: 1.75 }),
      Plot.line(line, { x: "m", y: "focus", stroke: C.hard, strokeWidth: 2.5 }),
      Plot.dot(pts, { x: "m", y: "focus", r: "n", fill: (d) => (d.task === story ? C.hard : C.easy), stroke: C.dotStroke, strokeWidth: 1.5 }),
      Plot.text(ends, { x: "m", y: "focus", text: (d) => (d.task === "hard" ? "Hard tasks" : "Easy tasks"), dx: 12, textAnchor: "start", fill: (d) => (d.task === story ? C.ink : C.muted), fontSize: 12 }),
      ...(shows ? [
        Plot.text([matched], { x: "m", y: "focus", text: (d) => `${d.focus.toFixed(1)} matched`, dx: -8, dy: -14, textAnchor: "end", fill: C.ink, fontWeight: 600 }),
        Plot.text([worst], { x: "m", y: "focus", text: () => `−${lost.toFixed(1)}`, dx: -10, dy: 2, textAnchor: "end", fill: C.hard, fontWeight: 700, fontSize: 13 })
      ] : []),
      Plot.tip(pts, Plot.pointer({
        x: "m", y: "focus",
        channels: {
          Tasks: (d) => (d.task === "hard" ? "Hard (focus required 4–5)" : "Easy (focus required 1–2)"),
          "Song energy vs wanted": (d) => tick(d.m) + (d.m === 3 ? " or more" : d.m === -3 ? " or less" : ""),
          "Avg focus": (d) => d.focus.toFixed(2),
          Songs: "n"
        },
        format: { x: false, y: false, fill: false, r: false }
      }))
    ]
  }));
  return el;
}
