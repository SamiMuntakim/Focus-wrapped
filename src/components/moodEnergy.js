// Q2 chart 2 (Sneegha): "Activity mood journey + energy check".
// Ported from Sneegha's Observable notebook. Her design is unchanged: pick an
// activity, see the most common mood before and after listening, then compare
// the energy people wanted with the energy of the songs they played.
// House-rule changes: rows come from the shared loader, the person comes from
// the global "Whose Wrapped?" selector, her emoji faces are kept with the mood
// word under them, wanted/played get 95% CIs and a tooltip, text uses
// text tokens, and the focus comparison shows songs close to vs far from the
// wanted energy side by side (her notebook computed both, showed one).
import * as d3 from "npm:d3";
import {INK, MUTED, FAINT, CREDITS, MIN_N, figure, toggle, stat, hoverTip, keyItem} from "./theme.js";

// Validated on #121212 (dataviz validator: band, chroma, CVD ΔE 26.4, contrast all pass).
export const WANTED = "#4c95e8";
export const PLAYED = "#c4841a";

const GOOD_BEFORE = ["Calm", "Happy", "Motivated"];
const GOOD_AFTER = ["More relaxed", "Happy", "Calm", "More alert", "More motivated"];
const ACTS = ["Studying", "Exercising", "Chores", "Socializing", "Commuting", "Relaxing or hobbies"];
const MIN_PANEL = 8; // fewer songs than this and the panel says so instead of guessing
const actLabel = (a) => (a === "All" ? "All activities" : a === "Relaxing or hobbies" ? "Relaxing / hobbies" : a);
const pct = (v) => (v == null ? "–" : `${Math.round(v * 100)}%`);
const f1 = (v) => v.toFixed(1);

let act = "Studying"; // survives re-renders when the person changes

const top = (arr, key) => {
  const c = d3.rollups(arr, (v) => v.length, (d) => d[key]).sort((a, b) => b[1] - a[1])[0];
  return c ? {m: c[0], p: c[1] / arr.length} : null;
};
const share = (arr, f) => (arr.length ? arr.filter(f).length / arr.length : null);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// Sneegha's emoji faces, as in her notebook.
const BEFORE = {Neutral: "😐", Tired: "😴", Stressed: "😫", Calm: "🙂", Anxious: "😟", Happy: "😄", Motivated: "💪", Sad: "😢"};
const AFTER = {"More relaxed": "😌", Happy: "😄", Calm: "🙂", "More alert": "🧐", "More motivated": "💪", Neutral: "😐",
  "More distracted": "😵", Stressed: "😫", "More fatigued": "🥱", Sad: "😢", Anxious: "😟"};
const emoji = (mood) => BEFORE[mood] ?? AFTER[mood] ?? "";

function moodFace(cap, mood, p) {
  const box = el("div", "mood-face");
  const face = el("div", "mood-emoji", emoji(mood));
  face.setAttribute("aria-hidden", "true");
  box.append(el("div", "mood-cap", cap), face, el("div", "mood-word", mood), el("div", "mood-pct", `${pct(p)} of songs`));
  return box;
}

function energyTrack(d, tip) {
  const w = stat(d.map((r) => r.wanted)), p = stat(d.map((r) => r.played));
  const pos = (v) => `${((v - 1) / 4) * 100}%`;
  const track = el("div", "e-track");
  track.append(el("div", "e-line"));
  for (const v of [1, 2, 3, 4, 5]) {
    const t = el("div", "e-tick", v === 1 ? "1 Calm" : v === 5 ? "5 Intense" : String(v));
    t.style.left = pos(v);
    if (v === 1) t.style.transform = "translateX(-9px)"; // keep end labels inside the card
    if (v === 5) t.style.transform = "translateX(calc(-100% + 9px))";
    track.append(t);
  }
  for (const [s, color, up, name] of [[w, WANTED, true, "You wanted"], [p, PLAYED, false, "Songs played"]]) {
    const ci = el("div", "e-ci");
    ci.style.left = pos(s.lo); ci.style.width = `calc(${pos(s.hi)} - ${pos(s.lo)})`; ci.style.background = color;
    ci.style.top = up ? "calc(50% - 9px)" : "calc(50% + 3px)";
    const dot = el("div", "e-dot");
    dot.style.left = pos(s.mean); dot.style.background = color;
    dot.tabIndex = 0;
    dot.setAttribute("aria-label", `${name} ${f1(s.mean)}`);
    const lab = el("div", `e-lab ${up ? "up" : "down"}`, `${name} ${f1(s.mean)}`);
    lab.style.left = pos(s.mean);
    const show = () => tip.show(dot, name === "You wanted" ? "Energy wanted" : "Energy of songs played",
      [["Average", `${s.mean.toFixed(2)} of 5`], ["95% CI", `${f1(s.lo)}–${f1(s.hi)}`], ["Songs", String(s.n)]]);
    for (const [ev, fn] of [["pointerenter", show], ["focus", show], ["pointerleave", tip.hide], ["blur", tip.hide]]) dot.addEventListener(ev, fn);
    track.append(ci, dot, lab);
  }
  return {track, w, p};
}

