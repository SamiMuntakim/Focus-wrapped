// One-screen dashboard built from the team's own eight charts.
//
// Layout: a filter rail, a headline that rewrites itself, the active filters, a
// KPI strip, then four chapter tiles in a grid. Each tile holds that chapter's
// two charts (switch between them by author) and can expand to full width.
//
// Linked views: one shared filter state. Each chart gets the rows that pass every
// active filter EXCEPT the ones on what that chart plots (`skip`), so it keeps
// showing its own comparison. Charts run in "dashboard mode" (`lock: true`), which
// hides their controls that repeat a dashboard filter. Picking a genre (chapter 3)
// or an energy level (chapter 4) inside a chart sets that filter for the page, and
// any chart that picks a person updates "Whose Wrapped?" through choosePerson().
import * as d3 from "npm:d3";
import {PEOPLE, PERSON_COLOR, CREDITS, fmt} from "./theme.js";
import {lyricsRings} from "./lyricsRings.js";
import {lyricsMosaic} from "./lyricsMosaic.js";
import {focusChart} from "./energyMismatch.js";
import {moodEnergy} from "./moodEnergy.js";
import {genreContour} from "./genreContour.js";
import {genreDemand} from "./genreDemand.js";
import {focusFaces} from "./focusFaces.js";
import {familiarityGroove} from "./familiarityGroove.js";

// ---------- vocabulary ----------
const LYR_DOT = {With: "#e76624", Without: "#338ced"}; // validated lyrics pair (rings)
const TASKS = ["Easy", "Medium", "Hard"];
const ACTS = ["Studying", "Chores", "Commuting", "Relaxing", "Socializing", "Exercising", "Other"];
const ACT_PHRASE = {Studying: "while studying", Chores: "doing chores", Commuting: "while commuting", Relaxing: "while relaxing", Socializing: "while socializing", Exercising: "while exercising", Other: "during other activities"};
const TIMES = ["Early Morning", "Late Morning", "Early Afternoon", "Late Afternoon", "Early Evening", "Late Evening"];
const actOf = (d) => ({"Relaxing or hobbies": "Relaxing", "Sleeping": "Other", "Listening to music": "Other"})[d.activity] ?? d.activity;
const timeOf = (d) => (d.time === "Late Night" ? "Late Evening" : d.time);
const genreOf = (d) => (!d.genre || d.genre === "Unsure" ? "Other" : d.genre);

// The headline only names a winner with at least this many songs (small groups swing wildly).
const HEAD_MIN = 15;

// Each chapter = the two charts the team made for it. `skip` = the dashboard
// filters on dimensions that chart plots itself.
const CHAPTERS = [
  {id: "q1", name: "Lyrics", charts: [
    {slot: "q1a", render: lyricsRings, skip: ["act", "lyrics"]},
    {slot: "q1b", render: lyricsMosaic, skip: ["task", "lyrics"]}]},
  {id: "q2", name: "Energy mismatch", charts: [
    {slot: "q2a", render: focusChart, skip: ["task"]},
    {slot: "q2b", render: moodEnergy, skip: []}]},
  {id: "q3", name: "Genre", charts: [
    {slot: "q3a", render: genreContour, skip: ["genre"]},
    {slot: "q3b", render: genreDemand, skip: ["task", "genre"]}]},
  {id: "q4", name: "Thresholds", charts: [
    {slot: "q4a", render: focusFaces, skip: ["energy"]},
    {slot: "q4b", render: familiarityGroove, skip: ["person", "energy"]}]}
];

const fresh = () => ({person: "Everyone", task: null, lyrics: "All", act: null, tod: null, genre: null, energy: null, noEx: false});

function pass(d, skip, s) {
  const no = (k) => !skip.includes(k);
  if (no("person") && s.person !== "Everyone" && d.name !== s.person) return false;
  if (no("task") && s.task && d.task !== s.task) return false;
  if (no("lyrics") && s.lyrics !== "All" && d.lyrics !== (s.lyrics === "With" ? "Yes" : "No")) return false;
  if (no("act") && s.act && d.act !== s.act) return false;
  if (no("tod") && s.tod && d.tod !== s.tod) return false;
  if (no("genre") && s.genre && d.genre !== s.genre) return false;
  if (no("energy") && s.energy != null && d.energy !== s.energy) return false;
  if (s.noEx && d.exercise) return false;
  return true;
}

