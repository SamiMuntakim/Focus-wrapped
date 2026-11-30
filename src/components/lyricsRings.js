// Q1 chart 1 (Sneegha): "Activity rings", lyrics vs no lyrics across activities.
// Ported from Sneegha's Observable notebook. Her design is unchanged: one ring
// pair per activity (outer = no lyrics, inner = with lyrics), sorted by how much
// focus the activity needs, the gap in the centre, and an outcome switch.
// House-rule changes: rows come from the shared loader, the person comes from
// the global "Whose Wrapped?" selector, "Everyone" compares within person,
// groups below MIN_N are hidden, verdicts need a 95% CI that excludes zero,
// text uses text tokens, and the layout follows the page width.
import * as d3 from "npm:d3";
import {INK, MUTED, FAINT, GRID, CREDITS, MIN_N, figure, toggle, stat, hoverTip, keyItem, linkKey} from "./theme.js";

// Validated on #121212 (dataviz validator: band, chroma, CVD ΔE 27.5, contrast all pass).
export const LYRICS = "#e76624";
export const PLAIN = "#338ced";

const DONE = ["Unable to continue the planned task", "Not completed", "Stopped midway",
  "Partially completed", "Mostly completed", "Completed as planned"];
const DIFF = ["Much easier than expected", "Slightly easier than expected", "As expected",
  "Slightly harder than expected", "Much harder than expected"];

// good = +1 if a higher value is better, -1 if lower is better.
// small = the gap that counts as "about the same".
const OUTCOMES = {
  "Focus": {
    good: +1, small: 0.25, range: [1, 5], frac: (v) => v / 5,
    valid: (d) => true, score: (d) => d.focus,
    fmt: (v) => v.toFixed(1), gap: (g) => Math.abs(g).toFixed(1), diff: (g) => g.toFixed(1).replace("-", "−"), unit: "pts of 5",
    head: "Average focus", verb: ["lowered focus", "helped focus"], none: "focus",
    ring: "Ring length = average focus rating out of 5 (longer is better)."
  },
  "Task completion": {
    good: +1, small: 0.05, range: [0, 1], frac: (v) => v,
    valid: (d) => DONE.includes(d.completion), score: (d) => (DONE.indexOf(d.completion) >= 4 ? 1 : 0),
    fmt: (v) => `${Math.round(v * 100)}%`, gap: (g) => String(Math.abs(Math.round(g * 100))), diff: (g) => String(Math.round(g * 100)).replace("-", "−"), unit: "pts",
    head: "Finished the task", verb: ["lowered task completion", "helped task completion"], none: "finishing tasks",
    ring: "Ring length = share of songs where the task was completed fully or mostly (longer is better)."
  },
  "Felt difficulty": {
    good: -1, small: 0.05, range: [0, 1], frac: (v) => v,
    valid: (d) => DIFF.includes(d.difficulty), score: (d) => (DIFF.indexOf(d.difficulty) >= 3 ? 1 : 0),
    fmt: (v) => `${Math.round(v * 100)}%`, gap: (g) => String(Math.abs(Math.round(g * 100))), diff: (g) => String(Math.round(g * 100)).replace("-", "−"), unit: "pts",
    head: "Felt harder than expected", verb: ["made tasks feel harder", "made tasks feel easier"], none: "how hard tasks felt",
    ring: "Ring length = share of songs where the task felt harder than expected (shorter is better)."
  }
};

const GROUPS = ["With lyrics", "No lyrics"];
// "Other" and "Listening to music" are left out.
const SHOW = ["Studying", "Exercising", "Chores", "Socializing", "Commuting", "Relaxing or hobbies", "Sleeping"];
const label = (a) => (a === "Relaxing or hobbies" ? "Relaxing / hobbies" : a);
const list = (arr) => (arr.length > 1 ? `${arr.slice(0, -1).join(", ")} and ${arr.at(-1)}` : arr[0]);

let outcome = "Focus"; // survives re-renders when the person changes

