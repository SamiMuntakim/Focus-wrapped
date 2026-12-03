// Q4 chart 2 (Tausif): "Find your groove", familiarity × energy tipping points.
// Ported from Tausif's Observable notebook. His design is unchanged: two records
// (familiar vs less familiar songs), five grooves from energy 1 (inside) to 5
// (outside), each groove split into distracted / no effect / helped, the
// tipping-point groove ringed, a tonearm resting on it, a person row with each
// listener's tipping points, and a detail panel comparing both records at one
// energy level.
// House-rule changes: rows come from the shared loader, and his listener tabs
// now drive the global "Whose Wrapped?" selector. His Activity dropdown was
// dropped (Focus required already splits by task); "Hard (4–5)" leaves out
// Exercise (team decision). The tonearm animates between tipping points.
// Small grooves are greyed, and the outcome colours follow the shared palette.
import * as d3 from "npm:d3";
import {INK, MUTED, FAINT, GRID, SURFACE, ACCENT, CREDITS, PEOPLE, PERSON_COLOR, OUTCOME_NAME, OUTCOME_COLOR, bucket,
  figure, pills, hoverTip, el, list, choosePerson, linkKey} from "./theme.js";

const MIN_N = 3;

const FAMILIAR = ["Very familiar", "Extremely familiar"];
const LESS = ["First time listening", "Heard once or twice", "Slightly familiar", "Somewhat familiar"];
const DECKS = ["Familiar favourites", "Less familiar songs"];
const DECK_SUB = ["Very or extremely familiar", "First listen to somewhat familiar"];
const ENERGY = ["Very calm", "Calm", "Moderate", "Energetic", "Very intense"];
const DEMAND = {
  "All tasks": () => true,
  "Easy (1–2)": (d) => d.need <= 2,
  "Medium (3)": (d) => d.need === 3,
  "Hard (4–5)": (d) => d.need >= 4 && !d.exercise
};
const LYR = {"All music": () => true, "With lyrics": (d) => d.lyrics === "Yes", "No lyrics": (d) => d.lyrics === "No"};
const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : "–");

let demand = "Hard (4–5)", lyr = "All music", energy = 3; // survive re-renders

const stats = (songs) => {
  const counts = [0, 0, 0];
  for (const d of songs) counts[bucket(d)]++;
  return {n: songs.length, counts, songs};
};

// Tipping point: first adjacent pair of energy levels (both with MIN_N songs)
// where distracted ≤ helped at the lower level and distracted > helped above it.
function summarize(songs) {
  const levels = [1, 2, 3, 4, 5].map((e) => stats(songs.filter((d) => d.energy === e)));
  const crosses = [];
  for (let i = 1; i < 5; i++) {
    const a = levels[i - 1], b = levels[i];
    if (a.n >= MIN_N && b.n >= MIN_N && a.counts[0] <= a.counts[2] && b.counts[0] > b.counts[2]) crosses.push(i + 1);
  }
  const pairs = levels.slice(1).filter((s, i) => s.n >= MIN_N && levels[i].n >= MIN_N).length;
  return {levels, crosses, threshold: crosses[0] ?? null, pairs, n: songs.length,
    negative: levels.some((s) => s.n >= MIN_N && s.counts[0] > s.counts[2])};
}

export function model(allRows, {demand: dm = "All tasks", lyr: l = "All music"} = {}) {
  const rows = allRows.filter((d) => DEMAND[dm](d) && LYR[l](d))
    .map((d) => ({...d, group: FAMILIAR.includes(d.familiarity) ? 0 : LESS.includes(d.familiarity) ? 1 : -1}))
    .filter((d) => d.group >= 0);
  const by = new Map(["Everyone", ...PEOPLE].map((p) => [p, [0, 1].map((g) =>
    summarize(rows.filter((d) => (p === "Everyone" || d.name === p) && d.group === g)))]));
  return {rows, by};
}

const short = (s) => (s.threshold ? `E${s.threshold}` : !s.n ? "no data" : s.pairs ? "none" : "sparse");
const explain = (s) => s.threshold
  ? `Distraction overtakes help going from energy ${s.threshold - 1} to ${s.threshold}.${s.crosses.length > 1 ? ` Again at ${s.crosses.slice(1).map((v) => `E${v}`).join(", ")}.` : ""}`
  : !s.n ? "No songs for this selection."
    : !s.pairs ? `Too few neighbouring energy levels with ${MIN_N}+ songs.`
      : s.negative ? "Distraction outweighs help at some levels, but there’s no clean tipping point."
        : "Help outweighs distraction at every well-sampled level.";

