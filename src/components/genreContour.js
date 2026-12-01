// Q3 chart 1 (Ishika): "Focus contour", average rating by genre for one activity.
// Ported from Ishika's Observable notebook. Her design is unchanged: genres sit
// around a circle, distance from the centre is the average rating, nested
// contour lines trace the shape, the top genre is marked, and a ranking beside
// it opens the songs behind each genre.
// House-rule changes: rows come from the shared loader, the person comes from the
// global "Whose Wrapped?" selector (her Listener dropdown was removed), the rating
// dropdown became a Focus / Fit switch, the radius is fixed to the 1–5 scale,
// genres under 10 songs are skipped (team minimum for genres), the decorative
// gradient became plain ink, and every genre gets a 95% CI and its top
// contributor in the tooltip (genre is partly confounded with person).
import * as d3 from "npm:d3";
import {INK, MUTED, FAINT, GRID, SURFACE, focusColor, CREDITS, PERSON_COLOR, figure, toggle, pills, hoverTip, stat, el, linkKey} from "./theme.js";

const MIN_GENRE = 10;
const ACTS = ["Studying", "Commuting", "Chores", "Relaxing or hobbies", "Exercising", "Socializing", "All"];
const actName = (a) => (a === "All" ? "All activities" : a === "Relaxing or hobbies" ? "Relaxing / hobbies" : a);
const RATINGS = {Focus: "focus", Fit: "fit"};
const f2 = (v) => v.toFixed(2), f1 = (v) => v.toFixed(1);

let activity = "Studying", rating = "Focus", picked = null; // survive re-renders

export function model(allRows, {person = "Everyone", activity: act = "Studying", rating: rt = "Focus"} = {}) {
  const key = RATINGS[rt];
  const genres = [...new Set(allRows.map((d) => d.genre))].filter((g) => g && g !== "Unsure").sort(d3.ascending);
  const rows = allRows.filter((d) => genres.includes(d.genre) && (act === "All" || d.activity === act)
    && (person === "Everyone" || d.name === person));
  const summaries = genres.map((genre, i) => {
    const songs = rows.filter((d) => d.genre === genre);
    const s = songs.length ? stat(songs.map((d) => d[key])) : {n: 0};
    const top = songs.length ? d3.greatest(d3.rollups(songs, (v) => v.length, (d) => d.name), (d) => d[1]) : null;
    return {genre, songs, ...s, ok: songs.length >= MIN_GENRE, angle: (i * 2 * Math.PI) / genres.length,
      top: top ? {name: top[0], share: top[1] / songs.length} : null};
  });
  const ranked = summaries.filter((d) => d.ok).sort((a, b) => d3.descending(a.mean, b.mean));
  return {key, summaries, ranked, n: rows.length};
}

function headline(m, person, act, rt) {
  const who = person === "Everyone" ? "" : `${person}: `;
  const where = act === "All" ? "Across activities" : `For ${actName(act).toLowerCase()}`;
  const r = m.ranked;
  if (r.length < 2) return `${who}Too few songs per genre to rank ${act === "All" ? "" : actName(act).toLowerCase()}`.trim();
  const [best, worst] = [r[0], r.at(-1)];
  const word = rt === "Focus" ? "focus" : "fit";
  // Do the top and bottom genres' CIs separate?
  if (best.lo > worst.hi) return `${who}${where}, ${best.genre} rated highest for ${word} (${f1(best.mean)}) and ${worst.genre} lowest (${f1(worst.mean)})`;
  return `${who}${where}, no genre clearly beats another for ${word}`;
}

