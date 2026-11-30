// One-screen dashboard: a filter rail plus four linked tiles (one per chapter),
// a KPI strip, a headline that rewrites itself, and a Top Tracks list.
//
// Linked views (crossfilter): every tile is filtered by every active filter
// EXCEPT its own dimension, so a tile keeps showing its alternatives while it
// highlights the current pick. Clicking a mark sets that tile's filter for the
// whole page. Hovering a person highlights them in every view.
import * as d3 from "npm:d3";
import {PEOPLE, PERSON_COLOR, MIN_N, ACCENT, hoverTip, fmt} from "./theme.js";

// ---------- vocabulary ----------
const LYR = {Yes: "#e76624", No: "#338ced"}; // validated pair (see DESIGN_NOTES, rings)
const WANTED = "#4c95e8", PLAYED = "#c4841a"; // validated pair (mood chart)
const TASKS = ["Easy", "Medium", "Hard"];
const ACTS = ["Studying", "Chores", "Commuting", "Relaxing", "Socializing", "Exercising", "Other"];
const ACT_PHRASE = {Studying: "while studying", Chores: "doing chores", Commuting: "while commuting", Relaxing: "while relaxing", Socializing: "while socializing", Exercising: "while exercising", Other: "during other activities"};
const TIMES = ["Early Morning", "Late Morning", "Early Afternoon", "Late Afternoon", "Early Evening", "Late Evening"];
const actOf = (d) => ({"Relaxing or hobbies": "Relaxing", "Sleeping": "Other", "Listening to music": "Other"})[d.activity] ?? d.activity;
const timeOf = (d) => (d.time === "Late Night" ? "Late Evening" : d.time);
const genreOf = (d) => (!d.genre || d.genre === "Unsure" ? "Other" : d.genre);

const share = (r, f) => (r.length ? r.filter(f).length / r.length : NaN);
const pct = (v) => (Number.isNaN(v) || v == null ? "–" : `${Math.round(v * 100)}%`);

// The measure toggle changes what every tile shows. `better` = +1 when higher is better.
const MEASURES = {
  focus: {label: "Focus", short: "average focus", get: (r) => d3.mean(r, (d) => d.focus), domain: [1, 5], f: (v) => fmt(v), better: 1, thr: 0.3,
    verb: {pl: "focus best", sg: "focuses best", g: "with"}, peak: "Focus peaks"},
  helped: {label: "% helped", short: "of songs helped focus", get: (r) => share(r, (d) => d.focus >= 4), domain: [0, 1], f: pct, better: 1, thr: 0.1,
    verb: {pl: "get the most help", sg: "gets the most help", g: "from"}, peak: "Help peaks"},
  distracted: {label: "% distracted", short: "of songs distracted", get: (r) => share(r, (d) => d.focus <= 2), domain: [0, 1], f: pct, better: -1, thr: 0.1,
    verb: {pl: "get distracted least", sg: "gets distracted least", g: "by"}, peak: "Distraction is lowest"},
  fit: {label: "Fit", short: "average fit", get: (r) => d3.mean(r, (d) => d.fit), domain: [1, 5], f: (v) => fmt(v), better: 1, thr: 0.3,
    verb: {pl: "find the best fit", sg: "finds the best fit", g: "in"}, peak: "Fit peaks"}
};

const fresh = () => ({person: "Everyone", measure: "focus", task: new Set(), lyrics: "All", act: new Set(), tod: new Set(), genre: null, energy: null, mismatch: null, noEx: false});

function pass(d, skip = [], s) {
  const no = (k) => !skip.includes(k);
  if (no("person") && s.person !== "Everyone" && d.name !== s.person) return false;
  if (no("task") && s.task.size && !s.task.has(d.task)) return false;
  if (no("lyrics") && s.lyrics !== "All" && d.lyrics !== (s.lyrics === "With" ? "Yes" : "No")) return false;
  if (no("act") && s.act.size && !s.act.has(d.act)) return false;
  if (no("tod") && s.tod.size && !s.tod.has(d.tod)) return false;
  if (no("genre") && s.genre && d.g !== s.genre) return false;
  if (no("energy") && s.energy != null && d.energy !== s.energy) return false;
  if (no("mismatch") && s.mismatch != null && d.mismatch !== s.mismatch) return false;
  if (s.noEx && d.exercise) return false;
  return true;
}

