// Q3 chart 2 (Manavpreet): "Genre and task demand", average focus by genre for
// easy vs hard tasks. Ported from Manavpreet's Observable notebook
// `@manavpreet-singh/untitled/2` (v11). His design is unchanged: one row per
// genre, an easy-task dot and a hard-task diamond joined by a line, session and
// listener counts on the right, hollow marks for thin groups, a weighting switch
// (each listener equal vs each song equal), a sort order, and a selected genre
// whose raw 1–5 rating mix is shown underneath.
// House-rule changes: rows come from the shared loader (his notebook embedded a
// 649-row snapshot with anonymised listeners), the person comes from the global
// "Whose Wrapped?" selector (his Listener dropdown was removed), the activity
// dropdown became pills, his teal/orange became the EASY/HARD tokens (Hard takes
// the person's colour), Exercise is left out of hard tasks, groups under MIN_N
// songs are hidden and under 10 songs are hollow, per-song means get 95% CIs,
// and the headline skips Manavpreet's rows (they look templated).
import * as d3 from "npm:d3";
import {INK, MUTED, FAINT, GRID, SURFACE, EASY, HARD, ACCENT, MIN_N, PERSON_COLOR, CREDITS, figure, toggle, pills, hoverTip, stat, el, linkKey} from "./theme.js";

const MIN_GENRE = 10;
const ACTS = ["All", "Studying", "Commuting", "Chores", "Relaxing or hobbies", "Socializing", "Exercising"];
const actName = (a) => (a === "All" ? "All activities" : a === "Relaxing or hobbies" ? "Relaxing / hobbies" : a);
const WEIGHTS = ["Each song equal", "Each listener equal"];
const ORDERS = ["Hard-task focus", "Easy-task focus", "A–Z"];
// Rating mix ramp, 1 (dark) → 5 (light) on the #121212 surface.
const RAMP = ["#3a3a3a", "#5a5d63", "#8a8f98", "#c2c5ca", "#f2f2f2"];
const f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);

let activity = "All", weight = WEIGHTS[0], order = ORDERS[0], picked = null; // survive re-renders

function group(rows, perListener) {
  const by = d3.group(rows, (d) => d.name);
  const values = rows.map((d) => d.focus);
  const s = rows.length ? stat(values) : {n: 0, mean: null};
  const mean = perListener && rows.length ? d3.mean([...by.values()], (v) => d3.mean(v, (d) => d.focus)) : s.mean;
  const counts = [1, 2, 3, 4, 5].map((v) => values.filter((x) => x === v).length);
  return {...s, mean, people: by.size, counts, ci: !perListener && rows.length > 1, rows};
}

export function model(allRows, {person = "Everyone", activity: act = "All", weight: w = WEIGHTS[0], skip = []} = {}) {
  const genres = [...new Set(allRows.map((d) => d.genre))].filter((g) => g && g !== "Unsure").sort(d3.ascending);
  const rows = allRows.filter((d) => genres.includes(d.genre) && (act === "All" || d.activity === act)
    && (person === "Everyone" || d.name === person) && !skip.includes(d.name));
  const easy = rows.filter((d) => d.task === "Easy");
  const hard = rows.filter((d) => d.task === "Hard" && !d.exercise); // team rule: no Exercise in hard tasks
  const perListener = person === "Everyone" && w === WEIGHTS[1];
  const stats = genres.map((genre) => {
    const e = group(easy.filter((d) => d.genre === genre), perListener);
    const h = group(hard.filter((d) => d.genre === genre), perListener);
    return {genre, easy: e, hard: h};
  });
  return {stats, n: rows.length, easy: easy.length, hard: hard.length,
    medium: rows.filter((d) => d.task === "Medium").length, hardEx: rows.filter((d) => d.task === "Hard" && d.exercise).length};
}

const solid = (g, person) => g.n >= MIN_GENRE && (person !== "Everyone" || g.people >= 2);

