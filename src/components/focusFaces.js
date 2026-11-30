// Q4 chart 1 (Ishika): "Where does focus drop?", one face per song-energy level.
// Ported from Ishika's Observable notebook. Her design is unchanged: five faces
// (energy 1–5), each filling with colour and frowning as the median focus rating
// falls, the two levels either side of a drop outlined, and a click to list the
// songs behind a face.
// House-rule changes: rows come from the shared loader, the person comes from the
// global "Whose Wrapped?" selector, and Everyone shows one row per person (small
// multiples) because a threshold is personal. Her activity and lyrics dropdowns
// became Task and Lyrics switches; "Hard tasks" leaves out Exercise (team
// decision). Drop endpoints need MIN_N songs (her notebook used 2); faces under
// MIN_N are greyed. Fill uses the shared "distracted" colour.
import * as d3 from "npm:d3";
import {INK, MUTED, FAINT, SURFACE, CREDITS, MIN_N, PEOPLE, PERSON_COLOR, OUTCOME_COLOR, figure, pills, hoverTip, stat, el, list, linkKey} from "./theme.js";

const LEVELS = [1, 2, 3, 4, 5];
const LOW = 2; // median focus at or below this = low focus
const TASKS = {
  "Hard tasks": (d) => d.need >= 4 && !d.exercise,
  "Studying": (d) => d.activity === "Studying",
  "All tasks": () => true
};
const LYR = {"Any lyrics": () => true, "With lyrics": (d) => d.lyrics === "Yes", "No lyrics": (d) => d.lyrics === "No"};

let task = "Hard tasks", lyr = "Any lyrics", picked = null; // survive re-renders

function personModel(rows) {
  const groups = LEVELS.map((energy) => {
    const songs = rows.filter((d) => d.energy === energy);
    return {energy, songs, n: songs.length, median: songs.length ? d3.median(songs, (d) => d.focus) : null,
      s: songs.length ? stat(songs.map((d) => d.focus)) : null};
  });
  const ok = groups.filter((g) => g.n >= MIN_N);
  // Her rule: the last well-sampled level that is not low, followed by the first
  // that is low, in order of energy.
  const lower = ok.filter((g) => g.median > LOW).at(-1);
  const upper = ok.filter((g) => g.median <= LOW)[0];
  const drop = lower && upper && lower.energy < upper.energy ? [lower.energy, upper.energy] : null;
  return {groups, drop, n: rows.length, anyLow: ok.some((g) => g.median <= LOW)};
}

export function model(allRows, {person = "Everyone", task: t = "Hard tasks", lyr: l = "Any lyrics"} = {}) {
  const rows = allRows.filter((d) => TASKS[t](d) && LYR[l](d));
  const who = person === "Everyone" ? PEOPLE : [person];
  return who.map((p) => ({person: p, ...personModel(rows.filter((d) => d.name === p))}));
}

const ctx = (t) => (t === "Hard tasks" ? "On hard tasks, " : t === "Studying" ? "While studying, " : "");

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

function headline(m, person, t) {
  const c = ctx(t);
  if (person !== "Everyone") {
    const r = m[0], lc = c;
    if (r.n < MIN_N) return `${person}: too few songs for this selection`;
    if (r.drop) return `${person}: ${cap(`${lc}focus drops between energy ${r.drop[0]} and ${r.drop[1]}`)}`;
    return r.anyLow ? `${person}: ${cap(`${lc}focus is low, but with no clear drop point`)}` : `${person}: ${cap(`${lc}focus never drops to ${LOW} or below at any energy`)}`;
  }
  // Manavpreet's rows look templated, so he is not used for the headline.
  const drops = m.filter((r) => r.person !== "Manavpreet" && r.n >= MIN_N && r.drop);
  if (!drops.length) return cap(`${c}no one’s focus clearly drops as songs get more intense`);
  if (drops.length === 1) return cap(`${c}only ${drops[0].person}’s focus drops as songs get more intense (energy ${drops[0].drop[0]} → ${drops[0].drop[1]})`);
  return cap(`${c}focus drops at a different energy for each of us: ${list(drops.map((r) => `${r.person} past ${r.drop[0]}`))}`);
}

