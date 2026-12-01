// Text screens around the eight charts: how the data was collected, the
// dataset, the research questions, and a written answer to each question.
// The charts carry the evidence; these screens only state it in words. Every
// number is computed from the shared rows and follows "Whose Wrapped?".
import * as d3 from "npm:d3";
import {PEOPLE, MIN_N, fmt, list} from "./theme.js";

// ---------- the research questions ----------
export const QUESTIONS = [
  {
    id: "q1", n: 1, field: "q1", label: "Lyrics and cognitive load",
    title: "Do lyrics get in the way when the task gets hard?",
    full: "How does the presence or absence of lyrics influence self-reported focus across activities requiring different levels of concentration? Are lyrics associated with greater distraction during cognitively demanding tasks, such as studying, compared to repetitive, low-concentration activities, such as chores?",
    method: "We split every song by lyrics vs no lyrics and compared focus ratings at each level of focus required. Some of us barely played instrumentals, so we compared each person against themselves."
  },
  {
    id: "q2", n: 2, field: "q2", label: "The energy mismatch habit",
    title: "Do we play the energy the task needs, or just what we always play?",
    full: "Do listeners naturally choose music with energy levels that match their activities’ focus requirements, or do they frequently select mismatched, high-energy music out of habit? To what extent are these mismatched choices associated with lower focus ratings?",
    method: "For every song we logged two numbers: the energy we wanted for the task and the energy the song actually had. The difference is the mismatch."
  },
  {
    id: "q3", n: 3, field: "q3", label: "Genre by task type",
    title: "Is there a best genre, or does it depend on the task?",
    full: "Which music genres are associated with the highest average focus ratings for low-stimulus activities, such as commuting or cooking, compared to high-concentration activities, such as studying? Does the genre associated with the highest focus rating differ depending on the concentration level required by the activity?",
    method: "We ranked genres by average focus separately for easy tasks (focus required 1–2) and hard tasks (4–5), keeping only genres with enough songs to trust."
  },
  {
    id: "q4", n: 4, field: "q4", label: "Overstimulation thresholds",
    title: "Where does each of us hit our overstimulation limit?",
    full: "To what extent do personal thresholds for musical overstimulation vary among individual team members? For example, some members may maintain high focus while studying with high-energy music containing lyrics, while others may require low-energy music without lyrics to achieve similar levels of focus.",
    method: "For each person we followed hard-task focus as song energy rose from 1 to 5, and found the highest energy at which focus still held up (3.5 or more)."
  }
];

const ev = (rows) => rows.filter((d) => !d.exercise);
const mine = (rows, person) => (person === "Everyone" ? rows : rows.filter((d) => d.name === person));
const hardOf = (rows) => ev(rows).filter((d) => d.task === "Hard");
const focus = (d) => d.focus;
const pct = (v) => (v == null || Number.isNaN(v) ? "–" : `${Math.round(v * 100)}%`);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"})[c]);
const poss = (name) => (name.endsWith("s") ? `${name}’` : `${name}’s`);
const owner = (person) => (person === "Everyone" ? "our" : poss(person));
const share = (rows, test) => (rows.length ? rows.filter(test).length / rows.length : NaN);

// Two-sample difference (b − a) with a normal-approximation 95% CI.
function diff(a, b, f = focus) {
  if (a.length < 2 || b.length < 2) return {d: NaN, lo: NaN, hi: NaN};
  const ma = d3.mean(a, f), mb = d3.mean(b, f);
  const se = Math.sqrt(d3.variance(a, f) / a.length + d3.variance(b, f) / b.length) || 0;
  return {d: mb - ma, lo: mb - ma - 1.96 * se, hi: mb - ma + 1.96 * se};
}
const clear = (r) => r.lo > 0 || r.hi < 0;

function h(...parts) {
  const t = document.createElement("template");
  t.innerHTML = parts.join("").trim();
  if (t.content.children.length === 1) return t.content.firstElementChild;
  const d = document.createElement("div");
  d.append(t.content);
  return d;
}