// ---------- tiny DOM helpers ----------
function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}
function btn(label, {on = false, key, onClick, cls = "chip", dot, count, title}) {
  const b = h("button", cls);
  b.type = "button";
  b.setAttribute("aria-pressed", on ? "true" : "false");
  if (key) b.dataset.key = key;
  if (title) b.title = title;
  if (dot) { const i = h("i", "dot"); i.style.background = dot; b.append(i); }
  b.append(label);
  if (count != null) b.append(h("small", null, count));
  b.addEventListener("click", onClick);
  return b;
}
const share = (r, f) => (r.length ? r.filter(f).length / r.length : NaN);
const pct = (v) => (Number.isNaN(v) || v == null ? "–" : `${Math.round(v * 100)}%`);
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);

// ---------- the dashboard ----------
export function dashboard(raw) {
  const rows = raw.map((d) => ({...d, act: actOf(d), tod: timeOf(d), g: genreOf(d)}));
  let S = fresh();
  const view = {q1: 0, q2: 0, q3: 0, q4: 0}; // which of the two charts each tile shows
  let expanded = null; // chapter id shown at full width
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

  // Hidden "Whose Wrapped?" select: charts call choosePerson(), which sets this.
  const whose = h("select");
  whose.id = "whose";
  whose.hidden = true;
  whose.setAttribute("aria-hidden", "true");
  whose.tabIndex = -1;
  for (const p of ["Everyone", ...PEOPLE]) whose.append(new Option(p, p));
  whose.addEventListener("input", () => { if (whose.value !== S.person) set({person: whose.value}); });
  root.append(rail, main, whose);

  const filtered = (skip = []) => rows.filter((d) => pass(d, skip, S));
  const set = (patch) => { S = {...S, ...patch}; render(); };
  const pickOne = (k, v) => set({[k]: S[k] === v ? null : v});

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
      const t = {...fresh(), person: pick(["Everyone", ...PEOPLE])};
      if (Math.random() < 0.7) t.task = pick(TASKS);
      if (Math.random() < 0.4) t.lyrics = pick(["With", "Without"]);
      if (Math.random() < 0.4) t.act = pick(ACTS);
      if (Math.random() < 0.25) t.tod = pick(TIMES);
      if (rows.filter((d) => pass(d, [], t)).length >= 40) { S = t; return render(); }
    }
  }
  function railContent() {
    const keep = {person: S.person};
    const countBy = (skip, f) => d3.rollup(filtered([skip]), (v) => v.length, f);
    const pN = countBy("person", (d) => d.name);
    const tN = countBy("task", (d) => d.task);
    const aN = countBy("act", (d) => d.act);
    const oN = countBy("tod", (d) => d.tod);

    const people = [btn("Everyone", {on: S.person === "Everyone", key: "r-p-all", onClick: () => set({person: "Everyone"})})];
    for (const p of PEOPLE) people.push(btn(p, {on: S.person === p, key: `r-p-${p}`, dot: PERSON_COLOR[p], count: pN.get(p) ?? 0, onClick: () => set({person: S.person === p ? "Everyone" : p})}));

    const ex = h("label", "rail-check");
    const cb = h("input");
    cb.type = "checkbox";
    cb.checked = S.noEx;
    cb.dataset.key = "r-noex";
    cb.addEventListener("change", () => set({noEx: cb.checked}));
    ex.append(cb, document.createTextNode("Leave out exercise"));

    return [
      h("h2", "rail-title", "Mix your Wrapped"),
      group("Quick mixes",
        btn("Hard tasks", {key: "p-hard", onClick: () => { S = {...fresh(), ...keep, task: "Hard", noEx: true}; render(); }}),
        btn("Hard, no lyrics", {key: "p-hardnl", onClick: () => { S = {...fresh(), ...keep, task: "Hard", lyrics: "Without", noEx: true}; render(); }}),
        btn("Easy tasks", {key: "p-easy", onClick: () => { S = {...fresh(), ...keep, task: "Easy"}; render(); }}),
        btn("Shuffle", {key: "p-shuffle", cls: "chip loud", onClick: shuffle})),
      group("Whose Wrapped?", ...people),
      group("Task difficulty",
        btn("All", {on: !S.task, key: "r-t-all", onClick: () => set({task: null})}),
        ...TASKS.map((t) => btn(t, {on: S.task === t, key: `r-t-${t}`, count: tN.get(t) ?? 0, onClick: () => pickOne("task", t)}))),
      group("Lyrics", ...["All", "With", "Without"].map((l) => btn(l === "All" ? "Any" : `${l} lyrics`, {on: S.lyrics === l, key: `r-l-${l}`, dot: LYR_DOT[l], onClick: () => set({lyrics: l})}))),
      group("Activity",
        btn("All", {on: !S.act, key: "r-a-all", onClick: () => set({act: null})}),
        ...ACTS.map((a) => btn(a, {on: S.act === a, key: `r-a-${a}`, count: aN.get(a) ?? 0, onClick: () => pickOne("act", a)}))),
      group("Time of day",
        btn("All", {on: !S.tod, key: "r-o-all", onClick: () => set({tod: null})}),
        ...TIMES.map((t) => btn(t, {on: S.tod === t, key: `r-o-${t}`, count: oN.get(t) ?? 0, onClick: () => pickOne("tod", t)}))),
      ex,
      h("p", "rail-note", "Workouts need physical focus, not mental focus, so the story leaves them out of hard-task results. Genre and energy filters are set by clicking inside the chapter 3 and 4 charts.")
    ];
  }

  // ---------- headline ----------
  function headline() {
    const r = filtered();
    const who = S.person === "Everyone" ? "we" : S.person;
    const verb = S.person === "Everyone" ? "focus best" : "focuses best";
    const ctx = [];
    if (S.task) ctx.push(`on ${S.task.toLowerCase()} tasks`);
    if (S.act) ctx.push(ACT_PHRASE[S.act]);
    const lead = ctx.length ? `${cap(ctx.join(", "))}, ${who}` : cap(who);
    const avg = (v) => ({n: v.length, v: d3.mean(v, (d) => d.focus)});
    const rank = (pairs) => pairs.filter(([, o]) => o.n >= HEAD_MIN).sort((a, b) => b[1].v - a[1].v || b[1].n - a[1].n);
    const all = fmt(d3.mean(r, (d) => d.focus));
    let title, sub;
    if (!S.genre) {
      const byG = rank(d3.rollups(r, avg, (d) => d.g)).filter(([g]) => g !== "Other");
      if (byG.length) {
        const [g, o] = byG[0];
        title = `${lead} ${verb} with ${g}.`;
        sub = `${fmt(o.v)} average focus across ${o.n} ${g} songs, vs ${all} across all ${r.length.toLocaleString()} songs in this mix.`;
      }
    }
    if (!title) {
      const byE = rank(d3.rollups(r, avg, (d) => d.energy));
      if (byE.length) {
        const [e, o] = byE[0];
        title = `${lead} ${verb} at energy ${e}${S.genre ? ` when it’s ${S.genre}` : ""}.`;
        sub = `${fmt(o.v)} average focus across ${o.n} songs at energy ${e}, vs ${all} for all ${r.length} ${S.genre ? `${S.genre} songs` : "songs"} in this mix.`;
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
    const add = (label, clear) => out.push(btn(`${label} ×`, {cls: "chip active", onClick: clear, key: `x-${label}`, title: "Remove this filter"}));
    if (S.person !== "Everyone") add(S.person, () => set({person: "Everyone"}));
    if (S.task) add(`${S.task} tasks`, () => set({task: null}));
    if (S.lyrics !== "All") add(`${S.lyrics} lyrics`, () => set({lyrics: "All"}));
    if (S.act) add(S.act, () => set({act: null}));
    if (S.tod) add(S.tod, () => set({tod: null}));
    if (S.genre) add(S.genre, () => set({genre: null}));
    if (S.energy != null) add(`Energy ${S.energy}`, () => set({energy: null}));
    if (S.noEx) add("No exercise", () => set({noEx: false}));
    const n = filtered().length;
    const count = h("span", "dash-count");
    count.append(h("b", null, n.toLocaleString()), document.createTextNode(` of ${rows.length.toLocaleString()} songs`));
    const tail = out.length
      ? [btn("Clear all", {cls: "chip ghost", key: "x-all", onClick: () => { S = fresh(); render(); }})]
      : [h("span", "dash-hint", "Every filter updates all the charts below. Pick a genre or energy level inside a chart to filter by it.")];
    return [count, ...out, ...tail];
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

  // ---------- chapter tiles (the team's charts) ----------
  function chapterTile(ch, i, chartW) {
    const wide = expanded === ch.id;
    const t = h("section", `tile ${ch.id}${wide ? " wide" : ""}`);
    t.setAttribute("aria-label", `Chapter ${i + 1}: ${ch.name}`);
    const hd = h("header", "tile-head chapter-head");
    const titles = h("div", "chapter-titles");
    titles.append(h("p", "kicker", `Chapter ${i + 1}`), h("h2", null, ch.name));
    const tabs = h("div", "chapter-tabs");
    tabs.setAttribute("role", "group");
    tabs.setAttribute("aria-label", `Chapter ${i + 1} charts`);
    ch.charts.forEach((c, j) => tabs.append(btn(`${CREDITS[c.slot]}’s chart`, {cls: "tab", on: view[ch.id] === j, key: `tab-${c.slot}`, onClick: () => { view[ch.id] = j; render(); }})));
    tabs.append(btn(wide ? "Shrink" : "Expand", {cls: "tab expand", on: wide, key: `exp-${ch.id}`, title: wide ? "Back to the grid" : "Show this chapter at full width", onClick: () => { expanded = wide ? null : ch.id; render(); }}));
    hd.append(titles, tabs);

    const body = h("div", "tile-body");
    const c = ch.charts[view[ch.id]];
    const data = filtered(c.skip);
    try {
      const node = c.render(data, {
        person: S.person,
        width: chartW,
        lock: true,
        genre: S.genre,
        onGenre: (g) => set({genre: S.genre === g ? null : g}),
        energy: S.energy,
        onEnergy: (e) => set({energy: S.energy === e ? null : e})
      });
      tuckNotes(node);
      body.append(node);
    } catch (err) {
      console.warn(`Chart ${c.slot} could not draw this mix`, err);
      body.append(h("p", "tile-empty", `Not enough songs for ${CREDITS[c.slot]}’s chart in this mix (${data.length} songs). Remove a filter to bring it back.`));
    }
    t.append(hd, body);
    return t;
  }
  // Long methodology footnotes fold away so the grid stays scannable.
  function tuckNotes(node) {
    const cap = node.querySelector?.("figcaption");
    const fn = cap?.querySelector(".footnote");
    if (!fn) return;
    const det = h("details", "chart-notes");
    det.append(h("summary", null, "Chart notes"), fn);
    cap.append(det);
  }

  // ---------- Top tracks ----------
  function topTracks() {
    const r = filtered();
    const songs = d3.rollups(r, (v) => ({title: v[0].title, artist: v[0].artist, g: v[0].g, n: v.length, v: d3.mean(v, (d) => d.focus), people: [...new Set(v.map((d) => d.name))]}), (d) => `${d.title}|${d.artist}`.toLowerCase())
      .map(([, o]) => o)
      .sort((a, b) => b.v - a.v || b.n - a.n || d3.ascending(a.title, b.title))
      .slice(0, 10);
    const hd = h("header", "tile-head");
    hd.append(h("p", "kicker", "Top tracks"), h("h2", null, songs.length ? `Top ${songs.length} focus tracks in this mix` : "No tracks in this mix"));
    const body = h("div", "tile-body");
    body.append(h("p", "tile-sub", "Ranked by average focus, then by how often the song was logged."));
    const ol = h("ol", "tracklist");
    songs.forEach((o, i) => {
      const li = h("li");
      li.append(h("span", "rank", i + 1));
      const meta = h("div", "meta");
      meta.append(h("strong", null, o.title), h("span", null, [o.artist, o.g].filter(Boolean).join(" · ")));
      const who = h("span", "who");
      for (const p of o.people) { const d = h("i", "dot"); d.style.background = PERSON_COLOR[p]; d.title = p; who.append(d); }
      who.append(h("span", "sr", o.people.join(", ")));
      li.append(meta, who, h("b", "score", fmt(o.v)), h("small", "plays", o.n > 1 ? `×${o.n}` : ""));
      ol.append(li);
    });
    body.append(ol);
    return [hd, body];
  }

  // ---------- render loop ----------
  function render() {
    const key = document.activeElement?.dataset?.key;
    const rs = rail.scrollTop;
    whose.value = S.person;
    rail.replaceChildren(...railContent());
    head.replaceChildren(...headline());
    chips.replaceChildren(...activeChips());
    kpis.replaceChildren(...kpiTiles());
    const cols = width >= 1080 ? 2 : 1;
    grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    const pad = 32;
    const half = Math.max(300, (width - 16 * (cols - 1)) / cols - pad);
    const full = Math.max(300, width - pad);
    grid.replaceChildren(...CHAPTERS.map((ch, i) => chapterTile(ch, i, expanded === ch.id ? full : half)));
    tracks.replaceChildren(...topTracks());
    rail.scrollTop = rs;
    if (key) root.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({preventScroll: true});
  }

  new ResizeObserver(([e]) => {
    const w = Math.round(e.contentRect.width);
    if (w && Math.abs(w - width) > 4) { width = w; render(); }
  }).observe(main);
  render();
  return root;
}