function headline(m, person) {
  if (person === "Everyone") {
    // Manavpreet's rows look templated, so he is not used for the headline.
    const ppl = PEOPLE.filter((p) => p !== "Manavpreet");
    const has = ppl.filter((p) => m.by.get(p).some((s) => s.threshold));
    if (!has.length) return "No one has a clear tipping point where loud music starts to distract";
    const not = ppl.filter((p) => !has.includes(p));
    return `${list(has)} ${has.length > 1 ? "have" : "has"} a tipping point where louder songs start to distract${not.length ? `; ${list(not)} ${not.length > 1 ? "don’t" : "doesn’t"}` : ""}`;
  }
  const [a, b] = m.by.get(person);
  if (a.threshold && b.threshold) return a.threshold === b.threshold
    ? `${person}: Songs tip into distraction at energy ${a.threshold}, familiar or not`
    : `${person}: Familiar songs tip into distraction at energy ${a.threshold}, less familiar ones at ${b.threshold}`;
  if (a.threshold || b.threshold) return `${person}: Only ${a.threshold ? "familiar" : "less familiar"} songs have a tipping point (energy ${a.threshold || b.threshold})`;
  return `${person}: No clear tipping point for familiar or less familiar songs`;
}

function chips(m, person) {
  const row = el("div", "fg-chips");
  for (const p of ["Everyone", ...PEOPLE]) {
    const [a, b] = m.by.get(p);
    const btn = el("button", "fg-chip");
    btn.type = "button";
    btn.dataset.link = linkKey({person: p});
    btn.setAttribute("aria-pressed", String(p === person));
    const t = el("strong");
    if (PERSON_COLOR[p]) t.append(Object.assign(el("i", "dot-i"), {style: `background:${PERSON_COLOR[p]}`}));
    t.append(document.createTextNode(p));
    btn.append(t, el("small", a.threshold || b.threshold ? "has" : "", `Familiar ${short(a)} · new ${short(b)}`), el("small", "", `${a.n + b.n} songs`));
    btn.title = `${p}: familiar: ${explain(a)} Less familiar: ${explain(b)}`;
    btn.addEventListener("click", () => choosePerson(p));
    row.append(btn);
  }
  return row;
}

// Geometry from Tausif's notebook.
const cx = 166, cy = 174, px = 321, py = 39, ARM = 170, RADII = [47, 66, 85, 104, 123];
function armAngle(k) {
  if (!k) return 90;
  const dx = cx - px, dy = cy - py, D = Math.hypot(dx, dy), r = RADII[k - 1];
  return (Math.atan2(dy, dx) - Math.acos(Math.max(-1, Math.min(1, (D * D + ARM * ARM - r * r) / (2 * D * ARM))))) * 180 / Math.PI;
}

const storyArms = [];

function animateStoryArm(arm, j, threshold) {
  const target = armAngle(threshold);
  const previous = storyArms[j];

  if (previous) previous.arm.interrupt("fg-tonearm");

  const start = previous?.angle ?? 90;
  const current = { arm, angle: start };
  storyArms[j] = current;

  const rotation = (angle) => `rotate(${angle} ${px} ${py})`;

  const reduced = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  if (reduced || Math.abs(start - target) < 0.01) {
    current.angle = target;
    arm.attr("transform", rotation(target));
    return;
  }

  arm.attr("transform", rotation(start))
    .transition("fg-tonearm")
    .duration(850)
    .ease(d3.easeCubicInOut)
    .attrTween("transform", () => {
      const interpolate = d3.interpolateNumber(start, target);

      return (t) => {
        current.angle = interpolate(t);
        return rotation(current.angle);
      };
    });
}