// ---------- answers ----------
export function lyricsStats(rows, person) {
  const base = ev(mine(rows, person)).filter((d) => d.lyrics === "Yes" || d.lyrics === "No");
  const people = person === "Everyone" ? PEOPLE : [person];
  // Centre on each person's own average so the comparison is within-person.
  const avg = new Map(people.map((p) => [p, d3.mean(base.filter((d) => d.name === p), focus)]));
  const level = (task) => {
    const r = base.filter((d) => d.task === task);
    const both = people.filter((p) => {
      const pr = r.filter((d) => d.name === p);
      return pr.filter((d) => d.lyrics === "Yes").length >= MIN_N && pr.filter((d) => d.lyrics === "No").length >= MIN_N;
    });
    const used = r.filter((d) => both.includes(d.name));
    const L = used.filter((d) => d.lyrics === "Yes"), I = used.filter((d) => d.lyrics === "No");
    const c = (d) => d.focus - avg.get(d.name);
    const g = diff(L, I, person === "Everyone" ? c : focus);
    const per = both.map((p) => ({name: p, gap: d3.mean(I.filter((d) => d.name === p), focus) - d3.mean(L.filter((d) => d.name === p), focus)}));
    return {...g, both, per, nL: L.length, nI: I.length, mL: d3.mean(L, focus), mI: d3.mean(I, focus),
      distL: share(L, (d) => d.focus <= 2), distI: share(I, (d) => d.focus <= 2)};
  };
  const hard = level("Hard"), easy = level("Easy");
  const ok = hard.both.length > 0;
  const hardHurts = ok && clear(hard) && hard.d > 0;
  const easyFlat = easy.both.length && (!clear(easy) || Math.abs(easy.d) < 0.3);
  let answer, verdict;
  if (!ok) { answer = "Can’t tell"; verdict = `${esc(person)} logged too few instrumental songs on hard tasks to compare against.`; }
  else if (hardHurts && easyFlat) { answer = "Yes, but only on hard tasks"; verdict = "Lyrics lowered focus on hard tasks. On easy tasks they made no clear difference."; }
  else if (hardHurts && !easy.both.length) { answer = "Yes, on hard tasks"; verdict = "Lyrics lowered focus on hard tasks. There were too few instrumental songs on easy tasks to compare."; }
  else if (hardHurts && easy.d < 0) { answer = "Yes, on hard tasks"; verdict = "Lyrics lowered focus on hard tasks but slightly raised it on easy ones."; }
  else if (hardHurts) { answer = "Yes, and most on hard tasks"; verdict = "Lyrics lowered focus on every kind of task, most of all on hard ones."; }
  else { answer = "Not clearly"; verdict = `Lyrics didn’t clearly change ${owner(person)} focus, even on hard tasks.`; }
  return {hard, easy, ok, answer, verdict, yes: hardHurts};
}

export function mismatchStats(rows, person) {
  const r = ev(mine(rows, person));
  const level = (rs) => {
    const ok = rs.filter((d) => d.mismatch <= 0), over = rs.filter((d) => d.mismatch > 0), way = rs.filter((d) => d.mismatch >= 2);
    return {n: rs.length, wanted: d3.mean(rs, (d) => d.wanted), played: d3.mean(rs, (d) => d.energy),
      over: share(rs, (d) => d.mismatch > 0), fOk: d3.mean(ok, focus), fOver: d3.mean(over, focus), fWay: d3.mean(way, focus),
      nOk: ok.length, nOver: over.length, nWay: way.length, cost: diff(over, ok)};
  };
  const hard = level(r.filter((d) => d.task === "Hard")), easy = level(r.filter((d) => d.task === "Easy"));
  const habit = hard.n >= MIN_N && hard.over >= 0.4;
  const costly = hard.nOk >= MIN_N && hard.nOver >= MIN_N && clear(hard.cost) && hard.cost.d > 0;
  let answer, verdict;
  if (hard.n < MIN_N) { answer = "Can’t tell"; verdict = "Too few hard-task songs to judge."; }
  else if (habit && costly) { answer = "Often mismatched, and it cost focus"; verdict = "On hard tasks the music was usually more intense than we wanted, and focus was lower when it was."; }
  else if (habit) { answer = "Mismatched, but focus held up"; verdict = "Most hard-task songs were more intense than wanted, but it didn’t clearly cost focus."; }
  else { answer = "Mostly matched"; verdict = "Song energy mostly matched what the task called for."; }
  return {hard, easy, answer, verdict};
}