// ---------- tiny DOM helpers ----------
const SVGNS = "http://www.w3.org/2000/svg";
function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function s(tag, attrs = {}, text) {
  const e = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
}
function btn(label, {on = false, key, onClick, cls = "chip", dot, count, person}) {
  const b = h("button", cls);
  b.type = "button";
  b.setAttribute("aria-pressed", on ? "true" : "false");
  if (key) b.dataset.key = key;
  if (person) b.dataset.person = person;
  if (dot) { const i = h("i", "dot"); i.style.background = dot; b.append(i); }
  b.append(label);
  if (count != null) b.append(h("small", null, count));
  b.addEventListener("click", onClick);
  return b;
}
// Make an SVG group behave like a button (keyboard + screen reader).
function clickable(g, label, pressed, onClick, key) {
  g.setAttribute("tabindex", "0");
  g.setAttribute("role", "button");
  g.setAttribute("aria-label", label);
  g.setAttribute("aria-pressed", pressed ? "true" : "false");
  if (key) g.dataset.key = key;
  g.classList.add("hit");
  g.addEventListener("click", onClick);
  g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(e); } });
}
const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const textOn = (bg) => (1.05 / (lum(bg) + 0.05) >= (lum(bg) + 0.05) / 0.0631 ? "#ffffff" : "#121212");
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const steps = (n) => `${n} step${n === 1 ? "" : "s"}`;
const listText = (a) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a.at(-1)}` : a[0] ?? "");

// Brighter = better, whatever the measure. One hue (the intro indigo), dark → light.
// Headlines only name a winner with at least this many songs (small groups swing wildly).
const HEAD_MIN = 15;
// Tile titles name a winner only from groups this big, and never the catch-all "Other".
const TITLE_MIN = 10;

const RAMP = d3.interpolateLab("#23244a", "#c9caff");

// ---------- the dashboard ----------
export function dashboard(raw) {
  const rows = raw.map((d) => ({...d, act: actOf(d), tod: timeOf(d), g: genreOf(d)}));
  const GENRES = [...new Set(rows.map((d) => d.g))];
  let S = fresh();
  let hover = null;
  let width = 1000;

  const root = h("div", "dash");
  const rail = h("aside", "dash-rail");
  rail.setAttribute("aria-label", "Filters");
  const main = h("div", "dash-main");
  const head = h("header", "dash-head");
  head.setAttribute("aria-live", "polite");
  const chips = h("div", "dash-chips");
  const kpis = h("div", "dash-kpis");
  const grid = h("div", "dash-grid");
  const tracks = h("section", "tile tracks");
  main.append(head, chips, kpis, grid, tracks);
  root.append(rail, main);

  const M = () => MEASURES[S.measure];
  const filtered = (skip = []) => rows.filter((d) => pass(d, skip, S));
  const set = (patch) => { S = {...S, ...patch}; render(); };
  const toggleIn = (k, v) => { const n = new Set(S[k]); n.has(v) ? n.delete(v) : n.add(v); set({[k]: n}); };
  const setHover = (p) => { hover = p; applyHover(); };
  function applyHover() {
    root.querySelectorAll("[data-person]").forEach((e) => e.classList.toggle("dim", !!hover && e.dataset.person !== hover));
  }
  const hoverable = (e, p) => {
    e.dataset.person = p;
    e.addEventListener("pointerenter", () => setHover(p));
    e.addEventListener("pointerleave", () => setHover(null));
    e.addEventListener("focus", () => setHover(p));
    e.addEventListener("blur", () => setHover(null));
  };

  // ---------- rail ----------
  function group(label, ...kids) {
    const g = h("div", "rail-group");
    g.append(h("h3", null, label));
    const c = h("div", "chips");
    c.append(...kids);
    g.append(c);
    return g;
  }
  function shuffle() {
    const pick = (a) => a[Math.floor(Math.random() * a.length)];
    for (let i = 0; i < 60; i++) {
      const t = {...fresh(), measure: S.measure, person: pick(["Everyone", ...PEOPLE])};
      if (Math.random() < 0.7) t.task = new Set([pick(TASKS)]);
      if (Math.random() < 0.4) t.lyrics = pick(["With", "Without"]);
      if (Math.random() < 0.4) t.act = new Set([pick(ACTS)]);
      if (Math.random() < 0.25) t.tod = new Set([pick(TIMES)]);
      if (rows.filter((d) => pass(d, [], t)).length >= 40) { S = t; return render(); }
    }
  }
  function railContent() {
    const keep = {person: S.person, measure: S.measure};
    const presets = h("div", "rail-group");
    presets.append(h("h3", null, "Quick mixes"));
    const pc = h("div", "chips");
    pc.append(
      btn("Hard tasks", {key: "p-hard", onClick: () => { S = {...fresh(), ...keep, task: new Set(["Hard"]), noEx: true}; render(); }}),
      btn("Hard, no lyrics", {key: "p-hardnl", onClick: () => { S = {...fresh(), ...keep, task: new Set(["Hard"]), lyrics: "Without", noEx: true}; render(); }}),
      btn("Easy tasks", {key: "p-easy", onClick: () => { S = {...fresh(), ...keep, task: new Set(["Easy"])}; render(); }}),
      btn("Shuffle", {key: "p-shuffle", cls: "chip loud", onClick: shuffle})
    );
    presets.append(pc);

    const countBy = (skip, f) => d3.rollup(filtered([skip]), (v) => v.length, f);
    const pN = countBy("person", (d) => d.name);
    const tN = countBy("task", (d) => d.task);
    const aN = countBy("act", (d) => d.act);
    const oN = countBy("tod", (d) => d.tod);

    const people = [btn("Everyone", {on: S.person === "Everyone", key: "r-p-all", onClick: () => set({person: "Everyone"})})];
    for (const p of PEOPLE) {
      const b = btn(p, {on: S.person === p, key: `r-p-${p}`, dot: PERSON_COLOR[p], count: pN.get(p) ?? 0, onClick: () => set({person: S.person === p ? "Everyone" : p})});
      hoverable(b, p);
      people.push(b);
    }

    const ex = h("label", "rail-check");
    const cb = h("input");
    cb.type = "checkbox";
    cb.checked = S.noEx;
    cb.dataset.key = "r-noex";
    cb.addEventListener("change", () => set({noEx: cb.checked}));
    ex.append(cb, document.createTextNode("Leave out exercise"));
    const exNote = h("p", "rail-note", "Workouts need physical focus, not mental focus, so the story leaves them out of hard-task results.");

    return [
      h("h2", "rail-title", "Mix your Wrapped"),
      presets,
      group("Whose Wrapped?", ...people),
      group("Show", ...Object.entries(MEASURES).map(([k, m]) => btn(m.label, {on: S.measure === k, key: `r-m-${k}`, cls: "chip seg-chip", onClick: () => set({measure: k})}))),
      group("Task difficulty", ...TASKS.map((t) => btn(t, {on: S.task.has(t), key: `r-t-${t}`, count: tN.get(t) ?? 0, onClick: () => toggleIn("task", t)}))),
      group("Lyrics", ...["All", "With", "Without"].map((l) => btn(l === "All" ? "Any" : `${l} lyrics`, {on: S.lyrics === l, key: `r-l-${l}`, cls: "chip seg-chip", dot: l === "With" ? LYR.Yes : l === "Without" ? LYR.No : null, onClick: () => set({lyrics: l})}))),
      group("Activity", ...ACTS.map((a) => btn(a, {on: S.act.has(a), key: `r-a-${a}`, count: aN.get(a) ?? 0, onClick: () => toggleIn("act", a)}))),
      group("Time of day", ...TIMES.map((t) => btn(t, {on: S.tod.has(t), key: `r-o-${t}`, count: oN.get(t) ?? 0, onClick: () => toggleIn("tod", t)}))),
      ex, exNote
    ];
  }

  // ---------- headline ----------
  function headline() {
    const r = filtered();
    const m = M();
    const who = S.person === "Everyone" ? "we" : S.person;
    const verb = S.person === "Everyone" ? m.verb.pl : m.verb.sg;
    const ctx = [];
    if (S.task.size && S.task.size < 3) ctx.push(`on ${listText([...S.task].map((t) => t.toLowerCase()))} tasks`);
    if (S.act.size === 1) ctx.push(ACT_PHRASE[[...S.act][0]]);
    const lead = ctx.length ? `${cap(ctx.join(", "))}, ${who}` : cap(who);
    const rank = (pairs) => pairs.filter(([, o]) => o.n >= HEAD_MIN && !Number.isNaN(o.v)).sort((a, b) => m.better * (b[1].v - a[1].v) || b[1].n - a[1].n);
    const stat = (v) => ({n: v.length, v: m.get(v)});
    let title, sub;
    if (!S.genre) {
      const byG = rank(d3.rollups(r, stat, (d) => d.g)).filter(([g]) => g !== "Other");
      if (byG.length) {
        const [g, o] = byG[0];
        title = `${lead} ${verb} ${m.verb.g} ${g}.`;
        sub = `${m.f(o.v)} ${m.short} across ${o.n} ${g} songs, vs ${m.f(m.get(r))} across all ${r.length.toLocaleString()} songs in this mix.`;
      }
    }
    if (!title) {
      const byE = rank(d3.rollups(r, stat, (d) => d.energy));
      if (byE.length) {
        const [e, o] = byE[0];
        const what = S.genre ? `${S.genre} songs` : "songs";
        title = `${lead} ${verb} at energy ${e}${S.genre ? ` when it’s ${S.genre}` : ""}.`;
        sub = `${m.f(o.v)} ${m.short} across ${o.n} songs at energy ${e}, vs ${m.f(m.get(r))} for all ${r.length} ${what} in this mix.`;
      }
    }
    if (!title) {
      title = "Not enough songs in this mix.";
      sub = `Every group has fewer than ${HEAD_MIN} songs. Remove a filter to see a result.`;
    }
    return [h("h1", "dash-title", title), h("p", "dash-sub", sub)];
  }

  // ---------- active filter chips ----------
  function activeChips() {
    const out = [];
    const add = (label, clear) => out.push(btn(`${label} ×`, {cls: "chip active", onClick: clear, key: `x-${label}`}));
    if (S.person !== "Everyone") add(S.person, () => set({person: "Everyone"}));
    for (const t of S.task) add(`${t} tasks`, () => toggleIn("task", t));
    if (S.lyrics !== "All") add(`${S.lyrics} lyrics`, () => set({lyrics: "All"}));
    for (const a of S.act) add(a, () => toggleIn("act", a));
    for (const t of S.tod) add(t, () => toggleIn("tod", t));
    if (S.genre) add(S.genre, () => set({genre: null}));
    if (S.energy != null) add(`Energy ${S.energy}`, () => set({energy: null}));
    if (S.mismatch != null) add(`Energy ${S.mismatch > 0 ? "+" : S.mismatch < 0 ? "−" : "±"}${Math.abs(S.mismatch)} vs wanted`, () => set({mismatch: null}));
    if (S.noEx) add("No exercise", () => set({noEx: false}));
    const n = filtered().length;
    const count = h("span", "dash-count");
    count.innerHTML = `<b>${n.toLocaleString()}</b> of ${rows.length.toLocaleString()} songs`;
    const res = out.length ? [btn("Clear all", {cls: "chip ghost", key: "x-all", onClick: () => { S = {...fresh(), measure: S.measure}; render(); }})] : [h("span", "dash-hint", "Click any bar, row, cell or line to filter every chart.")];
    return [count, ...out, ...res];
  }

  // ---------- KPI strip ----------
  function kpiTiles() {
    const r = filtered();
    const top = (f) => d3.greatest(d3.rollups(r, (v) => v.length, f), (o) => o[1]);
    const g = top((d) => d.g), a = top((d) => d.artist || "Unknown");
    const k = (label, value, note) => {
      const t = h("div", "kpi");
      t.append(h("span", "kpi-label", label), h("strong", "kpi-val", value));
      if (note) t.append(h("span", "kpi-note", note));
      return t;
    };
    return [
      k("Songs", r.length.toLocaleString()),
      k("Average focus", fmt(d3.mean(r, (d) => d.focus)), "out of 5"),
      k("Helped focus", pct(share(r, (d) => d.focus >= 4)), "rated 4–5"),
      k("Distracted", pct(share(r, (d) => d.focus <= 2)), "rated 1–2"),
      k("Most-played genre", g ? g[0] : "–", g ? `${g[1]} songs` : null),
      k("Most-played artist", a ? a[0] : "–", a ? `${a[1]} songs` : null)
    ];
  }

  // ---------- tile shell ----------
  function tile(field, kicker, title, sub) {
    const t = h("section", `tile ${field}`);
    const hd = h("header", "tile-head");
    hd.append(h("p", "kicker", kicker), h("h2", null, title));
    const body = h("div", "tile-body");
    if (sub) body.append(h("p", "tile-sub", sub));
    t.append(hd, body);
    return {t, body};
  }
  const innerW = () => {
    const cols = width >= 860 ? 2 : 1;
    grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    return Math.max(260, (width - 16 * (cols - 1)) / cols - 32);
  };
  const yScale = (m, h0, h1) => d3.scaleLinear().domain(m.domain).range([h0, h1]);
  const yTicks = (m) => (m.domain[1] === 1 ? [0, 0.5, 1] : [1, 2, 3, 4, 5]);
  const tickF = (m) => (m.domain[1] === 1 ? (v) => `${v * 100}%` : (v) => v);

  // A. Chapter 1: lyrics vs no lyrics, by activity (dumbbell).
  function tileA(w) {
    const m = M();
    const base = filtered(["act", "lyrics"]).filter((d) => S.person !== "Everyone" || d.name !== "Manavpreet");
    const data = ACTS.map((a) => {
      const r = base.filter((d) => d.act === a);
      const y = r.filter((d) => d.lyrics === "Yes"), n = r.filter((d) => d.lyrics === "No");
      const st = (v) => ({n: v.length, v: v.length >= MIN_N ? m.get(v) : NaN});
      return {a, need: d3.mean(r, (d) => d.need), Yes: st(y), No: st(n), total: r.length};
    }).filter((o) => o.total).sort((p, q) => (q.need ?? 0) - (p.need ?? 0));

    const gaps = data.filter((o) => o.Yes.n >= TITLE_MIN && o.No.n >= TITLE_MIN && o.a !== "Other").map((o) => ({...o, gap: m.better * (o.No.v - o.Yes.v)}));
    const big = d3.greatest(gaps, (o) => Math.abs(o.gap));
    const title = !big ? "Not enough songs with and without lyrics to compare"
      : big.gap >= m.thr ? `No lyrics wins most ${ACT_PHRASE[big.a]}`
      : big.gap <= -m.thr ? `Lyrics help most ${ACT_PHRASE[big.a]}`
      : "Lyrics barely change anything in this mix";
    const {t, body} = tile("q1", "Chapter 1 · Lyrics", title, "Each row is an activity, the most focus-demanding at the top. Click a row to filter by activity, or a dot to filter by lyrics.");

    const L = Math.min(108, w * 0.3), R = 44, rowH = 26, top = 4;
    const x = yScale(m, L, w - R);
    const H = top + data.length * rowH + 26;
    const svg = s("svg", {width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "group", "aria-label": "Lyrics versus no lyrics by activity"});
    for (const v of yTicks(m)) {
      svg.append(s("line", {x1: x(v), x2: x(v), y1: top, y2: H - 22, stroke: "#2a2a2a"}));
      svg.append(s("text", {x: x(v), y: H - 6, "text-anchor": "middle", class: "tick"}, tickF(m)(v)));
    }
    const tip = hoverTip(body);
    data.forEach((o, i) => {
      const y = top + i * rowH + rowH / 2;
      const on = S.act.has(o.a);
      const g = s("g", {class: S.act.size && !on ? "faded" : null});
      g.append(s("rect", {x: 0, y: y - rowH / 2, width: w, height: rowH, rx: 4, class: on ? "row-bg on" : "row-bg"}));
      g.append(s("text", {x: 6, y: y + 4, class: on ? "lab on" : "lab"}, o.a));
      const vs = ["Yes", "No"].filter((k) => !Number.isNaN(o[k].v));
      if (vs.length === 2) g.append(s("line", {x1: x(o.Yes.v), x2: x(o.No.v), y1: y, y2: y, stroke: "#5a5a5a", "stroke-width": 2}));
      if (!vs.length) g.append(s("text", {x: x(m.domain[0]) + 4, y: y + 4, class: "tick"}, `fewer than ${MIN_N} songs each`));
      for (const k of vs) {
        const c = s("circle", {cx: x(o[k].v), cy: y, r: 7, fill: LYR[k], stroke: "#121212", "stroke-width": 2, class: "dotmark"});
        c.addEventListener("click", (e) => { e.stopPropagation(); const l = k === "Yes" ? "With" : "Without"; set({lyrics: S.lyrics === l ? "All" : l}); });
        g.append(c);
      }
      clickable(g, `${o.a}: filter by this activity`, on, () => toggleIn("act", o.a), `a-${o.a}`);
      const show = () => tip.show(g.querySelector(".row-bg"), o.a, [["With lyrics", `${m.f(o.Yes.v)} (${o.Yes.n} songs)`], ["Without lyrics", `${m.f(o.No.v)} (${o.No.n} songs)`], ["Focus required", `${fmt(o.need)} / 5`]]);
      g.addEventListener("pointerenter", show);
      g.addEventListener("focus", show);
      g.addEventListener("pointerleave", () => tip.hide());
      g.addEventListener("blur", () => tip.hide());
      svg.append(g);
    });
    body.append(svg, key([[LYR.Yes, "With lyrics"], [LYR.No, "Without lyrics"]], S.person === "Everyone" ? "Everyone view leaves out Manavpreet, who logged no instrumental songs." : null));
    return t;
  }

  // B. Chapter 2: energy played vs wanted (mismatch bars).
  function tileB(w) {
    const m = M();
    const base = filtered(["mismatch"]);
    const bins = d3.range(-3, 4).map((b) => {
      const r = base.filter((d) => d.mismatch === b);
      return {b, n: r.length, v: r.length >= MIN_N ? m.get(r) : NaN};
    });
    const valid = bins.filter((o) => o.n >= TITLE_MIN);
    const best = valid.length ? valid.reduce((a, o) => (m.better * (o.v - a.v) > 0 ? o : a)) : null;
    const desc = (b) => (b === 0 ? "exactly the energy wanted" : b < 0 ? `${steps(-b)} calmer than wanted` : `${steps(b)} more intense than wanted`);
    const title = best ? `${m.peak} when music is ${desc(best.b)}` : "Not enough songs to compare";
    const {t, body} = tile("q2", "Chapter 2 · Energy", title, "Song energy minus the energy the listener wanted. Click a bar to filter.");

    const wanted = d3.mean(base, (d) => d.wanted), played = d3.mean(base, (d) => d.energy);
    const pair = h("div", "e-pair");
    for (const [c, l, v] of [[WANTED, "Energy wanted", wanted], [PLAYED, "Energy played", played]]) {
      const p = h("div", "e-pill");
      const i = h("i", "dot");
      i.style.background = c;
      p.append(i, h("span", null, l), h("b", null, fmt(v)));
      pair.append(p);
    }
    body.append(pair);

    const H = 176, top = 14, bot = 40, L = 34;
    const x = d3.scaleBand().domain(bins.map((o) => o.b)).range([L, w]).padding(0.22);
    const y = yScale(m, H - bot, top);
    const svg = s("svg", {width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "group", "aria-label": "Focus by energy mismatch"});
    for (const v of yTicks(m)) {
      svg.append(s("line", {x1: L, x2: w, y1: y(v), y2: y(v), stroke: "#2a2a2a"}));
      svg.append(s("text", {x: L - 6, y: y(v) + 4, "text-anchor": "end", class: "tick"}, tickF(m)(v)));
    }
    const tip = hoverTip(body);
    for (const o of bins) {
      const on = S.mismatch === o.b;
      const g = s("g", {class: S.mismatch != null && !on ? "faded" : null});
      g.append(s("rect", {x: x(o.b) - 4, y: top, width: x.bandwidth() + 8, height: H - bot - top, fill: "transparent"}));
      if (!Number.isNaN(o.v)) {
        const y0 = y(m.domain[0]);
        g.append(s("rect", {x: x(o.b), y: y(o.v), width: x.bandwidth(), height: Math.max(1, y0 - y(o.v)), rx: 4, fill: best && o.b === best.b ? ACCENT : "#8a8f98", class: on ? "bar on" : "bar"}));
        if (best && o.b === best.b) g.append(s("text", {x: x(o.b) + x.bandwidth() / 2, y: y(o.v) - 6, "text-anchor": "middle", class: "val"}, m.f(o.v)));
      } else {
        g.append(s("text", {x: x(o.b) + x.bandwidth() / 2, y: H - bot - 6, "text-anchor": "middle", class: "tick"}, "–"));
      }
      g.append(s("text", {x: x(o.b) + x.bandwidth() / 2, y: H - bot + 16, "text-anchor": "middle", class: on ? "lab on" : "lab"}, o.b > 0 ? `+${o.b}` : o.b < 0 ? `−${-o.b}` : "0"));
      clickable(g, `Energy ${desc(o.b)}: filter`, on, () => set({mismatch: on ? null : o.b}), `b-${o.b}`);
      const show = () => tip.show(g.firstChild, cap(desc(o.b)), [[m.label, m.f(o.v)], ["Songs", o.n]]);
      g.addEventListener("pointerenter", show);
      g.addEventListener("focus", show);
      g.addEventListener("pointerleave", () => tip.hide());
      g.addEventListener("blur", () => tip.hide());
      svg.append(g);
    }
    svg.append(s("text", {x: L, y: H - 4, class: "tick"}, "← calmer than wanted"));
    svg.append(s("text", {x: w, y: H - 4, "text-anchor": "end", class: "tick"}, "more intense →"));
    body.append(svg);
    return t;
  }

  // C. Chapter 3: genre × task difficulty heatmap.
  function tileC(w) {
    const m = M();
    const base = filtered(["genre", "task"]);
    const cell = (r) => ({n: r.length, v: r.length >= MIN_N ? m.get(r) : NaN});
    const gs = GENRES.map((g) => {
      const r = base.filter((d) => d.g === g);
      return {g, all: cell(r), by: Object.fromEntries(TASKS.map((t) => [t, cell(r.filter((d) => d.task === t))]))};
    }).filter((o) => o.all.n).sort((a, b) => {
      const av = Number.isNaN(a.all.v) ? -Infinity : m.better * a.all.v, bv = Number.isNaN(b.all.v) ? -Infinity : m.better * b.all.v;
      return bv - av;
    });
    const bestIn = (t) => d3.greatest(gs.filter((o) => o.by[t].n >= TITLE_MIN && o.g !== "Other"), (o) => m.better * o.by[t].v);
    const bh = bestIn("Hard"), be = bestIn("Easy");
    const title = bh && be && bh.g !== be.g ? `${bh.g} wins hard tasks, ${be.g} wins easy ones`
      : bh ? `${bh.g} leads on hard tasks` : be ? `${be.g} leads on easy tasks` : "Not enough songs per genre";
    const {t, body} = tile("q3", "Chapter 3 · Genre", title, "Brighter means better on the chosen measure. Click a genre, a column, or a cell to filter.");

    const vals = gs.flatMap((o) => TASKS.map((t) => o.by[t].v)).filter((v) => !Number.isNaN(v));
    const [lo, hi] = vals.length ? d3.extent(vals) : [0, 1];
    const tOf = (v) => { const k = hi > lo ? (v - lo) / (hi - lo) : 0.5; return m.better > 0 ? k : 1 - k; };
    const L = Math.min(112, w * 0.32), cellH = 21, top = 22, gap = 2;
    const cw = (w - L) / 3;
    const H = top + gs.length * (cellH + gap) + 4;
    const svg = s("svg", {width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "group", "aria-label": "Genre by task difficulty"});
    TASKS.forEach((tk, j) => {
      const on = S.task.has(tk);
      const g = s("g", {class: S.task.size && !on ? "faded" : null});
      g.append(s("rect", {x: L + j * cw, y: 0, width: cw, height: top - 4, fill: "transparent"}));
      g.append(s("text", {x: L + j * cw + cw / 2, y: 14, "text-anchor": "middle", class: on ? "lab on" : "lab"}, tk));
      clickable(g, `${tk} tasks: filter`, on, () => toggleIn("task", tk), `c-t-${tk}`);
      svg.append(g);
    });
    const tip = hoverTip(body);
    gs.forEach((o, i) => {
      const y = top + i * (cellH + gap);
      const on = S.genre === o.g;
      const row = s("g", {class: S.genre && !on ? "faded" : null});
      row.append(s("rect", {x: 0, y, width: L - 4, height: cellH, fill: "transparent"}));
      row.append(s("text", {x: 6, y: y + cellH / 2 + 4, class: on ? "lab on" : "lab"}, o.g));
      clickable(row, `${o.g}: filter by genre`, on, () => set({genre: on ? null : o.g}), `c-g-${o.g}`);
      svg.append(row);
      TASKS.forEach((tk, j) => {
        const c = o.by[tk];
        const ok = !Number.isNaN(c.v);
        const fill = ok ? RAMP(tOf(c.v)) : "#1a1a1a";
        const sel = on && S.task.has(tk);
        const g = s("g", {class: (S.genre && !on) || (S.task.size && !S.task.has(tk)) ? "faded cellg" : "cellg"});
        g.append(s("rect", {x: L + j * cw + gap / 2, y, width: cw - gap, height: cellH, rx: 3, fill, stroke: sel ? "#fff" : "none", "stroke-width": 2}));
        g.append(s("text", {x: L + j * cw + cw / 2, y: y + cellH / 2 + 4, "text-anchor": "middle", class: "cellv", fill: ok ? textOn(d3.color(fill).formatHex()) : "#8a8f98"}, ok ? m.f(c.v) : "–"));
        g.addEventListener("click", () => {
          if (sel) set({genre: null, task: new Set()});
          else set({genre: o.g, task: new Set([tk])});
        });
        g.addEventListener("pointerenter", () => tip.show(g.firstChild, `${o.g}, ${tk.toLowerCase()} tasks`, [[m.label, ok ? m.f(c.v) : `fewer than ${MIN_N} songs`], ["Songs", c.n]]));
        g.addEventListener("pointerleave", () => tip.hide());
        svg.append(g);
      });
    });
    body.append(svg);
    const legend = h("div", "ramp-key");
    legend.append(h("span", null, "Worse"), Object.assign(h("i", "ramp"), {style: `background: linear-gradient(90deg, ${RAMP(0)}, ${RAMP(1)})`}), h("span", null, "Better"), h("span", "faint", `– = fewer than ${MIN_N} songs`));
    body.append(legend);
    return t;
  }

  // D. Chapter 4: everyone's own energy curve (one line per person).
  function tileD(w) {
    const m = M();
    const base = filtered(["person", "energy"]);
    const pt = (r, e) => { const c = r.filter((d) => d.energy === e); return {e, n: c.length, v: c.length >= MIN_N ? m.get(c) : NaN}; };
    const series = PEOPLE.map((p) => {
      const r = base.filter((d) => d.name === p);
      return {p, pts: d3.range(1, 6).map((e) => pt(r, e))};
    }).filter((o) => o.pts.some((q) => !Number.isNaN(q.v)));
    const all = d3.range(1, 6).map((e) => pt(base, e));
    const peakOf = (pts) => { const v = pts.filter((q) => q.n >= TITLE_MIN); return v.length ? v.reduce((a, q) => (m.better * (q.v - a.v) > 0 ? q : a)) : null; };
    let title;
    if (S.person !== "Everyone") {
      const pk = peakOf(series.find((o) => o.p === S.person)?.pts ?? []);
      title = pk ? `${S.person} ${m.verb.sg} at energy ${pk.e}` : `Not enough of ${S.person}’s songs here`;
    } else {
      const peaks = series.map((o) => peakOf(o.pts)?.e).filter((e) => e != null);
      title = !peaks.length ? "Not enough songs per person"
        : d3.max(peaks) - d3.min(peaks) >= 2 ? `Peaks range from energy ${d3.min(peaks)} to ${d3.max(peaks)}: no universal rule`
        : `We all peak around energy ${Math.round(d3.mean(peaks))}`;
    }
    const {t, body} = tile("q4", "Chapter 4 · Thresholds", title, "Each line is one listener, by song energy. Click a line to pick a person, or an energy level to filter.");

    const H = 196, top = 14, bot = 30, L = 34, R = 14;
    const x = d3.scalePoint().domain([1, 2, 3, 4, 5]).range([L + 12, w - R - 12]);
    const y = yScale(m, H - bot, top);
    const svg = s("svg", {width: w, height: H, viewBox: `0 0 ${w} ${H}`, role: "group", "aria-label": "Focus by song energy, per listener"});
    for (const v of yTicks(m)) {
      svg.append(s("line", {x1: L, x2: w - R, y1: y(v), y2: y(v), stroke: "#2a2a2a"}));
      svg.append(s("text", {x: L - 6, y: y(v) + 4, "text-anchor": "end", class: "tick"}, tickF(m)(v)));
    }
    const step = x.step();
    for (const e of [1, 2, 3, 4, 5]) {
      const on = S.energy === e;
      const g = s("g", {class: S.energy != null && !on ? "faded" : null});
      g.append(s("rect", {x: x(e) - step / 2 + 2, y: top - 6, width: step - 4, height: H - bot - top + 6, rx: 6, class: on ? "band on" : "band"}));
      g.append(s("text", {x: x(e), y: H - 8, "text-anchor": "middle", class: on ? "lab on" : "lab"}, `Energy ${e}`));
      clickable(g, `Energy ${e}: filter`, on, () => set({energy: on ? null : e}), `d-e-${e}`);
      svg.append(g);
    }
    const line = d3.line().defined((q) => !Number.isNaN(q.v)).x((q) => x(q.e)).y((q) => y(q.v));
    svg.append(s("path", {d: line(all), fill: "none", stroke: "#f2f2f2", "stroke-width": 2, "stroke-dasharray": "4 4", opacity: 0.6, "pointer-events": "none"}));
    const tip = hoverTip(body);
    for (const o of series) {
      const on = S.person === o.p;
      const g = s("g", {class: S.person !== "Everyone" && !on ? "faded-more" : null});
      g.append(s("path", {d: line(o.pts), fill: "none", stroke: "transparent", "stroke-width": 14}));
      g.append(s("path", {d: line(o.pts), fill: "none", stroke: PERSON_COLOR[o.p], "stroke-width": on ? 3.5 : 2, "stroke-linecap": "round", "stroke-linejoin": "round"}));
      for (const q of o.pts.filter((q) => !Number.isNaN(q.v))) {
        const c = s("circle", {cx: x(q.e), cy: y(q.v), r: on ? 6 : 4.5, fill: PERSON_COLOR[o.p], stroke: "#121212", "stroke-width": 2});
        c.addEventListener("pointerenter", () => tip.show(c, `${o.p}, energy ${q.e}`, [[m.label, m.f(q.v)], ["Songs", q.n]]));
        c.addEventListener("pointerleave", () => tip.hide());
        g.append(c);
      }
      clickable(g, `${o.p}: show this listener`, on, () => set({person: on ? "Everyone" : o.p}), `d-p-${o.p}`);
      hoverable(g, o.p);
      svg.append(g);
    }
    body.append(svg);
    const k = h("div", "chart-key");
    for (const o of series) {
      const b = btn(o.p, {cls: "key-btn", dot: PERSON_COLOR[o.p], on: S.person === o.p, key: `d-k-${o.p}`, onClick: () => set({person: S.person === o.p ? "Everyone" : o.p})});
      hoverable(b, o.p);
      k.append(b);
    }
    const allKey = h("span", "key-item");
    allKey.append(Object.assign(h("i", "dash-key"), {}), document.createTextNode("All of us"));
    k.append(allKey);
    body.append(k);
    return t;
  }

  function key(items, note) {
    const k = h("div", "chart-key");
    for (const [c, l] of items) {
      const it = h("span", "key-item");
      const i = h("i");
      i.style.background = c;
      it.append(i, document.createTextNode(l));
      k.append(it);
    }
    if (note) k.append(h("span", "faint", note));
    return k;
  }

  // ---------- Top tracks ----------
  function topTracks() {
    const m = M();
    const r = filtered();
    const songs = d3.rollups(r, (v) => ({title: v[0].title, artist: v[0].artist, g: v[0].g, n: v.length, v: m.get(v), people: [...new Set(v.map((d) => d.name))]}), (d) => `${d.title}|${d.artist}`.toLowerCase())
      .map(([, o]) => o)
      .filter((o) => !Number.isNaN(o.v))
      .sort((a, b) => m.better * (b.v - a.v) || b.n - a.n || d3.ascending(a.title, b.title))
      .slice(0, 10);
    const hd = h("header", "tile-head");
    hd.append(h("p", "kicker", "Top tracks"), h("h2", null, songs.length ? `Your top ${songs.length} focus tracks in this mix` : "No tracks in this mix"));
    const body = h("div", "tile-body");
    body.append(h("p", "tile-sub", `Ranked by ${m.label.toLowerCase()}, then by how often the song was logged. Hover a track to find its listener in the other charts.`));
    const ol = h("ol", "tracklist");
    songs.forEach((o, i) => {
      const li = h("li");
      li.append(h("span", "rank", i + 1));
      const meta = h("div", "meta");
      meta.append(h("strong", null, o.title), h("span", null, [o.artist, o.g].filter(Boolean).join(" · ")));
      const who = h("span", "who");
      for (const p of o.people) { const d = h("i", "dot"); d.style.background = PERSON_COLOR[p]; d.title = p; who.append(d); }
      who.append(h("span", "sr", o.people.join(", ")));
      li.append(meta, who, h("b", "score", m.f(o.v)), h("small", "plays", o.n > 1 ? `×${o.n}` : ""));
      if (o.people.length === 1) hoverable(li, o.people[0]);
      ol.append(li);
    });
    body.append(ol);
    return [hd, body];
  }

  // ---------- render loop ----------
  function render() {
    const key = document.activeElement?.dataset?.key;
    const rs = rail.scrollTop;
    rail.replaceChildren(...railContent());
    head.replaceChildren(...headline());
    chips.replaceChildren(...activeChips());
    kpis.replaceChildren(...kpiTiles());
    const w = innerW();
    grid.replaceChildren(tileA(w), tileB(w), tileC(w), tileD(w));
    tracks.replaceChildren(...topTracks());
    rail.scrollTop = rs;
    if (key) root.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({preventScroll: true});
    applyHover();
  }

  new ResizeObserver(([e]) => {
    const w = Math.round(e.contentRect.width);
    if (w && Math.abs(w - width) > 4) { width = w; render(); }
  }).observe(main);
  render();
  return root;
}