function face(median, energy, uid) {
  const f = (5 - median) / 4; // 0 = best, 1 = worst
  const h = 160 * f;
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 200 200");
  svg.setAttribute("aria-hidden", "true");
  svg.innerHTML = `<defs><clipPath id="${uid}"><circle cx="100" cy="100" r="80"/></clipPath></defs>
    <rect x="20" y="${180 - h}" width="160" height="${h}" fill="${OUTCOME_COLOR[0]}" clip-path="url(#${uid})"/>
    <circle cx="100" cy="100" r="80" fill="none" stroke="${INK}" stroke-width="7"/>
    <circle cx="74" cy="80" r="8" fill="${INK}"/><circle cx="126" cy="80" r="8" fill="${INK}"/>
    <path d="M 62 122 Q 100 ${160 - 80 * f} 138 122" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`;
  return svg;
}

function grid(m, person, tip, onPick, onPerson, selectedEnergy = null, dashboardMode = false) {
  const box = el("div", "ff");
  const head = el("div", "ff-head");
  head.append(el("span", "", ""), ...LEVELS.map((e) => el("span", "", e === 1 ? "Energy 1 · calm" : e === 5 ? "5 · intense" : String(e))));
  box.append(head);
  const uid = Math.random().toString(36).slice(2);
  for (const r of m) {
    const row = el("div", "ff-row");
    row.dataset.link = linkKey({person: r.person});
    row.classList.toggle("selected-listener", person === r.person);
    const who = el("div", "ff-who");
    const name = el(onPerson ? "button" : "strong", onPerson ? "ff-listener" : "");
    name.append(Object.assign(el("i", "dot-i"), {style: `background:${PERSON_COLOR[r.person]}`}), document.createTextNode(r.person));
    if (onPerson) {
      name.type = "button";
      name.dataset.link = linkKey({person: r.person});
      name.setAttribute("aria-pressed", String(person === r.person));
      name.addEventListener("click", () => onPerson(r.person));
    }
    who.append(name, el("span", r.drop ? "drop" : "", r.n < MIN_N ? `${r.n} songs, too few` : r.drop ? `Drops at ${r.drop[0]} → ${r.drop[1]}` : "No clear drop"));
    row.append(who);
    for (const g of r.groups) {
      if (!g.n) {
        const e = el("div", "ff-face empty");
        e.append(el("span", "n", "no songs"));
        row.append(e);
        continue;
      }
      const b = el("button", "ff-face");
      b.type = "button";
      b.dataset.link = linkKey({energy: g.energy});
      if (g.n < MIN_N) b.classList.add("thin");
      if (r.drop && r.drop.includes(g.energy)) b.classList.add("end");
      const on = dashboardMode
        ? selectedEnergy === g.energy
        : picked && picked.person === r.person && picked.energy === g.energy;
      b.setAttribute("aria-pressed", String(!!on));
      b.setAttribute("aria-label", `${r.person}, energy ${g.energy}: median focus ${g.median}, ${g.n} songs`);
      b.append(face(g.median, g.energy, `ff-${uid}-${r.person}-${g.energy}`),
        el("span", "m", `${g.median}`), el("span", "n", `n ${g.n}`));
      const rows = [["Median focus", `${g.median} of 5`], ["Average", `${g.s.mean.toFixed(2)} (95% CI ${g.s.lo.toFixed(1)}–${g.s.hi.toFixed(1)})`], ["Songs", String(g.n)]];
      if (g.n <= 15) rows.push(["Ratings", g.songs.map((d) => d.focus).join(", ")]);
      if (g.n < MIN_N) rows.push(["Note", `under ${MIN_N} songs`]);
      const show = () => tip.show(b, `${r.person} · energy ${g.energy}`, rows);
      b.addEventListener("pointerenter", show);
      b.addEventListener("focus", show);
      b.addEventListener("pointerleave", () => tip.hide());
      b.addEventListener("blur", () => tip.hide());
      b.addEventListener("click", () => onPick({person: r.person, energy: g.energy}));
      row.append(b);
    }
    box.append(row);
  }
  return box;
}