export function genreStats(rows, person) {
  const r = ev(mine(rows, person)).filter((d) => d.genre && d.genre !== "Unsure");
  const minN = person === "Everyone" ? 10 : MIN_N;
  const rank = (task) => d3.rollups(r.filter((d) => d.task === task), (v) => ({
      n: v.length, f: d3.mean(v, focus), people: new Set(v.map((d) => d.name)).size,
      se: Math.sqrt((d3.variance(v, focus) || 0) / v.length),
      top: d3.greatest(d3.rollups(v, (x) => x.length, (d) => d.name), (e) => e[1])
    }), (d) => d.genre)
    .filter(([, v]) => v.n >= minN && (person !== "Everyone" || v.people >= 2))
    .map(([g, v]) => ({g, ...v, share: v.top ? v.top[1] / v.n : 0}))
    .sort((a, b) => b.f - a.f);
  const easy = rank("Easy"), hard = rank("Hard");
  const spread = (l) => (l.length > 1 ? l[0].f - l.at(-1).f : NaN);
  const ok = easy.length >= 2 && hard.length >= 2;
  const differs = ok && easy[0].g !== hard[0].g;
  let answer, verdict;
  if (!ok) { answer = "Can’t tell"; verdict = "Not enough genres with enough songs on both kinds of task."; }
  else if (differs) { answer = "Yes, the top genre changes"; verdict = `${esc(hard[0].g)} rated highest on hard tasks and ${esc(easy[0].g)} on easy tasks.`; }
  else { answer = "No, the same genre leads"; verdict = `${esc(hard[0].g)} rated highest on both easy and hard tasks.`; }
  return {easy, hard, spreadE: spread(easy), spreadH: spread(hard), ok, differs, answer, verdict};
}

export function thresholdStats(rows) {
  return PEOPLE.map((p) => {
    const r = hardOf(rows.filter((d) => d.name === p));
    const byE = d3.range(1, 6).map((e) => {
      const s = r.filter((d) => d.energy === e);
      return {e, n: s.length, m: d3.mean(s, focus)};
    });
    const enough = byE.filter((o) => o.n >= 3);
    const holds = enough.filter((o) => o.m >= 3.5).map((o) => o.e);
    const allOk = enough.length > 0 && enough.every((o) => o.m >= 3.5);
    const low = d3.mean(r.filter((d) => d.energy <= 2), focus), high = d3.mean(r.filter((d) => d.energy >= 4), focus);
    const L = r.filter((d) => d.lyrics === "Yes"), I = r.filter((d) => d.lyrics === "No");
    const templated = p === "Manavpreet"; // near-identical ratings per activity; see DESIGN_NOTES
    let limit, label;
    if (templated) { limit = null; label = "Flat ratings"; }
    else if (allOk) { limit = 5; label = "No limit found"; }
    else if (holds.length) { limit = Math.max(...holds); label = `Limit: energy ${limit}`; }
    else { limit = 0; label = "Struggles at any energy"; }
    return {name: p, n: r.length, byE, low, high, drop: low - high, limit, label, templated, allOk,
      lyr: d3.mean(L, focus), ins: d3.mean(I, focus), nL: L.length, nI: I.length};
  });
}

// ---------- screens ----------
// A headline built as its own element, so it can be split into words without
// fighting Framework over a reactive text node.
export const headline = (text, cls = "big") => h(`<h2 class="${cls} split">${esc(text)}</h2>`);

export function introLede(rows, person) {
  if (person === "Everyone")
    return h(`<p class="lede reveal">Five of us logged ${rows.length.toLocaleString("en-US")} songs while going about our week and rated how each one affected our focus.</p>`);
  const n = mine(rows, person).length;
  return h(`<p class="lede reveal">${esc(person)} logged ${n} of our ${rows.length.toLocaleString("en-US")} songs. This version of the story uses ${esc(poss(person))} songs wherever it can.</p>`);
}

