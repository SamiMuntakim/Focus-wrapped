// Dashboard page: the team's eight charts on one page, driven by one filter bar.
//
// Layout: a short intro to the data, a sticky filter bar, an optional Compare
// strip, then the questions. "4 per screen" and "All 8" put each question in
// its own column as fitted cards (one or two rows per screen); "Detail" gives
// each question a full-width row with its two charts side by side. Any chart
// can be pinned into the Compare strip (up to MAX_PINS) or expanded in a dialog.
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

const MAX_PINS = 3;
const SLOTS = QUESTIONS.flatMap((q, i) => q.charts.map((c) => ({...c, q, qi: i})));
const SLOT = new Map(SLOTS.map((c) => [c.slot, c]));
const ICON = {
  pin: `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M10.5 1.5 14.5 5.5 12.6 6.2 9.8 9 10 12.5 8.6 13.9 5.7 11 2.5 14.2 1.8 13.5 5 10.3 2.1 7.4 3.5 6 7 6.2 9.8 3.4Z" fill="currentColor"/></svg>`,
  expand: `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  close: `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 3l10 10M13 3 3 13" stroke="currentColor" stroke-width="1.8"/></svg>`
};
const store = {
  get(k, d) { try { const v = localStorage.getItem(`fw-dash-${k}`); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(`fw-dash-${k}`, JSON.stringify(v)); } catch { /* storage blocked */ } }
};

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
  // Layout state, kept apart from the filters so Reset leaves it alone.
  // "four": one row of four cards per screen; "all": two rows, all eight charts.
  const VIEWS = ["four", "all", "detail"];
  let view = VIEWS.includes(store.get("view", "detail")) ? store.get("view", "detail") : "detail";
  let pins = (Array.isArray(store.get("pins", [])) ? store.get("pins", []) : []).filter((s) => SLOT.has(s)).slice(0, MAX_PINS);
  let expanded = null;

  const root = h("div", "dash");
  const intro = h("header", "dash-intro");
  const introCopy = h("div", "dash-intro-copy");
  introCopy.append(
    h("p", "dash-eyebrow", "CPSC 482 · Group 11"),
    h("h1", null, "Music, activities and focus"),
    h("p", null, "We tracked the music we listened to while studying, commuting, exercising and doing other everyday activities. These charts compare our listening choices with our ratings of focus and fit."),
    h("a", "dash-story-link", "Read our findings")
  );
  introCopy.lastChild.href = "./";
  const record = h("div", "dash-record");
  record.setAttribute("aria-hidden", "true");
  const grooves = h("div", "dash-record-disc");
  grooves.append(h("span", null, "FOCUS"), h("strong", null, "WRAPPED"));
  record.append(grooves);
  intro.append(introCopy, record);
  const stats = h("section", "dash-stats");
  stats.setAttribute("aria-label", "Current selection summary");
  const shortcuts = h("nav", "dash-shortcuts");
  shortcuts.setAttribute("aria-label", "Research questions");
  const topics = ["Lyrics & attention", "Energy & mood", "Genre & demand", "Your focus threshold"];
  QUESTIONS.forEach((q, i) => {
    const link = h("a", `dash-shortcut ${q.id}`);
    link.href = `#${q.id}`;
    link.append(h("span", null, `QUESTION ${i + 1}`), h("strong", null, topics[i]));
    shortcuts.append(link);
  });
  const guide = h("p", "dash-how", "Choose a listener or activity to explore the records. Hover over a chart to highlight related groups, or pin charts to compare them. Some charts keep comparison groups visible, so their sample sizes can differ from the totals above.");
  const bar = h("div", "filterbar");
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Filters");
  const selection = h("section", "dash-selection");
  selection.setAttribute("aria-label", "Active selection");
  const status = h("p", "dash-selection-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  const selectionChips = h("div", "dash-selection-chips");
  selection.append(status, selectionChips);
  const empty = h("p", "dash-empty");
  empty.hidden = true;
  const viewEl = h("div", "viewbar");
  const compareEl = h("section", "compare");
  compareEl.setAttribute("aria-label", "Pinned charts");
  compareEl.hidden = true;
  const rowsEl = h("div", "q-rows");
  const dlg = h("dialog", "expand-dlg");
  dlg.setAttribute("aria-label", "Expanded chart");
  dlg.addEventListener("close", () => {
    const slot = expanded;
    expanded = null;
    dlg.replaceChildren();
    root.querySelector(`[data-key="expand-${slot}"]`)?.focus({preventScroll: true});
  });
  // A click on the backdrop closes the dialog.
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

  // Hidden "Whose Wrapped?" select: charts call choosePerson(), which sets it.
  const whose = h("select");
  whose.id = "whose";
  whose.hidden = true;
  whose.tabIndex = -1;
  whose.setAttribute("aria-hidden", "true");
  for (const p of ["Everyone", ...PEOPLE]) whose.append(new Option(p, p));
  whose.addEventListener("input", () => { if (whose.value !== S.person) set({person: whose.value}); });

  root.append(intro, stats, shortcuts, bar, selection, empty, guide, viewEl, compareEl, rowsEl, dlg, whose);

  const set = (patch) => { S = {...S, ...patch}; render(); };
  const togglePin = (slot) => {
    pins = pins.includes(slot) ? pins.filter((s) => s !== slot) : [...pins, slot].slice(-MAX_PINS);
    store.set("pins", pins);
    render();
  };
  const openExpanded = (slot) => { expanded = slot; render(); if (!dlg.open) dlg.showModal(); };
  const filtered = (skip = []) => rows.filter((d) => pass(d, skip, S));

  function selectionContent() {
    const count = filtered().length;
    status.textContent = `${count.toLocaleString()} records selected · ${S.person === "Everyone" ? "All listeners" : S.person}`;
    const labels = {person: "Listener", task: "Task", lyrics: "Lyrics", act: "Activity", genre: "Genre", energy: "Energy"};
    const chips = Object.entries(S).filter(([k, v]) => v != null && !(k === "person" && v === "Everyone")).map(([k, v]) => {
      const label = k === "lyrics" ? (v === "Yes" ? "With lyrics" : "Without lyrics") : v;
      const chip = h("button", "fchip", `${labels[k]}: ${label} ×`);
      chip.type = "button";
      chip.dataset.key = `selection-${k}`;
      chip.setAttribute("aria-label", `Clear ${labels[k].toLowerCase()} filter`);
      chip.addEventListener("click", () => set({[k]: fresh()[k]}));
      return chip;
    });
    selectionChips.replaceChildren(...chips);
    empty.hidden = count > 0;
    empty.textContent = "No records match all selected filters. Clear a filter above to broaden the selection. Comparison charts may still show the groups they compare.";
  }

  function summaryContent() {
    const selected = filtered();
    const mean = (key) => selected.length ? `${d3.mean(selected, (d) => d[key]).toFixed(1)} / 5` : "—";
    const metrics = [
      [selected.length.toLocaleString(), "Listening records", `${rows.length.toLocaleString()} in the full dataset`],
      [String(new Set(selected.map((d) => d.name)).size), "Listeners", S.person === "Everyone" ? "Team members in this selection" : S.person],
      [mean("focus"), "Reported focus", "Average self-reported effect"],
      [mean("fit"), "Music–activity fit", "Average listener-rated fit"]
    ];
    return metrics.map(([value, label, note]) => {
      const item = h("div", "dash-stat");
      item.append(h("span", "dash-stat-label", label), h("strong", null, value), h("span", "dash-stat-note", note));
      return item;
    });
  }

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

  // ---------- layout switch (above the charts, not in the sticky bar) ----------
  function viewContent() {
    const layout = seg("Layout", [
      {value: "four", label: "4 per screen"},
      {value: "all", label: "All 8"},
      {value: "detail", label: "Full-size charts"}
    ], view, (v) => { view = v; store.set("view", v); render(); });
    layout.classList.add("flayout");
    const hint = h("p", "view-hint", view === "detail"
      ? "Each question gets a full row with its two charts side by side."
      : "Each column is one question. Pin a chart to compare it with any other, or expand it to read the details.");
    return [layout, hint];
  }

  // ---------- question rows ----------
  function tool(kind, label, key, onClick, pressed) {
    const b = h("button", `ptool ptool-${kind}`);
    b.type = "button";
    b.dataset.key = key;
    b.setAttribute("aria-label", label);
    b.title = label;
    if (pressed != null) b.setAttribute("aria-pressed", String(pressed));
    b.innerHTML = ICON[kind];
    b.addEventListener("click", onClick);
    return b;
  }
  function drawChart(c, w, compact) {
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
      tuckNotes(node, compact);
      return node;
    } catch (err) {
      console.warn(`Chart ${c.slot} could not draw this selection`, err);
      return h("p", "panel-empty", `Not enough songs for ${CREDITS[c.slot]}’s chart with these filters (${data.length} songs).`);
    }
  }
  function chartPanel(c, w, {inCompare = false, compact = false} = {}) {
    const panel = h("div", `panel ${c.q.id}`);
    panel.dataset.slot = c.slot;
    const scope = h("p", "panel-scope");
    const compared = c.skip.filter((k) => k === "person" ? S.person !== "Everyone" : S[k] != null);
    const dimension = {person: "listeners", task: "task levels", lyrics: "lyrics groups", act: "activities", genre: "genres", energy: "energy levels"};
    scope.textContent = `${filtered(c.skip).length.toLocaleString()} records available${compared.length ? ` · Compares all ${compared.map((k) => dimension[k]).join(", ")}` : " · Current selection"}`;
    panel.append(scope);
    const pinned = pins.includes(c.slot);
    const tools = h("div", "ptools");
    if (inCompare) tools.append(h("span", "ptag", `Q${c.qi + 1}`));
    tools.append(
      tool("pin", pinned ? `Unpin ${CREDITS[c.slot]}’s chart` : `Pin ${CREDITS[c.slot]}’s chart to compare`, `pin-${c.slot}`, () => togglePin(c.slot), pinned),
      tool("expand", `Expand ${CREDITS[c.slot]}’s chart`, `expand-${c.slot}`, () => openExpanded(c.slot))
    );
    if (!compact) { panel.append(tools, drawChart(c, w, false)); return panel; }
    // Overview card: the finding (the chart's own title) at full size, then a
    // live miniature of the chart scaled to fit the card. fitCard() sizes it.
    panel.classList.add("card");
    const title = h("h3", "card-title");
    const mini = h("div", "mini");
    const inner = h("div", "mini-inner");
    mini.append(inner);
    const credit = h("p", "card-credit", `Chart by ${CREDITS[c.slot]}`);
    panel.append(tools, title, mini, credit);
    panel._draw = (vw) => {
      inner.style.width = `${vw}px`;
      inner.replaceChildren(drawChart(c, vw, true));
      inner.dataset.vw = vw;
      panel._w = w;
    };
    panel._draw(w);
    // A chart can redraw itself (its own toggles); keep the title and fit in step.
    new MutationObserver(() => { if (!panel._busy) requestAnimationFrame(() => fitCard(panel, false)); })
      .observe(inner, {childList: true, subtree: true});
    return panel;
  }
  // Scale a card's miniature to the room left under its title. When the chart
  // is much taller than wide, drawing it wider (its wide layout) usually fits
  // better, so try twice the width once and keep whichever is larger.
  function fitCard(panel, tryWide) {
    const inner = panel.querySelector(".mini-inner");
    if (!inner || !panel.isConnected) return;
    panel._busy = true;
    const title = panel.querySelector(".card-title");
    const src = inner.querySelector("figure.chart > h3");
    title.textContent = src ? src.textContent : "";
    const mini = panel.querySelector(".mini");
    const cs = getComputedStyle(panel);
    const availW = panel.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const availH = panel.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom)
      - title.offsetHeight - panel.querySelector(".card-credit").offsetHeight - 16;
    const scaleAt = () => {
      const vw = +inner.dataset.vw, H = inner.offsetHeight;
      return {vw, H, s: Math.min(1, availW / vw, Math.max(80, availH) / H)};
    };
    let r = scaleAt();
    if (tryWide && r.s < 0.6) {
      const narrow = r.vw;
      panel._draw(narrow * 2);
      const wide = scaleAt();
      if (wide.s > r.s * 1.08) r = wide; else { panel._draw(narrow); r = scaleAt(); }
    }
    // Within a few percent of full size, draw at full size: crisper text, and
    // the card's padding absorbs the overhang.
    if (r.s > 0.95) r.s = 1;
    inner.style.transform = r.s === 1 ? "" : `scale(${r.s})`;
    mini.style.height = `${Math.ceil(r.H * r.s)}px`;
    mini.style.width = `${Math.ceil(r.vw * r.s)}px`;
    mini.classList.toggle("is-scaled", r.s < 0.999);
    panel._busy = false;
  }
  function fitAll(tryWide) {
    if (!root.isConnected) { requestAnimationFrame(() => fitAll(tryWide)); return; }
    // One row ("four") or two rows ("all") of cards fill the screen under the sticky filter bar.
    const top = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 52)
      + (getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0);
    const head = rowsEl.querySelector(".q-head")?.offsetHeight ?? 40;
    const free = window.innerHeight - top - 24;
    const cardH = view === "all"
      ? Math.max(280, Math.floor((free - head - 28 - 12) / 2))
      : Math.max(360, free - head - 28);
    rowsEl.style.setProperty("--card-h", `${cardH}px`);
    rowsEl.querySelectorAll(".panel.card").forEach((p) => fitCard(p, tryWide));
  }
  // A pinned chart leaves its slot; this stub says where it went.
  function pinnedStub(c) {
    const stub = h("div", "panel panel-stub");
    const b = h("button", "stub-btn");
    b.type = "button";
    b.dataset.key = `stub-${c.slot}`;
    b.append(h("span", null, `${CREDITS[c.slot]}’s chart is pinned in Compare above`), h("span", "stub-act", "Unpin"));
    b.addEventListener("click", () => togglePin(c.slot));
    stub.append(b);
    return stub;
  }
  // Methodology footnotes fold away so each chart reads as title, chart, credit.
  // In the overview the one-line context folds away too, so the cards stay short.
  function tuckNotes(node, compact) {
    const cap = node.querySelector?.("figcaption");
    const fn = cap?.querySelector(".footnote");
    const sub = compact ? node.querySelector?.("figure.chart > .chart-sub") : null;
    if (!cap || (!fn && !sub)) return;
    const det = h("details", "chart-notes");
    det.append(h("summary", null, "How to read this"));
    if (sub) { sub.classList.add("sub-tucked"); det.append(sub); }
    if (fn) det.append(fn);
    cap.append(det);
  }
  function questionRow(q, i, w) {
    const sec = h("section", `q-row ${q.id}`);
    sec.id = q.id;
    sec.setAttribute("aria-labelledby", `${q.id}-title`);
    const head = h("header", "q-head");
    head.append(h("span", "q-num", String(i + 1)));
    const t = h("h2", null, q.q);
    t.id = `${q.id}-title`;
    head.append(t);
    const charts = h("div", "q-charts");
    charts.append(...q.charts.map((c) => {
      const full = SLOT.get(c.slot);
      return pins.includes(c.slot) ? pinnedStub(full) : chartPanel(full, w, {compact: view !== "detail" && width >= 720});
    }));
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
  root.addEventListener("focusout", (e) => applyLink(keysAt(e.relatedTarget ?? {})));

  // ---------- render ----------
  function render() {
    const key = document.activeElement?.dataset?.key;
    whose.value = S.person;
    stats.replaceChildren(...summaryContent());
    selectionContent();
    bar.replaceChildren(...barContent());
    viewEl.replaceChildren(...viewContent());
    const G = 16;
    // Overview: one column per question (4, or 2x2 on laptops). Detail: one row
    // per question, two charts side by side.
    const over = view !== "detail";
    const qcols = over ? (width >= 1200 ? 4 : width >= 720 ? 2 : 1) : 1;
    const cols = over ? 1 : width >= 1000 ? 2 : 1;
    const pad = over ? 34 : width < 720 ? 38 : 54;
    const colW = (width - G * (qcols - 1)) / qcols;
    const w = Math.max(260, Math.floor((colW - G * (cols - 1)) / cols) - pad);
    rowsEl.classList.toggle("overview", over);
    rowsEl.style.setProperty("--qcols", qcols);
    rowsEl.style.setProperty("--cols", cols);
    rowsEl.replaceChildren(...QUESTIONS.map((q, i) => questionRow(q, i, w)));
    if (over && qcols > 1) fitAll(true);

    // Compare strip: pinned charts side by side, sharing the full width.
    compareEl.hidden = !pins.length;
    if (pins.length) {
      const n = width >= 720 ? pins.length : 1;
      const pw = Math.max(260, Math.floor((width - G * (n - 1)) / n) - 40);
      const head = h("header", "compare-head");
      head.append(h("h2", null, "Compare"), h("span", "compare-hint", pins.length < MAX_PINS ? `Pin up to ${MAX_PINS} charts` : `${MAX_PINS} pinned. Pinning another replaces the oldest`));
      const clr = h("button", "freset", pins.length > 1 ? "Unpin all" : "Unpin");
      clr.type = "button";
      clr.dataset.key = "unpin-all";
      clr.addEventListener("click", () => { pins = []; store.set("pins", pins); render(); });
      head.append(clr);
      const grid = h("div", "compare-grid");
      grid.style.setProperty("--n", n);
      grid.append(...pins.map((s) => chartPanel(SLOT.get(s), pw, {inCompare: true})));
      compareEl.replaceChildren(head, grid);
    } else compareEl.replaceChildren();

    // Expanded chart: redrawn on every render so a click inside it still filters.
    if (expanded) {
      const c = SLOT.get(expanded);
      const ew = Math.min(1100, window.innerWidth - 64);
      const top = h("header", "dlg-head");
      const qh = h("p", `dlg-q ${c.q.id}`);
      qh.append(h("span", "q-num", String(c.qi + 1)), c.q.q);
      const close = h("button", "ptool dlg-close");
      close.type = "button";
      close.dataset.key = "dlg-close";
      close.setAttribute("aria-label", "Close expanded chart");
      close.innerHTML = ICON.close;
      close.addEventListener("click", () => dlg.close());
      top.append(qh, close);
      const body = h("div", "dlg-body");
      body.append(drawChart(c, Math.max(260, ew - 56), false));
      dlg.replaceChildren(top, body);
    }
    hoverSig = "";
    if (key) root.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus({preventScroll: true});
  }

  new ResizeObserver(([e]) => {
    const w = Math.round(e.contentRect.width);
    if (w && Math.abs(w - width) > 4) { width = w; render(); }
  }).observe(rowsEl);
  let fitT;
  window.addEventListener("resize", () => { clearTimeout(fitT); fitT = setTimeout(() => { if (view !== "detail") fitAll(false); }, 120); });
  render();
  return root;
}