function focusChip(title, arr, total) {
  const c = el("div", "e-chip");
  c.append(el("div", "e-chip-title", title));
  const v = el("div", "e-chip-val");
  if (arr.length >= MIN_N) {
    const s = stat(arr.map((r) => r.focus));
    v.append(document.createTextNode(f1(s.mean)), el("span", null, " focus"));
    c.append(v, el("div", "e-chip-n", `95% CI ${f1(s.lo)}–${f1(s.hi)} · ${arr.length} songs (${pct(arr.length / total)})${arr.length < 10 ? " · small sample" : ""}`));
  } else {
    v.textContent = "–";
    v.style.color = FAINT;
    c.append(v, el("div", "e-chip-n", `${arr.length} songs, too few to rate`));
  }
  return c;
}

// Dashboard mode (`lock: true`): the dashboard has already filtered the rows, so the
// controls that repeat a dashboard filter are hidden and follow the dashboard instead
// ("all", or its activity). The story never passes it.
export function moodEnergy(allRows, {person = "Everyone", lock = false, activity: dashActivity = null} = {}) {
  const rows = allRows.filter((r) => ACTS.includes(r.activity) && r.moodBefore && r.moodAfter)
    .filter((r) => person === "Everyone" || r.name === person)
    .map((r) => ({...r, played: r.energy}));
  const wrap = el("div");

  const render = () => {
    if (lock) act = (ACTS.includes(dashActivity) ? dashActivity : "All");
    const opts = ["All", ...ACTS].map(actLabel);
    const controls = el("div", "chart-controls");
    const pills = toggle(opts, actLabel(act), (v) => { act = ["All", ...ACTS].find((a) => actLabel(a) === v); render(); }, "Activity");
    pills.classList.add("pills");
    if (!lock) controls.append(pills);

    const d = rows.filter((r) => act === "All" || r.activity === act);
    const who = person === "Everyone" ? "everyone" : person;
    if (d.length < MIN_PANEL) {
      wrap.replaceChildren(figure({
        title: `Not enough ${actLabel(act).toLowerCase()} songs for ${person === "Everyone" ? "this selection" : person}`,
        sub: `Only ${d.length} songs. Try another activity${person === "Everyone" ? "" : " or person"}.`,
        controls, plot: el("div"), credit: CREDITS.q2b
      }));
      return;
    }

    const body = el("div", "mood-energy");
    const tip = hoverTip(body);

    // ---- mood journey
    const b = top(d, "moodBefore"), a = top(d, "moodAfter");
    const gb = share(d, (r) => GOOD_BEFORE.includes(r.moodBefore)), ga = share(d, (r) => GOOD_AFTER.includes(r.moodAfter));
    const journey = el("div", "mood-journey");
    const mid = el("div", "mood-mid");
    mid.append(el("div", "mood-arrow", "→"), el("div", "mood-cap", "good mood"),
      el("div", "mood-shift", `${pct(gb)} → ${pct(ga)} ${ga > gb ? "▲" : ga < gb ? "▼" : ""}`));
    journey.append(moodFace("Most common start", b.m, b.p), mid, moodFace("Most common end", a.m, a.p));

    // ---- energy check
    const {track, w, p} = energyTrack(d, tip);
    const gap = p.mean - w.mean;
    const close = d.filter((r) => Math.abs(r.played - r.wanted) <= 1), off = d.filter((r) => Math.abs(r.played - r.wanted) >= 2);
    const energy = el("div", "energy-check");
    const head = el("div", "e-head");
    const need = el("div", "e-need");
    need.append(document.createTextNode(act === "All" ? "these songs needed " : "this activity needs "), el("b", null, `${f1(d3.mean(d, (r) => r.need))}/5`), document.createTextNode(" focus"));
    head.append(el("div", "e-title", "Energy check"), need);
    const key = el("div", "chart-key");
    key.append(keyItem(WANTED, "Energy wanted"), keyItem(PLAYED, "Energy played"));
    const chips = el("div", "e-chips");
    chips.append(focusChip("✅ Song within 1 step of what you wanted", close, d.length), focusChip("Song 2+ steps off what you wanted", off, d.length));
    energy.append(head, key, track, chips);
    body.append(journey, energy);

    const verdict = Math.abs(gap) < 0.3 ? "Songs matched the energy you wanted"
      : gap > 0 ? `Songs ran ${f1(gap)} more intense than you wanted` : `Songs ran ${f1(-gap)} calmer than you wanted`;
    const tail = off.length ? `${pct(off.length / d.length)} of songs were 2+ steps off.` : "No song was 2+ steps off.";
    const subject = person === "Everyone" ? "we start" : `${person} starts`;
    const ends = person === "Everyone" ? "end" : "ends";

    wrap.replaceChildren(figure({
      title: `${actLabel(act)}: ${subject} ${emoji(b.m)} ${b.m.toLowerCase()} and ${ends} ${emoji(a.m)} ${a.m.toLowerCase()}`.replace(/ {2,}/g, " "),
      sub: `${verdict}. ${tail}`,
      controls,
      plot: body,
      credit: CREDITS.q2b,
      note: `Mood: the most common mood before and after listening (${d.length} songs, ${who}). Good mood before = calm, happy or motivated; after = relaxed, happy, calm, alert or motivated. Energy: 1 = calm, 5 = intense; bars show 95% CIs. Focus is hidden below ${MIN_N} songs.`
    }));
  };
  render();
  return wrap;
}