// A moving strip of the activities and genres we logged, for the intro.
export function ticker(rows) {
  const names = (key) => d3.rollups(rows.filter((d) => d[key] && d[key] !== "Unsure" && d[key] !== "Other"), (v) => v.length, (d) => d[key])
    .sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const items = [...names("activity").slice(0, 6), ...names("genre").slice(0, 8)];
  const run = items.map((t) => `<span>${esc(t)}</span>`).join("");
  return h(`<div class="ticker" aria-hidden="true"><div class="ticker-track">${run}${run}</div></div>`);
}

export function collection() {
  return h(`<div>
      <h2 class="big split">How we collected the data</h2>
      <p class="body reveal">Whenever one of us listened to music while doing something, we filled in one row of a shared form. We played whatever we would normally play.</p>
      <div class="fields">
        <div class="reveal">
          <h3>What we wrote down</h3>
          <ul>
            <li>Song and artist</li>
            <li>Activity (studying, commuting, chores, exercise and so on)</li>
            <li>Genre, and whether the song had lyrics</li>
            <li>Time of day</li>
            <li>Mood before and after listening</li>
            <li>How familiar the song was</li>
            <li>Whether the task got done, and how hard it felt</li>
          </ul>
        </div>
        <div class="reveal">
          <h3>What we rated, 1 to 5</h3>
          <dl>
            <dt>Song energy</dt><dd>How intense the song was</dd>
            <dt>Energy wanted</dt><dd>How intense we wanted music to be for the task</dd>
            <dt>Focus required</dt><dd>How much concentration the task needed</dd>
            <dt>Fit</dt><dd>How well the song suited the moment</dd>
            <dt>Effect on focus</dt><dd>1 = hurt our focus, 5 = helped it</dd>
          </dl>
        </div>
      </div>
    </div>`);
}