function deck(s, j, person, tip, onPick, animate) {
  const card = el("article", "fg-deck");
  card.append(el("p", "fg-deck-title", DECKS[j]), el("p", "fg-deck-sub", `${DECK_SUB[j]} · ${s.n} songs`));
  const svg = d3.create("svg").attr("viewBox", "0 0 365 334").attr("role", "group")
    .attr("aria-label", `${person}, ${DECKS[j]}: five energy grooves`).style("font-family", "Inter, system-ui, sans-serif");
  svg.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 138).attr("fill", "#0b0b0b").attr("stroke", "#333");
  const arc = d3.arc().padAngle(0.025).cornerRadius(2);
  for (let k = 1; k <= 5; k++) {
    const r = RADII[k - 1], a = s.levels[k - 1];
    const g = svg.append("g").attr("class", "fg-groove").attr("data-link", linkKey({energy: k})).attr("tabindex", 0).attr("role", "button")
      .attr("transform", `translate(${cx},${cy})`)
      .attr("aria-label", `Energy ${k}: ${a.n ? OUTCOME_NAME.map((o, i) => `${o} ${pct(a.counts[i], a.n)}`).join(", ") : "no songs"}, ${a.n} songs`);
    if (!a.n) {
      g.append("circle").attr("r", r).attr("fill", "none").attr("stroke", "#666").attr("stroke-dasharray", "3 5");
    } else {
      let start = 0;
      a.counts.forEach((c, i) => {
        if (!c) return;
        const end = start + (2 * Math.PI * c) / a.n;
        g.append("path").attr("d", arc({innerRadius: r - 6, outerRadius: r + 6, startAngle: start, endAngle: end}))
          .attr("fill", OUTCOME_COLOR[i]).attr("opacity", a.n < MIN_N ? 0.3 : 1);
        start = end;
      });
    }
    if (s.threshold === k) {
      g.append("circle").attr("r", r + 8.5).attr("fill", "none").attr("stroke", ACCENT).attr("stroke-width", 1.6);
      g.append("circle").attr("r", r - 8.5).attr("fill", "none").attr("stroke", ACCENT).attr("stroke-width", 1.2);
    }
    if (k === energy) g.append("circle").attr("r", r + 10.5).attr("fill", "none").attr("stroke", INK).attr("stroke-dasharray", "3 3");
    g.append("circle").attr("r", r).attr("fill", "none").attr("stroke", "transparent").attr("stroke-width", 19);
    const rows = a.n ? OUTCOME_NAME.map((o, i) => [o, `${pct(a.counts[i], a.n)} (${a.counts[i]})`]) : [["Songs", "none"]];
    rows.push(["Songs", String(a.n)]);
    if (a.n && a.n < MIN_N) rows.push(["Note", `under ${MIN_N} songs`]);
    const show = (e) => tip.show(e.currentTarget.firstChild, `${DECKS[j]} · energy ${k} (${ENERGY[k - 1].toLowerCase()})`, rows);
    g.on("pointerenter", show).on("focus", show).on("pointerleave blur", () => tip.hide()).on("click", () => onPick(k))
      .on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(k); } });
  }
  // Centre label in the person's colour; tonearm resting on the tipping-point groove.
  svg.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 34).attr("fill", PERSON_COLOR[person] ?? "#3a3a3a");
  svg.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 4).attr("fill", SURFACE);
  svg.append("text").attr("x", 14).attr("y", 20).attr("font-size", 10).attr("fill", FAINT).text("Energy 1 inside → 5 outside");
  svg.append("circle").attr("cx", px).attr("cy", py).attr("r", 16).attr("fill", "#333").attr("stroke", "#666");
  const arm = svg.append("g").attr("aria-hidden", "true").attr("transform", `rotate(${armAngle(s.threshold)} ${px} ${py})`);
  arm.append("line").attr("x1", px).attr("y1", py).attr("x2", px + ARM - 8).attr("y2", py).attr("stroke", "#0b0b0b").attr("stroke-width", 8).attr("stroke-linecap", "round");
  arm.append("line").attr("x1", px).attr("y1", py).attr("x2", px + ARM - 8).attr("y2", py).attr("stroke", "#c3c3c3").attr("stroke-width", 3.4).attr("stroke-linecap", "round");
  arm.append("circle").attr("cx", px + ARM).attr("cy", py).attr("r", 4.5).attr("fill", s.threshold ? ACCENT : "#777").attr("stroke", SURFACE).attr("stroke-width", 1.5);
  svg.append("circle").attr("cx", px).attr("cy", py).attr("r", 5).attr("fill", "#aaa");
  card.append(svg.node());
  if (animate) animateStoryArm(arm, j, s.threshold);

  const read = el("div", "fg-read");
  read.append(el("strong", "", s.threshold ? `Tipping point: energy ${s.threshold}` : !s.n ? "No songs" : !s.pairs ? "Too few songs" : "No tipping point"), document.createTextNode(explain(s)));
  if (s.threshold) {
    const a = s.levels[s.threshold - 2], b = s.levels[s.threshold - 1];
    read.append(el("div", "", `Distracted vs helped: E${s.threshold - 1} ${pct(a.counts[0], a.n)} vs ${pct(a.counts[2], a.n)} → E${s.threshold} ${pct(b.counts[0], b.n)} vs ${pct(b.counts[2], b.n)}.`));
  }
  const key = el("div", "fg-key");
  for (let k = 1; k <= 5; k++) {
    const a = s.levels[k - 1];
    const b = el("button", s.threshold === k ? "cross" : "");
    b.type = "button";
    b.dataset.link = linkKey({energy: k});
    b.setAttribute("aria-pressed", String(k === energy));
    b.append(document.createTextNode(`E${k}`), el("small", "", `n ${a.n}${a.n && a.n < MIN_N ? "*" : ""}`));
    b.addEventListener("click", () => onPick(k));
    key.append(b);
  }
  card.append(read, key);
  return card;
}

