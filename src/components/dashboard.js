// Dashboard page: the team's eight charts on one page, driven by one filter bar.
//
// Layout: a short intro to the data, a sticky filter bar, then one row per
// research question with that question's two charts side by side.
//
// Coordinated filtering: every chart gets the rows that pass all active filters
// EXCEPT the ones on what that chart compares (`skip`), so each keeps its own
// comparison. Charts run in dashboard mode (`lock: true`), which hides their
// controls that repeat a filter here. Clicking a genre (question 3) or an energy
// level (question 4) inside a chart filters the whole page; picking a person in a
// chart goes through choosePerson(), which updates the hidden #whose select.
//
// Linked hover: charts tag their marks with what they stand for (data-link, see
// linkKey in theme.js). Hovering any tagged mark, or a filter button, dims the
// marks in the same dimension that don't match, across every chart.
import * as d3 from "npm:d3";
import {PEOPLE, PERSON_COLOR, CREDITS, linkKey} from "./theme.js";
import {lyricsRings} from "./lyricsRings.js";
import {lyricsMosaic} from "./lyricsMosaic.js";
import {focusChart} from "./energyMismatch.js";
import {moodEnergy} from "./moodEnergy.js";
import {genreContour} from "./genreContour.js";
import {genreDemand} from "./genreDemand.js";
import {focusFaces} from "./focusFaces.js";
import {familiarityGroove} from "./familiarityGroove.js";

const TASKS = ["Easy", "Medium", "Hard"];
const ACTS = ["Studying", "Chores", "Commuting", "Relaxing", "Socializing", "Exercising", "Other"];
const actOf = (d) => ({"Relaxing or hobbies": "Relaxing", "Sleeping": "Other", "Listening to music": "Other"})[d.activity] ?? d.activity;

// One row per research question. `skip` = filters on what that chart compares.
const QUESTIONS = [
  {id: "q1", q: "Do lyrics hurt focus?", charts: [
    {slot: "q1a", render: lyricsRings, skip: ["act", "lyrics"]},
    {slot: "q1b", render: lyricsMosaic, skip: ["task", "lyrics"]}]},
  {id: "q2", q: "Do we play the energy we want?", charts: [
    {slot: "q2a", render: focusChart, skip: ["task"]},
    {slot: "q2b", render: moodEnergy, skip: []}]},
  {id: "q3", q: "Which genres help us focus?", charts: [
    {slot: "q3a", render: genreContour, skip: ["genre"]},
    {slot: "q3b", render: genreDemand, skip: ["task", "genre"]}]},
  {id: "q4", q: "When does energy start to distract?", charts: [
    {slot: "q4a", render: focusFaces, skip: ["energy"]},
    {slot: "q4b", render: familiarityGroove, skip: ["person", "energy"]}]}
];

const fresh = () => ({person: "Everyone", task: null, lyrics: null, act: null, genre: null, energy: null});

function pass(d, skip, s) {
  const no = (k) => !skip.includes(k);
  if (no("person") && s.person !== "Everyone" && d.name !== s.person) return false;
  if (no("task") && s.task && d.task !== s.task) return false;
  if (no("lyrics") && s.lyrics && d.lyrics !== s.lyrics) return false;
  if (no("act") && s.act && d.act !== s.act) return false;
  if (no("genre") && s.genre && d.genre !== s.genre) return false;
  if (no("energy") && s.energy != null && d.energy !== s.energy) return false;
  return true;
}