function headline(allRows, person, act) {
  // Manavpreet's rows look templated, so the Everyone headline leaves them out.
  const skip = person === "Everyone" ? ["Manavpreet"] : [];
  const m = model(allRows, {person, activity: act, skip});
  const who = person === "Everyone" ? "" : `${person}: `;
  const where = act === "All" ? "On hard tasks" : `On hard tasks (${actName(act).toLowerCase()})`;
  if (act === "Exercising") return `${who}Exercise isn’t counted as a hard task, so there’s nothing to compare`;
  const ok = m.stats.filter((d) => solid(d.hard, person)).sort((a, b) => d3.descending(a.hard.mean, b.hard.mean));
  if (ok.length < 2) return `${who}Too few hard-task songs per genre to compare${act === "All" ? "" : ` for ${actName(act).toLowerCase()}`}`;
  const [best, worst] = [ok[0], ok.at(-1)];
  const easyOk = m.stats.filter((d) => solid(d.easy, person));
  const spread = easyOk.length >= 2 ? d3.max(easyOk, (d) => d.easy.mean) - d3.min(easyOk, (d) => d.easy.mean) : null;
  const tail = spread != null && spread < best.hard.mean - worst.hard.mean
    ? `; on easy tasks genres sit within ${f1(spread)} of each other` : "";
  if (best.hard.lo > worst.hard.hi)
    return `${who}${where}, ${best.genre} helped focus most (${f1(best.hard.mean)}) and ${worst.genre} least (${f1(worst.hard.mean)})${tail}`;
  return `${who}${where}, no genre clearly beats another for focus`;
}

function chart(m, {person, width, tip, onPick}) {
  const narrow = width < 560;
  const hardColor = person === "Everyone" ? HARD : PERSON_COLOR[person];
  const labelW = narrow ? 88 : 132, countW = narrow ? 0 : 150, padR = narrow ? 12 : 24;
  const rowH = 48, top = 44, rows = m.stats;
  const H = top + rows.length * rowH + 36;
  const x = d3.scaleLinear().domain([1, 5]).range([labelW + 12, width - countW - padR]);
  const y = (i) => top + i * rowH + rowH / 2;
  const svg = d3.create("svg").attr("class", "gd-svg").attr("viewBox", [0, 0, width, H]).attr("width", width)
    .attr("role", "img").attr("aria-label", "Average focus by genre, easy-task dot and hard-task diamond")
    .style("font-family", "Inter, system-ui, sans-serif");

  // Scale, gridlines and column heads.
  for (let v = 1; v <= 5; v++) {
    svg.append("line").attr("x1", x(v)).attr("x2", x(v)).attr("y1", top - 6).attr("y2", H - 30).attr("stroke", GRID);
    svg.append("text").attr("x", x(v)).attr("y", H - 12).attr("text-anchor", "middle").attr("font-size", 12).attr("fill", MUTED).text(v);
  }
  svg.append("text").attr("x", x(3)).attr("y", 16).attr("text-anchor", "middle").attr("font-size", 12).attr("fill", MUTED)
    .text("Average focus rating (1 = hurt, 5 = helped)");
  if (!narrow) {
    const cx = [width - countW + 28, width - countW / 2 + 40];
    [["Easy", EASY, cx[0]], ["Hard", hardColor, cx[1]]].forEach(([t, c, cxx]) => {
      svg.append("text").attr("x", cxx).attr("y", 16).attr("text-anchor", "middle").attr("font-size", 12).attr("font-weight", 700).attr("fill", c).text(t);
      svg.append("text").attr("x", cxx).attr("y", 31).attr("text-anchor", "middle").attr("font-size", 10.5).attr("fill", FAINT)
        .text(person === "Everyone" ? "songs / people" : "songs");
    });
  }

  rows.forEach((g, i) => {
    const cy = y(i), sel = g.genre === picked;
    const row = svg.append("g").attr("class", "gd-row").attr("data-link", linkKey({genre: g.genre})).attr("tabindex", 0).attr("role", "button")
      .attr("aria-pressed", String(sel)).attr("aria-label", `Show the rating mix for ${g.genre}`).style("cursor", "pointer");
    row.append("rect").attr("x", 0).attr("y", cy - rowH / 2).attr("width", width).attr("height", rowH)
      .attr("rx", 6).attr("fill", sel ? ACCENT : "transparent").attr("fill-opacity", sel ? 0.14 : 1)
      .attr("stroke", sel ? ACCENT : "none");
    row.append("text").attr("x", labelW).attr("y", cy).attr("dy", "0.35em").attr("text-anchor", "end")
      .attr("font-size", narrow ? 12 : 13.5).attr("font-weight", sel ? 700 : 400)
      .attr("fill", solid(g.hard, person) || solid(g.easy, person) ? INK : FAINT)
      .text(narrow ? g.genre.replace("/Rap", "").replace("/Soul", "") : g.genre);
    const pick = () => onPick(g.genre);
    row.on("click", pick).on("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } });

    const e = g.easy, h = g.hard, show = (d) => d.n >= MIN_N && d.mean != null;
    if (show(e) && show(h))
      row.append("line").attr("x1", x(e.mean)).attr("x2", x(h.mean)).attr("y1", cy).attr("y2", cy)
        .attr("stroke", "#4a4a4a").attr("stroke-width", 2.5);
    [["Easy", e, EASY, -1], ["Hard", h, hardColor, 1]].forEach(([label, d, color, side]) => {
      if (!narrow) row.append("text").attr("x", label === "Easy" ? width - countW + 28 : width - countW / 2 + 40).attr("y", cy).attr("dy", "0.35em")
        .attr("text-anchor", "middle").attr("font-size", 12.5).attr("fill", d.n >= MIN_N ? color : FAINT)
        .style("font-variant-numeric", "tabular-nums").text(person === "Everyone" ? `${d.n} / ${d.people}` : d.n);
      if (!show(d)) {
        if (label === "Hard") row.append("text").attr("x", x(1) + 4).attr("y", cy + 12).attr("font-size", 10).attr("fill", FAINT)
          .text(d.n ? `hard: ${d.n} song${d.n > 1 ? "s" : ""}, too few` : "no hard-task songs");
        return;
      }
      const cx = x(d.mean), hollow = !solid(d, person);
      if (d.ci) row.append("line").attr("x1", x(d.lo)).attr("x2", x(d.hi)).attr("y1", cy + side * 5).attr("y2", cy + side * 5)
        .attr("stroke", color).attr("stroke-opacity", 0.55).attr("stroke-width", 1.5);
      const mark = label === "Easy"
        ? row.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 6)
        : row.append("path").attr("d", `M${cx},${cy - 7.5}L${cx + 7.5},${cy}L${cx},${cy + 7.5}L${cx - 7.5},${cy}Z`);
      mark.attr("fill", hollow ? SURFACE : color).attr("stroke", color).attr("stroke-width", 2).attr("data-link", linkKey({task: label}));
      row.append("text").attr("x", cx).attr("y", cy + side * 15).attr("dy", side < 0 ? 0 : "0.7em").attr("text-anchor", "middle")
        .attr("font-size", 10.5).attr("font-weight", 600).attr("fill", color).text(f1(d.mean));
      const hit = row.append("circle").attr("cx", cx).attr("cy", cy).attr("r", 11).attr("fill", "transparent");
      const tipRows = () => [
        ["Average focus", `${f2(d.mean)}${d.ci ? ` (95% CI ${f1(d.lo)}–${f1(d.hi)})` : ""}`],
        ["Songs", String(d.n)],
        ...(person === "Everyone" ? [["People", String(d.people)]] : []),
        ...(hollow ? [["Note", d.n < MIN_GENRE ? `under ${MIN_GENRE} songs` : "one person only"]] : [])
      ];
      hit.on("pointerenter", () => tip.show(hit.node(), `${g.genre}, ${label.toLowerCase()} tasks`, tipRows()))
        .on("pointerleave", () => tip.hide());
    });
    row.on("focus", () => tip.show(row.node().querySelector("text"), g.genre, [
      ["Easy", show(e) ? `${f2(e.mean)} (95% CI ${f1(e.lo)}–${f1(e.hi)}), ${e.n} songs` : `${e.n} songs, too few`],
      ["Hard", show(h) ? `${f2(h.mean)} (95% CI ${f1(h.lo)}–${f1(h.hi)}), ${h.n} songs` : `${h.n} songs, too few`]
    ])).on("blur", () => tip.hide());
  });
  return svg.node();
}

