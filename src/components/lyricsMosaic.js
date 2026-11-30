// Q1 chart 2 (Tausif): "Words on. Focus off?" lyrics mosaics by focus required.
// Ported from Tausif's Observable notebook. His design is unchanged: one column
// per focus-required level (1–5), a 10×10 mosaic for songs with and without
// lyrics, tiles coloured distracted / no effect / helped, an outcome highlight,
// and a detail panel for the selected mosaic.
// House-rule changes: rows come from the shared loader, the person comes from the
// global "Whose Wrapped?" selector, Everyone keeps only people who logged both
// kinds of song and the headline is checked within person, the hard-task gap gets
// a 95% CI, Exercise is left out (team decision), small groups are greyed, the
// outcome colours were re-stepped to pass the validator, and phones get one row
// per level instead of a sideways scroll.
import * as d3 from "npm:d3";
import {INK, MUTED, FAINT, CREDITS, MIN_N, OUTCOME_NAME, OUTCOME_COLOR, bucket, figure, pills, hoverTip, keyItem, el, list, linkKey, taskOfNeed} from "./theme.js";
import {LYRICS, PLAIN} from "./lyricsRings.js";

const LEVELS = [1, 2, 3, 4, 5];
const LEVEL_NAME = ["Minimal", "Low", "Moderate", "High", "Very high"];
const GROUPS = [["Yes", "With lyrics", LYRICS], ["No", "No lyrics", PLAIN]];
const ACTS = ["All", "Studying", "Commuting", "Chores", "Relaxing or hobbies", "Socializing"];
const actName = (a) => (a === "All" ? "All activities" : a === "Relaxing or hobbies" ? "Relaxing / hobbies" : a);
const OUT_OPTS = ["All outcomes", ...OUTCOME_NAME];
const pct = (v) => (v == null ? "–" : `${Math.round(v * 100)}%`);

let activity = "All", outcome = "All outcomes", pick = {need: 5, lyr: "Yes"}; // survive re-renders

function stats(list) {
  const counts = [0, 1, 2].map((i) => list.filter((d) => bucket(d) === i).length);
  const n = list.length;
  return {n, counts, share: counts.map((c) => (n ? c / n : null)), list};
}

// Largest remainder, so the 100 tiles sum to exactly 100.
function tiles(share) {
  const raw = share.map((s) => s * 100), a = raw.map(Math.floor);
  const order = [0, 1, 2].sort((i, j) => (raw[j] - a[j]) - (raw[i] - a[i]));
  for (let k = 0; k < 100 - d3.sum(a); k++) a[order[k % 3]]++;
  return a;
}

// Distracted share, with lyrics minus without, with a 95% CI.
function gap(a, b) {
  if (a.n < MIN_N || b.n < MIN_N) return null;
  const p1 = a.counts[0] / a.n, p2 = b.counts[0] / b.n;
  const half = 1.96 * Math.sqrt((p1 * (1 - p1)) / a.n + (p2 * (1 - p2)) / b.n);
  return {p1, p2, d: p1 - p2, lo: p1 - p2 - half, hi: p1 - p2 + half};
}

