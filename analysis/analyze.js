// Quick analysis for all four questions. Run: npm run analyze [-- --no-manav]
import {readFileSync} from "node:fs";
import {tsvParse} from "d3-dsv";
import {mean, deviation, rollup, group} from "d3-array";
import {cleanRows, PEOPLE} from "../src/data/clean.js";

const raw = tsvParse(readFileSync(new URL("../src/data/music.tsv", import.meta.url), "utf8").replace(/^﻿/, ""));
let rows = cleanRows(raw);
const NO_MANAV = process.argv.includes("--no-manav");
if (NO_MANAV) rows = rows.filter((d) => d.name !== "Manavpreet");
const f1 = (v) => (v == null || Number.isNaN(v) ? "  –  " : v.toFixed(2));
const pct = (a, b) => (b ? Math.round((100 * a) / b) + "%" : "–");
const H = (s) => console.log(`\n=== ${s} ===`);

// ---- stats helpers ----
function betacf(a, b, x) {
  let m2, aa, c = 1, d = 1 - ((a + b) * x) / (a + 1), del, h;
  d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d); h = d;
  for (let m = 1; m <= 200; m++) {
    m2 = 2 * m; aa = (m * (b - m) * x) / ((a - 1 + m2) * (a + m2));
    d = 1 + aa * d; d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d); c = 1 + aa / c; c = Math.abs(c) < 1e-30 ? 1e-30 : c; h *= d * c;
    aa = (-(a + m) * (a + b + m) * x) / ((a + m2) * (a + 1 + m2));
    d = 1 + aa * d; d = 1 / (Math.abs(d) < 1e-30 ? 1e-30 : d); c = 1 + aa / c; c = Math.abs(c) < 1e-30 ? 1e-30 : c;
    del = d * c; h *= del; if (Math.abs(del - 1) < 3e-12) break;
  }
  return h;
}
function lgamma(z) { const g = 7, p = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]; if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lgamma(1 - z); z -= 1; let x = p[0]; for (let i = 1; i < g + 2; i++) x += p[i] / (z + i); const t = z + g + 0.5; return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x); }
function ibeta(x, a, b) { if (x <= 0) return 0; if (x >= 1) return 1; const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x)); return x < (a + 1) / (a + b + 2) ? (bt * betacf(a, b, x)) / a : 1 - (bt * betacf(b, a, 1 - x)) / b; }
const tp = (t, df) => ibeta(df / (df + t * t), df / 2, 0.5); // two-sided p
function welch(a, b) {
  if (a.length < 2 || b.length < 2) return {p: NaN, diff: NaN};
  const ma = mean(a), mb = mean(b), va = deviation(a) ** 2, vb = deviation(b) ** 2;
  const se = Math.sqrt(va / a.length + vb / b.length); const t = (ma - mb) / se;
  const df = (va / a.length + vb / b.length) ** 2 / ((va / a.length) ** 2 / (a.length - 1) + (vb / b.length) ** 2 / (b.length - 1));
  return {diff: ma - mb, t, df, p: tp(t, df)};
}
function corr(xs, ys) { const mx = mean(xs), my = mean(ys); let sxy = 0, sxx = 0, syy = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; syy += (ys[i] - my) ** 2; }); return sxy / Math.sqrt(sxx * syy); }
function slope(xs, ys) { const mx = mean(xs), my = mean(ys); let sxy = 0, sxx = 0; xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; }); return sxy / sxx; }
const ci = (a) => (a.length > 1 ? (1.96 * deviation(a)) / Math.sqrt(a.length) : NaN);
const fp = (p) => (Number.isNaN(p) ? "–" : p < 0.001 ? "<.001" : p.toFixed(3));

// ---- data checks ----
H(`DATA (${NO_MANAV ? "WITHOUT Manavpreet" : "all people"})`);
console.log(`raw rows ${raw.length}, clean rows ${rows.length}, dropped ${raw.length - cleanRows(raw).length}`);
console.log("per person:", Object.fromEntries(rollup(rows, (v) => v.length, (d) => d.name)));
console.log("lyrics by person:", PEOPLE.map((p) => `${p}: ` + ["Yes", "No", "Unsure"].map((l) => rows.filter((d) => d.name === p && d.lyrics === l).length).join("/")).join("  "));
console.log("genres:", [...rollup(rows, (v) => v.length, (d) => d.genre)].sort((a, b) => b[1] - a[1]).map(([g, n]) => `${g} ${n}`).join(", "));
console.log("activities:", [...rollup(rows, (v) => v.length, (d) => d.activity)].sort((a, b) => b[1] - a[1]).map(([g, n]) => `${g || "(blank)"} ${n}`).join(", "));