function detail(ss, person) {
  const box = el("div", "fg-detail");
  box.setAttribute("aria-live", "polite");
  box.append(el("p", "gc-side-title", `Energy ${energy} (${ENERGY[energy - 1].toLowerCase()}): familiar vs less familiar`));
  const grid = el("div", "fg-detail-grid");
  ss.forEach((s, j) => {
    const a = s.levels[energy - 1];
    const c = el("div", "fg-res");
    c.append(el("div", "t", DECKS[j]));
    if (!a.n) { c.append(el("div", "t", "No songs at this energy")); grid.append(c); return; }
    c.append(el("div", "v", pct(a.counts[0], a.n)), el("div", "t", `distracted · ${pct(a.counts[1], a.n)} no effect · ${pct(a.counts[2], a.n)} helped · n ${a.n}${a.n < MIN_N ? ", too few" : ""}`));
    const det = el("details");
    det.append(el("summary", "", `View ${a.n} songs`));
    const ul = el("ul", "fg-songs");
    for (const d of a.songs) {
      const li = el("li");
      li.append(el("span", "", `${person === "Everyone" ? `${d.name} · ` : ""}${d.song} · ${d.activity}`), el("span", "f", `focus ${d.focus}`));
      ul.append(li);
    }
    det.append(ul);
    c.append(det);
    grid.append(c);
  });
  box.append(grid);
  return box;
}

// Dashboard mode (`lock: true`): the dashboard has already filtered the rows, so the
// controls that repeat a dashboard filter are hidden and follow the dashboard instead
// ("all", or its activity). The story never passes it.
// `energy` / `onEnergy`: the dashboard's energy filter, kept in sync with this chart's pick.
export function familiarityGroove(allRows, {person = "Everyone", width = 760, lock = false, energy: pickedEnergy = null, onEnergy} = {}) {
  const wrap = el("div");
  if (lock) { demand = "All tasks"; lyr = "All music"; if (pickedEnergy != null) energy = pickedEnergy; }
  const render = () => {
    const m = model(allRows, {demand, lyr});
    const ss = m.by.get(person);
    const controls = el("div", "chart-controls");
    if (!lock) controls.append(pills(Object.keys(DEMAND), demand, (v) => { demand = v; render(); }, "Focus required"),
      pills(Object.keys(LYR), lyr, (v) => { lyr = v; render(); }, "Lyrics"));
    const c2 = el("div", "chart-controls");
    const key = el("div", "chart-key");
    OUTCOME_NAME.forEach((o, i) => {
      const k = el("span", "key-item");
      k.append(Object.assign(el("i"), {style: `background:${OUTCOME_COLOR[i]}`}), document.createTextNode(`${o} (${["1–2", "3", "4–5"][i]})`));
      key.append(k);
    });
    const tp = el("span", "key-item");
    tp.append(Object.assign(el("i"), {style: `background:transparent;border:2px solid ${ACCENT}`}), document.createTextNode("Tipping point"));
    key.append(tp);
    c2.append(key);
    const ctl = el("div");
    ctl.append(controls, c2);

    const plot = el("div", "fg");
    const tip = hoverTip(plot);
    const decks = el("div", "fg-decks");
    decks.append(...ss.map((s, j) => deck(s, j, person, tip, (k) => { energy = k; if (onEnergy) onEnergy(k); else render(); }, !lock)));
    plot.prepend(chips(m, person), decks);
    plot.append(detail(ss, person));
    wrap.replaceChildren(figure({
      title: headline(m, person),
      sub: person === "Everyone"
        ? "Everyone pools all our songs. Pick a person to see their own tipping point."
        : "Read each groove clockwise from 12 o’clock: distracted, no effect, helped.",
      controls: ctl,
      plot,
      credit: CREDITS.q4b,
      note: `Tipping point = the first step up in energy where distraction goes from ≤ help to > help, with at least ${MIN_N} songs at both levels. It can recover at higher energy; it isn’t a validated personal limit. Familiar = very or extremely familiar. Greyed grooves and * have under ${MIN_N} songs; dashed grooves have none. “Hard (4–5)” leaves out Exercise. Manavpreet isn’t used for the headline (his ratings look templated). Self-rated: linked to, not caused by.`
    }));
  };
  render();
  return wrap;
}