export function dataset(rows, person) {
  const r = mine(rows, person);
  const genres = new Set(r.map((d) => d.genre).filter((g) => g && g !== "Unsure")).size;
  const acts = new Set(r.map((d) => d.activity)).size;
  const top = (key) => d3.rollups(r.filter((d) => d[key] && d[key] !== "Unsure"), (v) => v.length, (d) => d[key])
    .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${esc(k)} (${n})`).join(", ");
  const table = PEOPLE.map((p) => {
    const pr = rows.filter((d) => d.name === p);
    const act = d3.greatest(d3.rollups(pr, (v) => v.length, (d) => d.activity), (e) => e[1])?.[0] ?? "–";
    return `<tr class="reveal${person === p ? " sel" : ""}"><th scope="row">${p}</th><td>${pr.length}</td><td>${esc(act)}</td><td>${pct(share(pr, (d) => d.lyrics === "No"))}</td><td>${hardOf(pr).length}</td></tr>`;
  }).join("");
  return h(`<div>
      <h2 class="big split">${person === "Everyone" ? "The dataset" : `${esc(poss(person))} data`}</h2>
      <div class="bignums">
        <div class="bn reveal"><strong data-count="${r.length}">${r.length.toLocaleString("en-US")}</strong><span>songs</span></div>
        <div class="bn reveal"><strong data-count="${Math.round(share(r, (d) => d.lyrics === "Yes") * 100)}" data-suffix="%">${pct(share(r, (d) => d.lyrics === "Yes"))}</strong><span>with lyrics</span></div>
        <div class="bn reveal"><strong data-count="${acts}">${acts}</strong><span>activities</span></div>
        <div class="bn reveal"><strong data-count="${genres}">${genres}</strong><span>genres</span></div>
      </div>
      <p class="body wide reveal">Most logged activities: ${top("activity")}. Most logged genres: ${top("genre")}.</p>
    </div>`, `<div >
      <table class="who-table">
        <thead><tr><th scope="col">Listener</th><th scope="col">Songs</th><th scope="col">Most common activity</th><th scope="col">Instrumental</th><th scope="col">Hard-task songs</th></tr></thead>
        <tbody>${table}</tbody>
      </table>
      <p class="fineprint reveal">Hard tasks are songs where focus required was 4 or 5, not counting exercise. The listeners played very different music, which is why several comparisons later are made within each person.</p>
    </div>`);
}

export function questionList() {
  return h(`<div>
      <h2 class="big split">Our four research questions</h2>
      <ol class="qlist">${QUESTIONS.map((q) => `
        <li class="${q.field} reveal"><b>${q.n}</b><span><strong>${q.label}</strong>${q.full}</span></li>`).join("")}</ol>
    </div>`);
}

function finding(q, s, paras, charts) {
  return h(`<div class="disc ${q.field}">
      <span class="ghost" aria-hidden="true">${q.n}</span>
      <p class="num reveal">Question ${q.n}: what we found</p>
      <h2 class="big split pop">${esc(s.answer)}.</h2>
      <p class="lead reveal">${s.verdict}</p>
      ${paras.filter(Boolean).map((p) => `<p class="body reveal">${p}</p>`).join("")}
      <p class="see reveal">Shown in ${charts}.</p>
    </div>`);
}

export function lyricsDiscovery(rows, person) {
  const s = lyricsStats(rows, person), q = QUESTIONS[0];
  const charts = "Sneegha’s activity rings and Tausif’s lyrics mosaics";
  if (!s.ok) return finding(q, s, ["Switch to Everyone to see the team result."], charts);
  const H = s.hard, E = s.easy;
  const paras = person === "Everyone" ? [
    `On hard tasks, songs with lyrics scored ${fmt(H.d)} points lower than instrumental songs, comparing each person against their own average. ${pct(H.distL)} of hard-task songs with lyrics were rated as distracting (1 or 2), against ${pct(H.distI)} without lyrics.`,
    E.both.length ? `On easy tasks such as chores and commuting the difference was ${fmt(Math.abs(E.d))} points${clear(E) ? "" : ", which is within the noise"}.` : "",
    `${H.per.filter((p) => p.gap > 0).length} of the ${H.both.length} people who played both kinds of song (${list(H.per.map((p) => p.name))}) focused better on hard tasks without lyrics. Manavpreet logged no instrumental songs, so those songs aren’t part of this comparison.`
  ] : [
    `On hard tasks, ${esc(person)} rated focus ${fmt(H.mI)} without lyrics and ${fmt(H.mL)} with them (${H.nI} and ${H.nL} songs).`,
    E.both.length ? `On easy tasks it was ${fmt(E.mI)} without lyrics and ${fmt(E.mL)} with them.` : `There were too few instrumental songs on easy tasks to compare.`
  ];
  return finding(q, s, paras, charts);
}

export function mismatchDiscovery(rows, person) {
  const s = mismatchStats(rows, person), q = QUESTIONS[1], H = s.hard, E = s.easy;
  const we = person === "Everyone" ? "we" : esc(person);
  const paras = H.n < MIN_N ? [] : [
    `On hard tasks ${we} wanted music at an average energy of ${fmt(H.wanted)} but played songs at ${fmt(H.played)}. On easy tasks the two were close (${fmt(E.wanted)} wanted, ${fmt(E.played)} played). ${pct(H.over)} of hard-task songs were more intense than wanted, compared with ${pct(E.over)} on easy tasks.`,
    H.nOk >= MIN_N && H.nOver >= MIN_N ? `When the song matched or was calmer than wanted, hard-task focus averaged ${fmt(H.fOk)}. When it was more intense, it averaged ${fmt(H.fOver)}${H.nWay >= MIN_N ? `, and ${fmt(H.fWay)} when it was two or more steps too intense` : ""}. On easy tasks a mismatch made little difference (${fmt(E.fOk)} vs ${fmt(E.fOver)}).` : ""
  ];
  return finding(q, s, paras, "Sami’s mismatch chart and Sneegha’s energy check");
}

export function genreDiscovery(rows, person) {
  const s = genreStats(rows, person), q = QUESTIONS[2];
  const charts = "Ishika’s focus contour and Manavpreet’s genre dumbbells";
  if (!s.ok) return finding(q, s, ["Switch to Everyone to compare genres across the team."], charts);
  const top = s.hard[0], bottom = s.hard.at(-1);
  const paras = [
    `On hard tasks, ${esc(top.g)} averaged ${fmt(top.f)} and ${esc(bottom.g)} ${fmt(bottom.f)}, a spread of ${fmt(s.spreadH)} points. On easy tasks every genre with enough songs fell within ${fmt(s.spreadE)} points of each other, so genre mattered much less.`,
    person === "Everyone" ? `Genre is tied to who played it: ${pct(top.share)} of ${esc(top.g)} hard-task songs came from ${esc(top.top?.[0])}. Calm genres rated highest, but partly because the listeners who played them were the ones who focused well on hard tasks.` : ""
  ];
  return finding(q, s, paras, charts);
}

export function thresholdDiscovery(rows, person) {
  const all = thresholdStats(rows), q = QUESTIONS[3];
  const real = all.filter((p) => !p.templated && p.n >= 10);
  const robust = real.filter((p) => p.allOk);
  const fragile = real.filter((p) => !p.allOk && p.limit > 0).sort((a, b) => a.limit - b.limit);
  const low = real.filter((p) => p.limit === 0);
  const varies = robust.length && (fragile.length || low.length);
  const s = {answer: varies ? "It varies a lot" : "It varies", verdict: "There is no single energy level that works for all of us."};
  const line = (p) => p.templated
    ? `<li class="reveal"><b>${p.name}</b>: ratings were nearly identical within each activity, so no limit can be read from them.</li>`
    : `<li class="reveal${person === p.name ? " sel" : ""}"><b>${p.name}</b>: ${p.allOk ? "focus stayed at 3.5 or above at every energy level" : p.limit > 0 ? `focus held up to energy ${p.limit}, then dropped` : "focus stayed below 3.5 at every energy level"}. Calm songs (energy 1–2) ${fmt(p.low)}, intense songs (4–5) ${fmt(p.high)}${p.nI >= 3 && p.nL >= 3 ? `; with lyrics ${fmt(p.lyr)}, without ${fmt(p.ins)}` : ""}.${p.n < 20 ? ` Only ${p.n} hard-task songs.` : ""}</li>`;
  const el = finding(q, s, [
    `${robust.length ? `${list(robust.map((p) => p.name))} kept focus high on hard tasks even with the most intense songs. ` : ""}${fragile.length ? `${list(fragile.map((p) => `${p.name} (above energy ${p.limit})`))} lost focus once songs got more intense. ` : ""}${low.length ? `${list(low.map((p) => p.name))} found hard tasks difficult whatever the energy.` : ""}`
  ], "Ishika’s focus faces and Tausif’s familiarity grooves");
  const ul = document.createElement("ul");
  ul.className = "people";
  ul.innerHTML = all.map(line).join("");
  el.querySelector(".see").before(ul);
  return el;
}

export function recap(rows, person) {
  const res = [lyricsStats(rows, person), mismatchStats(rows, person), genreStats(rows, person)];
  const me = thresholdStats(rows).find((p) => p.name === person);
  const q4 = me
    ? {answer: me.templated ? "No clear limit" : me.allOk ? "No limit found" : me.limit > 0 ? `Limit at energy ${me.limit}` : "Low at every energy", verdict: me.templated ? "Ratings were too uniform to read a limit." : `Hard-task focus went from ${fmt(me.low)} with calm songs to ${fmt(me.high)} with intense ones.`}
    : {answer: "It varies a lot", verdict: "There is no single energy level that works for all of us."};
  const items = [...res, q4];
  return h(`<div>
      <h2 class="big split">${person === "Everyone" ? "What we found" : `What we found for ${esc(person)}`}</h2>
      <ol class="recap">${QUESTIONS.map((q, i) => `
        <li class="${q.field} reveal"><b>${q.n}</b><div><p class="rc-q">${q.title}</p><p class="rc-a">${esc(items[i].answer)}.</p><p class="rc-v">${items[i].verdict}</p></div></li>`).join("")}
      </ol>
    </div>`);
}