H("TEMPLATING CHECK: distinct (energy,wanted,need,fit,focus) combos per person×activity");
for (const p of PEOPLE) {
  const pr = rows.filter((d) => d.name === p); if (!pr.length) continue;
  const parts = [...group(pr, (d) => d.activity)].sort((a, b) => b[1].length - a[1].length).map(([a, v]) => {
    const combos = rollup(v, (x) => x.length, (d) => [d.energy, d.wanted, d.need, d.fit, d.focus].join(""));
    const top = [...combos].sort((a, b) => b[1] - a[1])[0];
    return `${a} n=${v.length} combos=${combos.size} top=${top[0]}(${pct(top[1], v.length)})`;
  });
  console.log(`${p}: ${parts.join(" | ")}`);
}
const tausEx = rows.filter((d) => d.name === "Tausif" && d.exercise);
console.log(`Tausif exercising: n=${tausEx.length}, need mean ${f1(mean(tausEx, (d) => d.need))}`);

// ---- Q2 recompute ----
H("Q2 MISMATCH (exercise excluded)");
const nx = rows.filter((d) => !d.exercise);
for (const t of ["Easy", "Medium", "Hard"]) {
  const r = nx.filter((d) => d.task === t);
  console.log(`${t}: n=${r.length} wanted ${f1(mean(r, (d) => d.wanted))} played ${f1(mean(r, (d) => d.energy))} over-intense ${pct(r.filter((d) => d.mismatch > 0).length, r.length)} focus ${f1(mean(r, (d) => d.focus))}`);
}
console.log(`r(need, energy) all rows = ${corr(rows.map((d) => d.need), rows.map((d) => d.energy)).toFixed(3)}`);
for (const t of ["Easy", "Hard"]) {
  const r = nx.filter((d) => d.task === t);
  const line = [-3, -2, -1, 0, 1, 2, 3].map((m) => { const c = r.filter((d) => d.mismatch === m).map((d) => d.focus); return `${m}:${f1(mean(c))}(${c.length})`; }).join(" ");
  const w = welch(r.filter((d) => d.mismatch <= 0).map((d) => d.focus), r.filter((d) => d.mismatch > 0).map((d) => d.focus));
  console.log(`${t} by mismatch: ${line}\n   matched-or-calmer minus too-intense = ${f1(w.diff)} p=${fp(w.p)}`);
}
{
  const lo = nx.filter((d) => d.load <= 7).map((d) => d.focus), hi = nx.filter((d) => d.load >= 8).map((d) => d.focus);
  console.log("load: " + [2, 3, 4, 5, 6, 7, 8, 9, 10].map((l) => { const c = nx.filter((d) => d.load === l).map((d) => d.focus); return `${l}:${f1(mean(c))}(${c.length})`; }).join(" "));
  const w = welch(lo, hi); console.log(`load<=7 ${f1(mean(lo))} vs >=8 ${f1(mean(hi))} p=${fp(w.p)}`);
}
for (const p of PEOPLE) {
  const r = nx.filter((d) => d.name === p && d.task === "Hard"); if (!r.length) continue;
  const m0 = r.filter((d) => d.mismatch <= 0).map((d) => d.focus), m2 = r.filter((d) => d.mismatch >= 2).map((d) => d.focus), m1 = r.filter((d) => d.mismatch > 0).map((d) => d.focus);
  console.log(`  ${p} hard: n=${r.length} wanted ${f1(mean(r, (d) => d.wanted))} played ${f1(mean(r, (d) => d.energy))} focus matched/calmer ${f1(mean(m0))}(${m0.length}) too-intense ${f1(mean(m1))}(${m1.length}) 2+ ${f1(mean(m2))}(${m2.length})`);
}