export function model(allRows, {person = "Everyone", activity: act = "All"} = {}) {
  let rows = allRows.filter((d) => (d.lyrics === "Yes" || d.lyrics === "No") && !d.exercise
    && (act === "All" || d.activity === act) && (person === "Everyone" || d.name === person));
  let people = [];
  if (person === "Everyone") {
    const kinds = d3.rollup(rows, (v) => new Set(v.map((d) => d.lyrics)).size, (d) => d.name);
    people = [...kinds].filter(([, k]) => k === 2).map(([p]) => p);
    rows = rows.filter((d) => people.includes(d.name));
  }
  const cells = new Map();
  for (const k of LEVELS) for (const [lyr] of GROUPS) cells.set(`${k}/${lyr}`, stats(rows.filter((d) => d.need === k && d.lyrics === lyr)));
  const hard = (sub, lyr) => stats(sub.filter((d) => d.need >= 4 && d.lyrics === lyr));
  const hardGap = gap(hard(rows, "Yes"), hard(rows, "No"));
  const easyGap = gap(stats(rows.filter((d) => d.need <= 2 && d.lyrics === "Yes")), stats(rows.filter((d) => d.need <= 2 && d.lyrics === "No")));
  // Within-person check of the hard-task gap (Everyone only).
  const within = person === "Everyone" ? people.map((p) => {
    const sub = rows.filter((d) => d.name === p);
    return {p, g: gap(hard(sub, "Yes"), hard(sub, "No"))};
  }).filter((d) => d.g) : [];
  return {rows, cells, people, hardGap, easyGap, within};
}

function headline(m, person, act) {
  const who = person === "Everyone" ? "" : `${person}: `;
  const where = act === "All" ? "hard tasks" : `hard ${actName(act).toLowerCase()} tasks`;
  const g = m.hardGap;
  const none = GROUPS.find(([lyr]) => m.rows.length && !m.rows.some((d) => d.lyrics === lyr));
  if (none) return `${who}No songs ${none[0] === "No" ? "without" : "with"} lyrics logged, so there’s nothing to compare`;
  if (!g) return `${who}Too few hard-task songs both with and without lyrics to compare`;
  const clear = g.lo > 0 || g.hi < 0;
  if (!clear) return `${who}On ${where}, lyrics made no clear difference to how often songs distracted`;
  const us = person === "Everyone" ? "us" : "them";
  return g.d > 0
    ? `${who}On ${where}, ${pct(g.p1)} of songs with lyrics distracted ${us}, vs ${pct(g.p2)} without`
    : `${who}On ${where}, songs with lyrics distracted ${us} less often (${pct(g.p1)} vs ${pct(g.p2)})`;
}

function subline(m, person) {
  const e = m.easyGap;
  const easy = e ? (e.lo > 0 || e.hi < 0
    ? `On easy tasks the gap is ${Math.round(Math.abs(e.d) * 100)} points.`
    : `On easy tasks there’s no clear gap (${pct(e.p1)} vs ${pct(e.p2)}).`) : "";
  if (person !== "Everyone" || !m.within.length) return easy || "Each mosaic is 100 tiles: the share of songs that distracted, did nothing, or helped.";
  const worse = m.within.filter((d) => d.g.d > 0).map((d) => d.p);
  return `${easy} Within person, lyrics distracted more on hard tasks for ${worse.length} of ${m.within.length} of us${worse.length ? ` (${list(worse)})` : ""}.`.trim();
}

function mosaicSvg(s, hi) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 100 100");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("lm-tiles");
  const a = s.n ? tiles(s.share) : null;
  for (let j = 0; j < 100; j++) {
    const r = document.createElementNS(ns, "rect");
    const i = a ? (j < a[0] ? 0 : j < a[0] + a[1] ? 1 : 2) : -1;
    Object.entries({x: 1 + (j % 10) * 10, y: 1 + Math.floor(j / 10) * 10, width: 8, height: 8, rx: 1.6}).forEach(([k, v]) => r.setAttribute(k, v));
    if (i < 0) { r.setAttribute("fill", "none"); r.setAttribute("stroke", "#444"); r.setAttribute("stroke-width", 0.6); }
    else { r.setAttribute("fill", OUTCOME_COLOR[i]); if (hi >= 0 && hi !== i) r.setAttribute("opacity", 0.16); }
    svg.append(r);
  }
  return svg;
}