export function model(allRows, {person = "Everyone", outcome: oc = "Focus"} = {}) {
  const O = OUTCOMES[oc];
  let rows = allRows
    .filter((d) => (d.lyrics === "Yes" || d.lyrics === "No") && SHOW.includes(d.activity) && O.valid(d))
    .filter((d) => person === "Everyone" || d.name === person)
    .map((d) => ({...d, grp: d.lyrics === "Yes" ? "With lyrics" : "No lyrics", y: O.score(d)}));

  // Everyone: lyrics are confounded with person (Sneegha logged most instrumental
  // songs), so keep only people who logged both kinds, and centre each rating on
  // that person's own average. The rings then show within-person differences.
  let people = [];
  if (person === "Everyone") {
    const both = d3.rollup(rows, (v) => new Set(v.map((d) => d.grp)).size === 2, (d) => d.name);
    people = [...both].filter(([, ok]) => ok).map(([p]) => p);
    rows = rows.filter((d) => people.includes(d.name));
    const grand = d3.mean(rows, (d) => d.y);
    const own = d3.rollup(rows, (v) => d3.mean(v, (d) => d.y), (d) => d.name);
    rows = rows.map((d) => ({...d, y: d.y - own.get(d.name) + grand}));
  }

  const info = SHOW.filter((act) => rows.some((d) => d.activity === act)).map((act) => {
    const sub = rows.filter((d) => d.activity === act);
    const g = GROUPS.map((grp) => {
      const v = sub.filter((d) => d.grp === grp).map((d) => d.y);
      const s = v.length ? stat(v, O.range) : {n: 0};
      return {grp, ...s, ok: v.length >= MIN_N};
    });
    const [w, wo] = g;
    let gap = null, lo = null, hi = null, verdict = null;
    if (w.ok && wo.ok) {
      gap = w.mean - wo.mean;
      const half = 1.96 * Math.hypot(w.se, wo.se);
      lo = gap - half; hi = gap + half;
      const effect = gap * O.good;
      verdict = Math.abs(gap) < O.small ? "same" : lo > 0 || hi < 0 ? (effect < 0 ? "worse" : "better") : "unclear";
    }
    return {act, need: d3.mean(sub, (d) => d.need), g, gap, lo, hi, verdict, effect: gap == null ? null : gap * O.good,
      thin: g.some((q) => q.n < 10)};
  }).sort((a, b) => b.need - a.need);

  return {O, info, people};
}

function headline({O, info}, person) {
  const both = info.filter((a) => a.gap != null);
  const who = person === "Everyone" ? "" : `${person}: `;
  if (!both.length) return `${who}Not enough songs both with and without lyrics to compare`;
  const worse = both.filter((a) => a.verdict === "worse").sort((x, y) => x.effect - y.effect);
  const better = both.filter((a) => a.verdict === "better").sort((x, y) => y.effect - x.effect);
  const names = (arr, k) => list(arr.slice(0, k).map((a) => label(a.act).toLowerCase()));
  const build = (kw, kb) => {
    if (worse.length && better.length) return `${who}Lyrics ${O.verb[0]} most on ${names(worse, kw)}, and ${O.verb[1]} on ${names(better, kb)}`;
    if (worse.length) return `${who}Lyrics ${O.verb[0]} most on ${names(worse, kw)}`;
    if (better.length) return `${who}Lyrics ${O.verb[1]} on ${names(better, kb)}`;
    return `${who}Lyrics made no clear difference to ${O.none} in any activity`;
  };
  let t = build(3, 2);
  if (t.length > 92) t = build(2, 1);
  if (t.length > 92) t = build(1, 1);
  return t;
}

// Does the gap grow with how much focus the activity needs? Exercise is left
// out (physical, not cognitive focus; team decision).
function needLink({info}) {
  const pts = info.filter((a) => a.gap != null && a.act !== "Exercising");
  if (pts.length < 4) return null;
  const r = pearson(pts.map((a) => a.need), pts.map((a) => a.effect));
  if (r == null) return null;
  return r <= -0.4
    ? `The more focus an activity needs, the bigger the cost of lyrics (r = ${r.toFixed(2)} across ${pts.length} activities).`
    : `The gap doesn’t clearly grow with how much focus an activity needs (r = ${r.toFixed(2)} across ${pts.length} activities).`;
}