function mix(m, person, tip) {
  const g = m.stats.find((d) => d.genre === picked);
  const box = el("div", "panel gd-mix");
  box.setAttribute("aria-live", "polite");
  if (!g) { box.append(el("p", "lm-m-n", "Select a genre row to see how its songs were rated.")); return box; }
  box.append(el("p", "gc-side-title", `${g.genre}: how each song was rated for focus`));
  const key = el("div", "gd-key");
  RAMP.forEach((c, i) => {
    const s = el("span", "key-item");
    const dot = el("i");
    dot.style.background = c;
    s.append(dot, document.createTextNode(i === 0 ? "1 hurt" : i === 4 ? "5 helped" : String(i + 1)));
    key.append(s);
  });
  box.append(key);
  [["Easy", g.easy], ["Hard", g.hard]].forEach(([label, d]) => {
    const line = el("div", "gd-bar-row");
    line.append(el("span", "gd-bar-lab", label));
    const bar = el("div", "gd-bar");
    if (!d.n) bar.append(el("span", "lm-m-n", label === "Hard" && m.activity === "Exercising" ? "Exercise isn’t counted as a hard task" : "No songs"));
    d.counts.forEach((n, i) => {
      if (!n) return;
      const seg = el("span", "gd-seg", n / d.n >= 0.07 ? String(n) : "");
      seg.style.flex = String(n);
      seg.style.background = RAMP[i];
      seg.style.color = i >= 3 ? SURFACE : INK;
      seg.tabIndex = 0;
      const pct = `${Math.round((100 * n) / d.n)}%`;
      seg.setAttribute("aria-label", `${label} tasks, rating ${i + 1}: ${n} of ${d.n} songs (${pct})`);
      const showTip = () => tip.show(seg, `${g.genre}, ${label.toLowerCase()} tasks`, [["Rating", String(i + 1)], ["Songs", `${n} of ${d.n} (${pct})`]]);
      seg.addEventListener("pointerenter", showTip);
      seg.addEventListener("focus", showTip);
      seg.addEventListener("pointerleave", () => tip.hide());
      seg.addEventListener("blur", () => tip.hide());
      bar.append(seg);
    });
    line.append(bar, el("span", "gd-bar-n", d.n ? `n ${d.n}` : ""));
    box.append(line);
  });
  if (person === "Everyone" && g.hard.n) {
    const top = d3.greatest(d3.rollups(g.hard.rows, (v) => v.length, (d) => d.name), (d) => d[1]);
    if (top && top[1] / g.hard.n >= 0.5)
      box.append(el("p", "lm-m-n", `${Math.round((100 * top[1]) / g.hard.n)}% of ${g.genre}’s hard-task songs are ${top[0]}’s.`));
  }
  return box;
}