// ---- Q1 lyrics ----
H("Q1 LYRICS x TASK (exercise excluded, Unsure dropped)");
const ly = nx.filter((d) => d.lyrics === "Yes" || d.lyrics === "No");
for (const t of ["Easy", "Medium", "Hard"]) {
  const r = ly.filter((d) => d.task === t);
  const y = r.filter((d) => d.lyrics === "Yes").map((d) => d.focus), n = r.filter((d) => d.lyrics === "No").map((d) => d.focus);
  const w = welch(n, y);
  console.log(`${t} RAW: lyrics ${f1(mean(y))}±${f1(ci(y))} (n=${y.length})  instrumental ${f1(mean(n))}±${f1(ci(n))} (n=${n.length})  instr−lyr=${f1(w.diff)} p=${fp(w.p)}`);
  // within-person: for each person with both, diff of means; average weighted by min n
  const per = PEOPLE.map((p) => { const yy = y.length && r.filter((d) => d.name === p && d.lyrics === "Yes").map((d) => d.focus); const nn = r.filter((d) => d.name === p && d.lyrics === "No").map((d) => d.focus); return {p, yy, nn}; }).filter((o) => o.yy.length && o.nn.length);
  console.log(`   within-person: ` + per.map((o) => `${o.p} lyr ${f1(mean(o.yy))}(${o.yy.length}) instr ${f1(mean(o.nn))}(${o.nn.length}) Δ${f1(mean(o.nn) - mean(o.yy))}`).join(" | "));
  // person-centered comparison
  const pm = rollup(r, (v) => mean(v, (d) => d.focus), (d) => d.name);
  const cy = r.filter((d) => d.lyrics === "Yes").map((d) => d.focus - pm.get(d.name)), cn = r.filter((d) => d.lyrics === "No").map((d) => d.focus - pm.get(d.name));
  const wc = welch(cn, cy); console.log(`   person-centered instr−lyr = ${f1(wc.diff)} p=${fp(wc.p)}`);
}
// Activity-level view: studying vs chores
for (const a of ["Studying", "Chores", "Commuting", "Relaxing or hobbies"]) {
  const r = ly.filter((d) => d.activity === a);
  const per = PEOPLE.map((p) => { const yy = r.filter((d) => d.name === p && d.lyrics === "Yes").map((d) => d.focus), nn = r.filter((d) => d.name === p && d.lyrics === "No").map((d) => d.focus); return `${p} ${f1(mean(yy))}(${yy.length})/${f1(mean(nn))}(${nn.length})`; });
  console.log(`${a}: lyr/instr per person: ${per.join("  ")}`);
}
// Lyrics x energy on hard tasks
{
  const r = ly.filter((d) => d.task === "Hard");
  console.log("Hard tasks, focus by energy, lyrics vs instr: " + [1, 2, 3, 4, 5].map((e) => { const y = r.filter((d) => d.energy === e && d.lyrics === "Yes").map((d) => d.focus), n = r.filter((d) => d.energy === e && d.lyrics === "No").map((d) => d.focus); return `E${e} ${f1(mean(y))}(${y.length})/${f1(mean(n))}(${n.length})`; }).join("  "));
}

// ---- Q3 genre ----
H("Q3 GENRE x TASK (exercise excluded, min n 10)");
for (const t of ["Easy", "Hard"]) {
  const r = nx.filter((d) => d.task === t);
  const pm = rollup(r, (v) => mean(v, (d) => d.focus), (d) => d.name);
  const gs = [...group(r, (d) => d.genre)].map(([g, v]) => ({g, n: v.length, m: mean(v, (d) => d.focus), ci: ci(v.map((d) => d.focus)), adj: mean(v, (d) => d.focus - pm.get(d.name)), people: new Set(v.map((d) => d.name)).size, top: [...rollup(v, (x) => x.length, (d) => d.name)].sort((a, b) => b[1] - a[1])[0]}))
    .sort((a, b) => b.m - a.m);
  console.log(`${t} (n=${r.length}):`);
  gs.forEach((o) => console.log(`   ${o.n >= 10 ? " " : "x"} ${o.g.padEnd(12)} ${f1(o.m)}±${f1(o.ci)} n=${String(o.n).padStart(3)} people=${o.people} top=${o.top[0]} ${pct(o.top[1], o.n)}  person-adj ${f1(o.adj)}`));
}
// Genre energy
console.log("genre mean energy: " + [...rollup(nx, (v) => `${f1(mean(v, (d) => d.energy))}`, (d) => d.genre)].map(([g, e]) => `${g} ${e}`).join(", "));

// ---- Q4 thresholds ----
H("Q4 PERSONAL THRESHOLDS (hard tasks, exercise excluded)");
for (const p of PEOPLE) {
  const r = nx.filter((d) => d.name === p && d.task === "Hard"); if (!r.length) continue;
  const byE = [1, 2, 3, 4, 5].map((e) => { const c = r.filter((d) => d.energy === e).map((d) => d.focus); return {e, n: c.length, m: mean(c)}; });
  const ok = byE.filter((o) => o.n >= 3 && o.m >= 3.5).map((o) => o.e);
  const s = slope(r.map((d) => d.energy), r.map((d) => d.focus));
  const y = r.filter((d) => d.lyrics === "Yes").map((d) => d.focus), n = r.filter((d) => d.lyrics === "No").map((d) => d.focus);
  console.log(`${p.padEnd(10)} n=${r.length} slope focus~energy ${f1(s)}  ` + byE.map((o) => `E${o.e}:${f1(o.m)}(${o.n})`).join(" ") + `  highest E with focus>=3.5 (n>=3): ${ok.length ? Math.max(...ok) : "none"}  lyrics ${f1(mean(y))}(${y.length}) instr ${f1(mean(n))}(${n.length})`);
}
{
  const r = nx.filter((d) => d.task === "Hard");
  console.log("ALL hard: slope " + f1(slope(r.map((d) => d.energy), r.map((d) => d.focus))));
  const rAll = nx; console.log("All tasks per person slope: " + PEOPLE.map((p) => { const q = rAll.filter((d) => d.name === p); return q.length ? `${p} ${f1(slope(q.map((d) => d.energy), q.map((d) => d.focus)))}` : ""; }).join("  "));
}