function contour(m, width, tip, onPick) {
  const size = Math.min(width, 520);
  const R = size < 400 ? 0.31 * size : 132, R0 = R * 0.32;
  const radius = d3.scaleLinear().domain([1, 5]).range([R0, R]).clamp(true);
  const x = (a, r) => Math.sin(a) * r, y = (a, r) => -Math.cos(a) * r;
  const H = size * 0.78, pad = size / 2;
  const svg = d3.create("svg").attr("class", "gc-svg").attr("viewBox", [-pad, -H / 2, size, H]).attr("width", size)
    .attr("role", "img").attr("aria-label", "Average rating by genre, farther from centre is higher")
    .style("font-family", "Inter, system-ui, sans-serif");

  // Reference circles at ratings 1, 3 and 5, labelled between the last and first genre.
  const between = (2 * Math.PI * (m.summaries.length - 0.5)) / m.summaries.length;
  for (const v of [1, 3, 5]) {
    svg.append("circle").attr("r", radius(v)).attr("fill", "none").attr("stroke", GRID).attr("stroke-dasharray", "2 6");
    svg.append("text").attr("x", x(between, radius(v))).attr("y", y(between, radius(v))).attr("dy", "0.35em")
      .attr("text-anchor", "middle").attr("font-size", 10).attr("fill", FAINT).text(v);
  }

  // The contour joins the well-sampled genres in order; thin genres are skipped
  // (their labels are faint). Her gaps split the shape into fragments whenever
  // two neighbours were missing, which hid single genres.
  const pts = m.summaries.filter((d) => d.ok);
  if (pts.length >= 3) for (const f of [0.3, 0.45, 0.6, 0.75, 0.9, 1]) {
    const line = d3.line().curve(d3.curveCatmullRomClosed.alpha(0.5))
      .x((d) => x(d.angle, radius(d.mean) * f)).y((d) => y(d.angle, radius(d.mean) * f));
    svg.append("path").attr("d", line(pts)).attr("fill", "none").attr("stroke", INK)
      .attr("stroke-width", f === 1 ? 2 : 1).attr("stroke-opacity", f === 1 ? 1 : 0.12 + f * 0.25);
  }

  const best = m.ranked[0];
  const small = size < 400;
  svg.append("g").selectAll("text").data(m.summaries).join("text")
    .attr("x", (d) => x(d.angle, R + 16)).attr("y", (d) => y(d.angle, R + 16)).attr("dy", "0.35em")
    .attr("text-anchor", (d) => (Math.abs(Math.sin(d.angle)) < 0.2 ? "middle" : Math.sin(d.angle) > 0 ? "start" : "end"))
    .attr("font-size", small ? 10 : 12).attr("font-weight", (d) => (d === best ? 700 : 400))
    .attr("fill", (d) => (d.ok ? (d === best ? INK : MUTED) : FAINT))
    .text((d) => (small ? d.genre.replace("/Rap", "").replace("/Soul", "") : d.genre));

  const dots = svg.append("g").selectAll("g").data(m.ranked).join("g").attr("class", "gc-g").attr("data-link", (d) => linkKey({genre: d.genre}))
    .attr("tabindex", 0).attr("role", "button").attr("aria-label", (d) => `${d.genre}, ${f2(d.mean)}`)
    .style("cursor", "pointer").style("outline", "none");
  dots.append("circle").attr("cx", (d) => x(d.angle, radius(d.mean))).attr("cy", (d) => y(d.angle, radius(d.mean)))
    .attr("r", 14).attr("fill", "transparent");
  dots.append("circle").attr("cx", (d) => x(d.angle, radius(d.mean))).attr("cy", (d) => y(d.angle, radius(d.mean)))
    .attr("r", (d) => (d === best ? 7 : 5)).attr("fill", (d) => focusColor(d.mean))
    .attr("stroke", (d) => (d === best ? INK : SURFACE)).attr("stroke-width", 2);
  const show = (event, d) => tip.show(event.currentTarget.lastChild, d.genre, [
    ["Average", `${f2(d.mean)} (95% CI ${f1(d.lo)}–${f1(d.hi)})`],
    ["Songs", String(d.n)],
    ...(d.top ? [["Most logged by", `${d.top.name} (${Math.round(d.top.share * 100)}%)`]] : [])
  ]);
  dots.on("pointerenter", show).on("focus", show).on("pointerleave blur", () => tip.hide())
    .on("click", (e, d) => onPick(d.genre))
    .on("keydown", (e, d) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(d.genre); } });
  return svg.node();
}