function pearson(x, y) {
  const mx = d3.mean(x), my = d3.mean(y);
  const sxy = d3.sum(x, (v, i) => (v - mx) * (y[i] - my));
  const sxx = d3.sum(x, (v) => (v - mx) ** 2), syy = d3.sum(y, (v) => (v - my) ** 2);
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

function rings({O, info}, width) {
  const host = document.createElement("div");
  host.className = "rings";
  const tip = hoverTip(host);
  const n = info.length;
  const fit = Math.max(2, Math.min(n, Math.floor(width / 140)));
  const nRows = Math.ceil(n / fit), perRow = Math.ceil(n / nRows);
  const colW = Math.min(200, width / perRow);
  const R = Math.min(64, colW * 0.4);
  const TOP = R + 6, PITCH = TOP + R + 176;
  const W = Math.min(width, colW * perRow), H = nRows * PITCH;
  const maxGap = d3.max(info, (a) => (a.gap == null ? null : Math.abs(a.gap)));

  const svg = d3.create("svg").attr("width", W).attr("height", H).attr("viewBox", [0, 0, W, H])
    .attr("role", "img").attr("aria-label", "Ring pairs per activity: outer ring no lyrics, inner ring with lyrics")
    .style("display", "block").style("margin", "0 auto").style("font-family", "Inter, system-ui, sans-serif");
  const arc = d3.arc().startAngle(0).cornerRadius(4);
  const RINGS = [["No lyrics", R * 0.8125, R, PLAIN], ["With lyrics", R * 0.53, R * 0.72, LYRICS]];
  const text = (g, y, size, weight, fill, str, x = 0, anchor = "middle") => g.append("text").attr("x", x).attr("y", y)
    .attr("text-anchor", anchor).attr("font-size", size).attr("font-weight", weight).attr("fill", fill).text(str);
  const cols = [];

  info.forEach((a, i) => {
    const row = Math.floor(i / perRow), inRow = Math.min(perRow, n - row * perRow), col = i % perRow;
    const x = (W - inRow * colW) / 2 + colW * col + colW / 2;
    const g = svg.append("g").attr("transform", `translate(${x},${row * PITCH + TOP})`)
      .attr("tabindex", 0).attr("role", "button").attr("aria-label", `${label(a.act)} details`)
      .style("transition", "opacity .15s").style("outline", "none");
    cols.push(g);
    g.append("rect").attr("x", -colW / 2).attr("y", -TOP).attr("width", colW).attr("height", PITCH).attr("fill", "transparent");

    for (const [grp, r0, r1, color] of RINGS) {
      const q = a.g.find((d) => d.grp === grp);
      const ring = g.append("g").attr("data-link", linkKey({lyrics: grp === "With lyrics" ? "Yes" : "No"}));
      ring.append("path").attr("d", arc({innerRadius: r0, outerRadius: r1, endAngle: 2 * Math.PI})).attr("fill", GRID);
      if (!q.ok) continue;
      const f = Math.max(0, Math.min(0.999, O.frac(q.mean)));
      if (f > 0.004) ring.append("path").attr("d", arc({innerRadius: r0, outerRadius: r1, endAngle: 2 * Math.PI * f})).attr("fill", color);
    }

    // Centre: the gap between the two rings (with lyrics minus without).
    const big = a.gap != null && Math.abs(a.gap) === maxGap;
    text(g, 4, big ? 20 : 17, 800, big ? INK : MUTED, a.gap == null ? "–" : `${a.gap < 0 ? "▼" : "▲"} ${O.gap(a.gap)}`);
    text(g, 18, 9, 400, MUTED, a.gap == null ? "no gap" : O.unit);

    text(g, R + 26, 14, 800, INK, label(a.act));
    text(g, R + 42, 11, 400, MUTED, `needs ${a.need.toFixed(1)}/5 focus`);
    [["With lyrics", LYRICS, 68], ["No lyrics", PLAIN, 88]].forEach(([grp, color, dy]) => {
      const q = a.g.find((d) => d.grp === grp);
      const r = g.append("g").attr("transform", `translate(0,${R + dy})`).attr("data-link", linkKey({lyrics: grp === "With lyrics" ? "Yes" : "No"}));
      r.append("circle").attr("cx", -44).attr("cy", -4.5).attr("r", 4).attr("fill", color);
      text(r, 0, 15, 800, q.ok ? INK : FAINT, q.ok ? O.fmt(q.mean) : "–", -4, "end");
      text(r, 0, 11, 400, MUTED, grp === "With lyrics" ? "with lyrics" : "no lyrics", 2, "start");
    });
    text(g, R + 112, 10, 400, FAINT, `${a.g[0].n} with · ${a.g[1].n} without`);
    const V = {worse: "lyrics worse", better: "lyrics better", same: "about the same", unclear: "no clear gap"};
    const vText = a.verdict ? V[a.verdict] : a.g[0].ok ? "too few without lyrics" : "too few with lyrics";
    text(g, R + 130, 12, 700, a.verdict === "worse" || a.verdict === "better" ? INK : MUTED, vText);
    if (a.thin && a.g.every((q) => q.ok)) text(g, R + 146, 10, 400, FAINT, "small sample");

    const show = () => {
      cols.forEach((c) => c.style("opacity", c === g ? 1 : 0.28));
      const rowsTip = a.g.map((q) => [q.grp, q.ok ? `${O.fmt(q.mean)} (95% CI ${O.fmt(q.lo)}–${O.fmt(q.hi)}), ${q.n} songs` : `${q.n} songs, too few`]);
      if (a.gap != null) rowsTip.push(["Gap", `${a.gap < 0 ? "−" : "+"}${O.gap(a.gap)} ${O.unit} (95% CI ${O.diff(a.lo)} to ${O.diff(a.hi)})`]);
      rowsTip.push(["Focus needed", `${a.need.toFixed(2)} of 5`]);
      tip.show(g.select("path").node(), `${label(a.act)} · ${O.head.toLowerCase()}`, rowsTip);
    };
    const hide = () => { cols.forEach((c) => c.style("opacity", 1)); tip.hide(); };
    g.on("pointerenter", show).on("pointerleave", hide).on("focus", show).on("blur", hide);
  });
  host.prepend(svg.node());
  return host;
}

export function lyricsRings(allRows, {person = "Everyone", width = 760} = {}) {
  const wrap = document.createElement("div");
  const render = () => {
    const m = model(allRows, {person, outcome});
    const controls = document.createElement("div");
    controls.className = "chart-controls";
    controls.append(toggle(Object.keys(OUTCOMES), outcome, (v) => { outcome = v; render(); }, "Outcome"));
    const key = document.createElement("div");
    key.className = "chart-key";
    key.append(keyItem(PLAIN, "No lyrics (outer ring)"), keyItem(LYRICS, "With lyrics (inner ring)"));
    controls.append(key);

    const noneOf = m.info.length && GROUPS.find((grp) => m.info.every((a) => a.g.find((q) => q.grp === grp).n === 0));
    const sub = noneOf
      ? `${person} logged no songs ${noneOf === "No lyrics" ? "without" : "with"} lyrics, so there is nothing to compare.`
      : needLink(m) ?? "Activities are sorted by how much focus they need. The centre shows the gap.";
    const plot = m.info.length ? rings(m, width) : Object.assign(document.createElement("p"), {className: "chart-sub", textContent: "No songs for this selection."});
    const everyone = person === "Everyone"
      ? ` Everyone: only people who logged both kinds of song (${list(m.people)}), with each rating centred on that person’s own average, so who logged which kind doesn’t drive the gap.`
      : "";
    wrap.replaceChildren(figure({
      title: headline(m, person),
      sub,
      controls,
      plot,
      credit: CREDITS.q1a,
      note: `${m.O.ring} Centre = with lyrics minus no lyrics (▼ lower with lyrics, ▲ higher). “Lyrics worse/better” needs a 95% CI that excludes zero; groups under ${MIN_N} songs are hidden; “small sample” = under 10.${everyone} Hover or focus an activity for exact values.`
    }));
  };
  render();
  return wrap;
}