function grid(m, tip, onPick) {
  const hi = OUT_OPTS.indexOf(outcome) - 1;
  const g = el("div", "lm-grid");
  for (const k of LEVELS) {
    const col = el("div", "lm-col");
    if (k === pick.need) col.classList.add("on");
    const head = el("div", "lm-level");
    head.append(el("strong", "", String(k)), el("span", "", LEVEL_NAME[k - 1]));
    col.append(head);
    for (const [lyr, name, color] of GROUPS) {
      const s = m.cells.get(`${k}/${lyr}`);
      const b = el("button", "lm-mosaic");
      b.type = "button";
      b.dataset.link = linkKey({lyrics: lyr, task: taskOfNeed(k)});
      const on = k === pick.need && lyr === pick.lyr;
      b.setAttribute("aria-pressed", String(on));
      if (s.n < MIN_N) b.classList.add("thin");
      const top = el("div", "lm-group");
      const t = el("span", "lm-name");
      t.append(Object.assign(el("i"), {style: `background:${color}`}), document.createTextNode(name));
      top.append(t, el("span", "lm-n", `n ${s.n}`));
      b.append(top, mosaicSvg(s, hi));
      const p = el("div", "lm-pcts");
      if (!s.n) p.append(el("span", "", "No songs"));
      else if (s.n < MIN_N) p.append(el("span", "", "Too few songs"));
      else s.share.forEach((v, i) => p.append(el("span", i === 0 ? "bad" : "", pct(v))));
      b.append(p);
      const rowsTip = s.n ? OUTCOME_NAME.map((o, i) => [o, `${pct(s.share[i])} (${s.counts[i]} of ${s.n})`]) : [["Songs", "none"]];
      if (s.n && s.n < MIN_N) rowsTip.push(["Note", `under ${MIN_N} songs`]);
      const show = () => tip.show(b, `Focus required ${k} · ${name.toLowerCase()}`, rowsTip);
      b.addEventListener("pointerenter", show);
      b.addEventListener("focus", show);
      b.addEventListener("pointerleave", () => tip.hide());
      b.addEventListener("blur", () => tip.hide());
      b.addEventListener("click", () => onPick(k, lyr));
      col.append(b);
    }
    g.append(col);
  }
  return g;
}

function stackedBars(m, tip, onPick) {
  const wrap = el("div", "lm-bars");
  for (const need of LEVELS) {
    const level = el("section", "lm-bar-level");
    const title = el("h4", "lm-bar-level-title", `Focus required ${need} · ${LEVEL_NAME[need - 1]}`);
    level.append(title);
    for (const [lyrics, name, color] of GROUPS) {
      const s = m.cells.get(`${need}/${lyrics}`);
      const selected = need === pick.need && lyrics === pick.lyr;
      const row = el("button", "lm-bar-choice");
      row.type = "button";
      row.dataset.link = linkKey({lyrics, task: taskOfNeed(need)});
      row.setAttribute("aria-pressed", String(selected));
      row.setAttribute("aria-label", `Focus required ${need}, ${name}, ${s.n} sessions`);
      const head = el("span", "lm-bar-head");
      const label = el("span", "lm-name");
      label.append(Object.assign(el("i"), {style: `background:${color}`}), document.createTextNode(name));
      head.append(label, el("span", "lm-n", `n ${s.n}`));
      row.append(head);

      const bar = el("span", "lm-bar");
      if (s.n) {
        s.counts.forEach((count, i) => {
          if (!count) return;
          const segment = el("span", `lm-bar-seg outcome-${i}`);
          segment.style.flexGrow = String(count);
          const percent = `${Math.round((count / s.n) * 100)}%`;
          const rowsTip = OUTCOME_NAME.map((outcome, j) => [
            outcome,
            `${Math.round((s.share[j] ?? 0) * 100)}% (${s.counts[j]} of ${s.n})`
          ]);
          const show = () => tip.show(segment, `Focus required ${need} · ${name.toLowerCase()}`, rowsTip);
          segment.setAttribute("aria-label", `${OUTCOME_NAME[i]} ${percent}, ${count} of ${s.n} sessions`);
          segment.addEventListener("pointerenter", show);
          segment.addEventListener("focus", show);
          segment.addEventListener("pointerleave", () => tip.hide());
          segment.addEventListener("blur", () => tip.hide());
          bar.append(segment);
        });
      } else {
        bar.classList.add("empty");
        bar.append(el("span", "lm-bar-empty", "No sessions"));
      }
      row.append(bar);
      row.addEventListener("pointerenter", () => {
        if (s.n) tip.show(row, `Focus required ${need} · ${name.toLowerCase()}`,
          OUTCOME_NAME.map((outcome, i) => [outcome, `${Math.round((s.share[i] ?? 0) * 100)}% (${s.counts[i]} of ${s.n})`]));
      });
      row.addEventListener("pointerleave", () => tip.hide());
      row.addEventListener("focus", () => {
        if (s.n) tip.show(row, `Focus required ${need} · ${name.toLowerCase()}`,
          OUTCOME_NAME.map((outcome, i) => [outcome, `${Math.round((s.share[i] ?? 0) * 100)}% (${s.counts[i]} of ${s.n})`]));
      });
      row.addEventListener("blur", () => tip.hide());
      row.addEventListener("click", () => onPick(need, lyrics));
      level.append(row);
    }
    wrap.append(level);
  }
  return wrap;
}