// Dashboard mode (`lock: true`): the dashboard has already filtered the rows, so the
// controls that repeat a dashboard filter are hidden and follow the dashboard instead
// ("all", or its activity). The story never passes it.
// `genre` / `onGenre`: the dashboard's genre filter, kept in sync with this chart's pick.
export function genreDemand(allRows, {person = "Everyone", width = 760, lock = false, genre = null, onGenre, activity: dashActivity = null, task: selectedTask = null} = {}) {
  const wrap = el("div");
  if (lock) { activity = (ACTS.includes(dashActivity) ? dashActivity : "All"); picked = genre; }
  const render = () => {
    const m = model(allRows, {person, activity, weight});
    m.activity = activity;
    const sortKey = order === ORDERS[0] ? "hard" : order === ORDERS[1] ? "easy" : null;
    if (sortKey) m.stats.sort((a, b) => {
      const va = a[sortKey].n >= MIN_N ? a[sortKey].mean : -1, vb = b[sortKey].n >= MIN_N ? b[sortKey].mean : -1;
      return d3.descending(va, vb) || d3.ascending(a.genre, b.genre);
    });
    if (!lock && (!picked || !m.stats.some((d) => d.genre === picked))) picked = m.stats[0]?.genre ?? null;

    const c1 = el("div", "chart-controls");
    if (!lock) c1.append(pills(ACTS, activity, (v) => { activity = v; render(); }, "Activity", actName));
    const c2 = el("div", "chart-controls");
    c2.append(toggle(ORDERS, order, (v) => { order = v; render(); }, "Sort genres by"));
    if (person === "Everyone") c2.append(toggle(WEIGHTS, weight, (v) => { weight = v; render(); }, "Weighting"));
    const ctl = el("div");
    ctl.append(c1, c2);

    const plot = el("div");
    const tip = hoverTip(plot);
    plot.prepend(chart(m, {person, width: Math.max(240, Math.min(width, 900)), tip, onPick: (g) => { picked = g; if (onGenre) onGenre(g); else render(); }}));
    plot.append(mix(m, person, tip));

    const perListener = person === "Everyone" && weight === WEIGHTS[1];
    wrap.replaceChildren(figure({
      title: lock ? "Which genres help focus?" : headline(allRows, person, activity),
      sub: lock
        ? `${headline(allRows, person, activity)}. Grey dots are Easy and diamonds are Hard. Task filtering is intentionally skipped here so both groups stay visible${selectedTask ? ` (Task filter: ${selectedTask})` : ""}.`
        : `Grey dot = easy tasks (focus required 1–2), ${person === "Everyone" ? "white" : person + "’s"} diamond = hard tasks (4–5). Select a genre for its rating mix.`,
      controls: ctl,
      plot,
      credit: CREDITS.q3b,
      note: `${m.n} songs: ${m.easy} easy, ${m.hard} hard; ${m.medium} medium-demand songs${m.hardEx ? ` and ${m.hardEx} hard Exercise songs` : ""} left out. `
        + `Hollow marks have under ${MIN_GENRE} songs${person === "Everyone" ? " or come from one person" : ""}; groups under ${MIN_N} songs aren’t drawn. `
        + (perListener ? "Each listener counts equally inside a genre, so no CI is shown. " : "Thin bars are 95% CIs. ")
        + `${person === "Everyone" ? "Manavpreet’s rows aren’t used for the headline (they look templated). " : ""}Self-rated: genre is linked to focus, not shown to cause it. “Unsure” genre is left out.`
    }));
  };
  render();
  return wrap;
}