function songs(m) {
  const box = el("div", "panel");
  box.setAttribute("aria-live", "polite");
  const r = picked && m.find((x) => x.person === picked.person);
  const g = r && r.groups.find((x) => x.energy === picked.energy && x.n);
  if (!g) { box.append(el("p", "lm-m-n", "Select a face to see the songs and focus ratings behind it.")); return box; }
  box.append(el("p", "gc-side-title", `${r.person} · energy ${g.energy}: ${g.n} songs, median focus ${g.median}`));
  const ul = el("ul", "ff-songs");
  for (const d of [...g.songs].sort((a, b) => a.focus - b.focus)) {
    const li = el("li");
    li.append(el("span", "", `${d.song} · ${d.activity}`), el("span", "f", `focus ${d.focus}`));
    ul.append(li);
  }
  box.append(ul);
  return box;
}

// Dashboard mode (`lock: true`): the dashboard has already filtered the rows, so the
// controls that repeat a dashboard filter are hidden and follow the dashboard instead
// ("all", or its activity). The story never passes it.
// `onEnergy`: tells the dashboard which energy level was picked.
export function focusFaces(allRows, {person = "Everyone", width = 760, lock = false, energy: selectedEnergy = null, task: dashboardTask = null, onEnergy, onPerson} = {}) {
  const wrap = el("div");
  if (lock) { task = "All tasks"; lyr = "Any lyrics"; }
  const render = () => {
    const m = model(allRows, {person: lock ? "Everyone" : person, task, lyr});
    const controls = el("div", "chart-controls");
    if (!lock) controls.append(pills(Object.keys(TASKS), task, (v) => { task = v; picked = null; render(); }, "Task"),
      pills(Object.keys(LYR), lyr, (v) => { lyr = v; picked = null; render(); }, "Lyrics"));
    const plot = el("div");
    const tip = hoverTip(plot);
    plot.prepend(grid(m, person, tip, (p) => { picked = p; if (onEnergy) onEnergy(p.energy); else render(); },
      lock ? (p) => { picked = null; onPerson?.(p); } : null, lock ? selectedEnergy : null, lock));
    plot.append(songs(m));
    const sessions = m.reduce((n, listener) => n + listener.n, 0);
    wrap.replaceChildren(figure({
      title: lock ? "When does song energy affect focus?" : headline(m, person, task),
      sub: lock
        ? sessions
          ? `${sessions} sessions across ${m.length} listeners match the filters. Select a listener name to filter the other charts, or an energy level to filter them by perceived song energy.`
          : "No sessions match these filters. All listener rows and energy levels remain available."
        : "Each face is the median focus rating at that song energy. More fill and a deeper frown mean weaker focus.",
      controls,
      plot,
      credit: CREDITS.q4a,
      note: lock
        ? `A drop is the last energy where median focus is above ${LOW}, followed by the first where it is ${LOW} or below; both need at least ${MIN_N} songs. Greyed faces have under ${MIN_N} songs; dashed boxes have none.${dashboardTask ? ` Current Task filter: ${dashboardTask}.` : ""} Manavpreet’s ratings look templated, so his row isn’t used for the takeaway. Hover or focus a face for exact values.`
        : `A drop is the last energy where median focus is above ${LOW}, followed by the first where it is ${LOW} or below; both need at least ${MIN_N} songs (outlined). Greyed faces have under ${MIN_N} songs; dashed boxes have none. “Hard tasks” = focus required 4–5, without Exercise. Manavpreet’s ratings look templated, so his row isn’t used for the headline. Hover or focus a face for exact values.`
    }));
  };
  render();
  return wrap;
}