function detail(m, person) {
  const i = Math.max(0, OUT_OPTS.indexOf(outcome) - 1);
  const box = el("div", "lm-detail");
  box.setAttribute("aria-live", "polite");
  const a = m.cells.get(`${pick.need}/Yes`), b = m.cells.get(`${pick.need}/No`);
  const sel = m.cells.get(`${pick.need}/${pick.lyr}`);
  box.append(el("p", "lm-d-title", `Focus required ${pick.need} of 5: ${OUTCOME_NAME[i].toLowerCase()}`));
  const metrics = el("div", "lm-metrics");
  for (const [s, [, name, color]] of [[a, GROUPS[0]], [b, GROUPS[1]]]) {
    const mt = el("div", "lm-metric");
    const lab = el("div", "lm-m-lab");
    lab.append(Object.assign(el("i"), {style: `background:${color}`}), document.createTextNode(name));
    mt.append(lab, el("div", "lm-m-val", s.n ? pct(s.share[i]) : "–"),
      el("div", "lm-m-n", s.n ? `${s.counts[i]} of ${s.n} songs${s.n < MIN_N ? ", too few to compare" : ""}` : "no songs"));
    metrics.append(mt);
  }
  box.append(metrics);
  const g = a.n >= MIN_N && b.n >= MIN_N ? (a.counts[i] / a.n - b.counts[i] / b.n) : null;
  box.append(el("p", "lm-m-n", g == null ? `Gap shown when both groups have at least ${MIN_N} songs.` : `Gap: ${g >= 0 ? "+" : "−"}${Math.abs(Math.round(g * 100))} points (with lyrics minus no lyrics).`));
  if (sel.n) {
    const dist = el("div", "lm-dist");
    for (let k = 1; k <= 5; k++) {
      const n = sel.list.filter((d) => d.focus === k).length;
      const c = el("div", "lm-rate");
      c.append(Object.assign(el("i"), {style: `background:${OUTCOME_COLOR[k <= 2 ? 0 : k === 3 ? 1 : 2]}`}), el("b", "", String(n)), el("span", "", `rated ${k}`));
      dist.append(c);
    }
    box.append(el("p", "lm-m-n", `Focus ratings, ${GROUPS.find((x) => x[0] === pick.lyr)[1].toLowerCase()}:`), dist);
    const match = sel.list.filter((d) => outcome === "All outcomes" || bucket(d) === i);
    const ex = el("ul", "lm-songs");
    for (const d of match.slice(0, 5)) {
      const li = el("li");
      li.append(el("span", "", `${d.song}${person === "Everyone" ? ` · ${d.name}` : ""} · ${d.activity}`), el("span", "lm-f", `focus ${d.focus}`));
      ex.append(li);
    }
    if (match.length) box.append(el("p", "lm-m-n", `Example songs (${Math.min(5, match.length)} of ${match.length})`), ex);
  }
  return box;
}