function h(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

export function dashboard(raw) {
  const rows = raw.map((d) => ({...d, act: actOf(d)}));
  let S = fresh();
  let width = 1000;

  const root = h("div", "dash");
  const intro = h("header", "dash-intro");
  intro.append(
    h("h1", null, "Explore the data"),
    h("p", null, `Five of us logged ${rows.length.toLocaleString()} songs while doing everyday tasks. For each song we rated, from 1 to 5, how energetic it felt, how much energy we wanted, how much focus the task needed, and how the song affected our focus.`),
    h("p", "dash-how", "Filters change every chart. Hover a mark to highlight the same group in every chart. Click a genre or an energy level to filter by it.")
  );
  const bar = h("div", "filterbar");
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Filters");
  const rowsEl = h("div", "q-rows");

  // Hidden "Whose Wrapped?" select: charts call choosePerson(), which sets it.
  const whose = h("select");
  whose.id = "whose";
  whose.hidden = true;
  whose.tabIndex = -1;
  whose.setAttribute("aria-hidden", "true");
  for (const p of ["Everyone", ...PEOPLE]) whose.append(new Option(p, p));
  whose.addEventListener("input", () => { if (whose.value !== S.person) set({person: whose.value}); });

  root.append(intro, bar, rowsEl, whose);

  const set = (patch) => { S = {...S, ...patch}; render(); };
  const filtered = (skip = []) => rows.filter((d) => pass(d, skip, S));

  // ---------- filter bar ----------
  function seg(label, options, current, onPick) {
    const g = h("div", "fgroup");
    g.setAttribute("role", "group");
    g.setAttribute("aria-label", label);
    g.append(h("span", "flabel", label));
    const opts = h("div", "fopts");
    for (const o of options) {
      const b = h("button", "fbtn");
      b.type = "button";
      b.dataset.key = `${label}-${o.value}`;
      b.setAttribute("aria-pressed", String(o.value === current));
      if (o.dot) { const i = h("i", "dot"); i.style.background = o.dot; b.append(i); }
      b.append(o.label);
      if (o.link) b.dataset.link = o.link;
      b.addEventListener("click", () => onPick(o.value));
      opts.append(b);
    }
    g.append(opts);
    return g;
  }
  function barContent() {
    const person = seg("Whose Wrapped?", [
      {value: "Everyone", label: "Everyone"},
      ...PEOPLE.map((p) => ({value: p, label: p, dot: PERSON_COLOR[p], link: linkKey({person: p})}))
    ], S.person, (v) => set({person: v}));
    const task = seg("Task", [
      {value: null, label: "All"},
      ...TASKS.map((t) => ({value: t, label: t, link: linkKey({task: t})}))
    ], S.task, (v) => set({task: v}));
    const lyrics = seg("Lyrics", [
      {value: null, label: "Any"},
      {value: "Yes", label: "With", link: linkKey({lyrics: "Yes"})},
      {value: "No", label: "Without", link: linkKey({lyrics: "No"})}
    ], S.lyrics, (v) => set({lyrics: v}));

    const act = h("label", "fgroup");
    act.append(h("span", "flabel", "Activity"));
    const sel = h("select", "fselect");
    sel.dataset.key = "activity";
    sel.append(new Option("All activities", ""));
    for (const a of ACTS) sel.append(new Option(a, a, false, S.act === a));
    sel.addEventListener("change", () => set({act: sel.value || null}));
    act.append(sel);

    const end = h("div", "fend");
    const picked = [];
    if (S.genre) picked.push(["Genre", S.genre, () => set({genre: null})]);
    if (S.energy != null) picked.push(["Energy", S.energy, () => set({energy: null})]);
    for (const [k, v, clear] of picked) {
      const b = h("button", "fchip");
      b.type = "button";
      b.dataset.key = `chip-${k}`;
      b.setAttribute("aria-label", `Remove ${k.toLowerCase()} filter: ${v}`);
      b.append(`${k}: ${v}`, h("span", "x", "×"));
      b.addEventListener("click", clear);
      end.append(b);
    }
    const n = filtered().length;
    const count = h("span", "fcount");
    count.append(h("b", null, n.toLocaleString()), ` of ${rows.length.toLocaleString()} songs`);
    end.append(count);
    const any = JSON.stringify(S) !== JSON.stringify(fresh());
    if (any) {
      const reset = h("button", "freset", "Reset");
      reset.type = "button";
      reset.dataset.key = "reset";
      reset.addEventListener("click", () => { S = fresh(); render(); });
      end.append(reset);
    }
    return [person, task, lyrics, act, end];
  }

  // ---------- question rows ----------
  function chartPanel(c, w) {
    const panel = h("div", "panel");
    const data = filtered(c.skip);
    try {
      const node = c.render(data, {
        person: S.person,
        width: w,
        lock: true,
        activity: S.act === "Relaxing" ? "Relaxing or hobbies" : S.act,
        genre: S.genre,
        onGenre: (g) => set({genre: S.genre === g ? null : g}),
        energy: S.energy,
        onEnergy: (e) => set({energy: S.energy === e ? null : e})
      });
      tuckNotes(node);
      panel.append(node);
    } catch (err) {
      console.warn(`Chart ${c.slot} could not draw this selection`, err);
      panel.append(h("p", "panel-empty", `Not enough songs for ${CREDITS[c.slot]}’s chart with these filters (${data.length} songs).`));
    }
    return panel;
  }
  // Methodology footnotes fold away so each chart reads as title, chart, credit.
  function tuckNotes(node) {
    const cap = node.querySelector?.("figcaption");
    const fn = cap?.querySelector(".footnote");
    if (!fn) return;
    const det = h("details", "chart-notes");
    det.append(h("summary", null, "How to read this"), fn);
    cap.append(det);
  }
  function questionRow(q, i, w) {
    const sec = h("section", `q-row ${q.id}`);
    sec.setAttribute("aria-labelledby", `${q.id}-title`);
    const head = h("header", "q-head");
    head.append(h("span", "q-num", String(i + 1)));
    const t = h("h2", null, q.q);
    t.id = `${q.id}-title`;
    head.append(t);
    const charts = h("div", "q-charts");
    charts.append(...q.charts.map((c) => chartPanel(c, w)));
    sec.append(head, charts);
    return sec;
  }

  // ---------- linked hover ----------
  let hoverSig = "";
  function keysAt(target) {
    // The innermost tagged mark under the pointer decides what is highlighted.
    const keys = new Map();
    const n = target.closest?.("[data-link]") ?? target.parentNode?.closest?.("[data-link]");
    if (n && root.contains(n)) for (const tok of n.getAttribute("data-link").split(" ")) {
      const [dim, val] = tok.split(":");
      keys.set(dim, val);
    }
    return keys;
  }
  function applyLink(keys) {
    const sig = [...keys].map((k) => k.join(":")).sort().join(" ");
    if (sig === hoverSig) return;
    hoverSig = sig;
    root.querySelectorAll("[data-link]").forEach((e) => {
      let dim = false, on = false;
      if (keys.size) for (const tok of e.getAttribute("data-link").split(" ")) {
        const [d, v] = tok.split(":");
        if (keys.has(d)) { if (keys.get(d) === v) on = true; else dim = true; }
      }
      e.classList.toggle("link-dim", dim);
      e.classList.toggle("link-on", on && !dim);
    });
  }
  root.addEventListener("pointerover", (e) => applyLink(keysAt(e.target)));
  root.addEventListener("pointerleave", () => applyLink(new Map()));
  root.addEventListener("focusin", (e) => applyLink(keysAt(e.target)));
  root.addEventListener("focusout", (e) => { if (!root.contains(e.relatedTarget)) applyLink(new Map()); });

  // ---------- render ----------
  function render() {
    const key = document.activeElement?.dataset?.key;
    whose.value = S.person;
    bar.replaceChildren(...barContent());
    const cols = width >= 1000 ? 2 : 1;
    const w = Math.max(300, Math.floor((width - 16 * (cols - 1)) / cols) - 40);
    rowsEl.style.setProperty("--cols", cols);
    rowsEl.replaceChildren(...QUESTIONS.map((q, i) => questionRow(q, i, w)));
    hoverSig = "";
    if (key) root.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({preventScroll: true});
  }

  new ResizeObserver(([e]) => {
    const w = Math.round(e.contentRect.width);
    if (w && Math.abs(w - width) > 4) { width = w; render(); }
  }).observe(rowsEl);
  render();
  return root;
}