function side(m, person, act, onPick) {
  const box = el("div", "gc-side");
  box.append(el("p", "gc-side-title", `${actName(act)} · ${person}`));
  const ol = el("ol", "gc-rank");
  for (const d of [...m.ranked, ...m.summaries.filter((s) => !s.ok)]) {
    const li = el("li", d === m.ranked[0] ? "top" : d.ok ? "" : "thin");
    const b = el("button");
    b.type = "button";
    b.dataset.link = linkKey({genre: d.genre});
    b.setAttribute("aria-pressed", String(picked === d.genre));
    const v = el("span", "v");
    if (d.ok) v.append(el("b", "", f2(d.mean)), document.createTextNode(` · n ${d.n}`));
    else { v.textContent = `n ${d.n}, too few`; b.disabled = true; }
    b.append(el("span", "g", d.genre), v);
    if (d.ok) b.addEventListener("click", () => onPick(d.genre));
    li.append(b);
    ol.append(li);
  }
  box.append(ol);
  return box;
}

function songs(m, person) {
  const d = m.summaries.find((s) => s.genre === picked && s.ok);
  const box = el("div", "panel gc-detail");
  box.setAttribute("aria-live", "polite");
  if (!d) { box.append(el("p", "lm-m-n", "Select a genre (a dot or a row in the ranking) to see its songs.")); return box; }
  box.append(el("p", "gc-side-title", `${d.genre}: ${f2(d.mean)} average across ${d.n} songs`));
  const ul = el("ul", "gc-songs");
  for (const s of [...d.songs].sort((a, b) => b[m.key] - a[m.key])) {
    const li = el("li");
    li.append(el("span", "", `${s.song}${person === "Everyone" ? ` · ${s.name}` : ""}`), el("span", "f", `${m.key} ${s[m.key]}`));
    ul.append(li);
  }
  box.append(ul);
  return box;
}

// Dashboard mode (`lock: true`): the dashboard has already filtered the rows, so the
// controls that repeat a dashboard filter are hidden and follow the dashboard instead
// ("all", or its activity). The story never passes it.
// `genre` / `onGenre`: the dashboard's genre filter, kept in sync with this chart's pick.
export function genreContour(allRows, {person = "Everyone", width = 760, lock = false, genre = null, onGenre, activity: dashActivity = null} = {}) {
  const wrap = el("div");
  if (lock) { activity = (ACTS.includes(dashActivity) ? dashActivity : "All"); picked = genre; }
  const render = () => {
    const m = model(allRows, {person, activity, rating});
    if (picked && !m.ranked.some((d) => d.genre === picked)) picked = null;
    const controls = el("div", "chart-controls");
    if (!lock) controls.append(pills(ACTS, activity, (v) => { activity = v; picked = null; render(); }, "Activity", actName));
    const c2 = el("div", "chart-controls");
    c2.append(toggle(Object.keys(RATINGS), rating, (v) => { rating = v; render(); }, "Rating"));
    const ctl = el("div");
    ctl.append(controls, c2);
    const onPick = (g) => { picked = g; if (onGenre) onGenre(g); else render(); };
    const plot = el("div");
    const row = el("div", "gc");
    const tip = hoverTip(plot);
    row.append(contour(m, Math.min(width, 560), tip, onPick), side(m, person, activity, onPick));
    plot.prepend(row);
    plot.append(songs(m, person));
    const top = m.ranked[0]?.top;
    const lean = person === "Everyone" && top && top.share >= 0.6 ? ` ${m.ranked[0].genre} songs here are ${Math.round(top.share * 100)}% ${top.name}’s, so this partly reflects one listener.` : "";
    wrap.replaceChildren(figure({
      title: headline(m, person, activity, rating),
      sub: `Farther from the centre = higher average ${rating.toLowerCase()} rating (1–5). Faint genres have under ${MIN_GENRE} songs and are skipped.`,
      controls: ctl,
      plot,
      credit: CREDITS.q3a,
      note: `${m.n} songs. “Highest/lowest” needs the two genres’ 95% CIs to separate.${lean} Everyone pools songs; genre is partly linked to who logged it (hip-hop is mostly Sami’s), so the tooltip names each genre’s top contributor. “Unsure” genre is left out.`
    }));
  };
  render();
  return wrap;
}