// Dashboard mode (`lock: true`): the dashboard has already filtered the rows, so the
// controls that repeat a dashboard filter are hidden and follow the dashboard instead
// ("all", or its activity). The story never passes it.
export function lyricsMosaic(allRows, {person = "Everyone", width = 760, lock = false, activity: dashActivity = null} = {}) {
  const wrap = el("div");
  const render = () => {
    const act = lock ? (ACTS.includes(dashActivity) ? dashActivity : "All") : activity;
    const m = model(allRows, {person, activity: act});
    const controls = el("div", "chart-controls");
    if (!lock) controls.append(pills(ACTS, activity, (v) => { activity = v; render(); }, "Activity", actName));
    const controls2 = el("div", "chart-controls");
    controls2.append(pills(OUT_OPTS, outcome, (v) => { outcome = v; render(); }, "Highlight outcome"));
    const key = el("div", "chart-key");
    OUTCOME_NAME.forEach((o, i) => key.append(keyItem(OUTCOME_COLOR[i], `${o} (${["1–2", "3", "4–5"][i]})`)));
    controls2.append(key);
    const ctl = el("div");
    ctl.append(controls, controls2);

    const plot = el("div", "lm");
    const tip = hoverTip(plot);
    plot.prepend(lock
      ? stackedBars(m, tip, (k, lyr) => { pick = {need: k, lyr}; render(); })
      : grid(m, tip, (k, lyr) => { pick = {need: k, lyr}; render(); }));
    const axis = el("div", "lm-axis");
    axis.append(el("span", "", "← Less focus required"), el("span", "", "More focus required →"));
    plot.insertBefore(axis, plot.lastChild);
    plot.append(detail(m, person));

    const everyone = person === "Everyone"
      ? m.people.length
        ? ` Everyone: only people who logged both kinds of song (${list(m.people)}).`
        : " Everyone: no listener in this selection logged both lyrics types, so a within-person comparison isn’t available."
      : "";
    const g = m.hardGap;
    const ci = g ? ` Hard tasks (focus required 4–5): gap ${Math.round(g.d * 100)} points, 95% CI ${Math.round(g.lo * 100)} to ${Math.round(g.hi * 100)}.` : "";
    wrap.replaceChildren(figure({
      title: lock ? "Do lyrics affect focus?" : headline(m, person, act),
      sub: lock
        ? allRows.length
          ? m.rows.length
            ? `${allRows.length} sessions match the filters; ${m.rows.length} eligible sessions are shown. Both lyric groups remain visible at every focus-required level; Task narrows the sessions without hiding the lyrics comparison.`
            : person === "Everyone" && !m.people.length
              ? `${allRows.length} sessions match the filters, but no listener logged both lyrics types in this selection. The within-person comparison can’t be calculated.`
              : `${allRows.length} sessions match the filters, but none have a usable lyrics rating for this view.`
          : "No sessions match these filters. Both lyric groups and the focus-required scale remain visible."
        : subline(m, person),
      controls: ctl,
      plot,
      credit: CREDITS.q1b,
      note: lock
        ? `Bars show the share of focus ratings in each outcome, with session counts in the tooltips. Focus 1–2 = distracted, 3 = no effect, 4–5 = helped. Exercise and “unsure” lyrics are left out.`
        : `Each mosaic is 100 tiles of percentage, not 100 songs. Focus 1–2 = distracted, 3 = no effect, 4–5 = helped. Greyed mosaics have under ${MIN_N} songs.${ci}${everyone} Exercise and “unsure” lyrics are left out. Hover or focus a mosaic for counts; select one for its songs.`
    }));
  };
  render();
  return wrap;
}
