// Closing "Wrapped" cards: one per person, computed from the shared rows.
import * as d3 from "npm:d3";
import {PEOPLE, PERSON_COLOR, fmt} from "./theme.js";

const lum = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
// Pick whichever text color has more contrast on the card.
const textOn = (bg) => ((1.05) / (lum(bg) + 0.05) >= (lum(bg) + 0.05) / 0.0631 ? "#ffffff" : "#121212");

export function personSummary(rows, name) {
  const hard = rows.filter((d) => d.name === name && d.task === "Hard" && !d.exercise);
  const byE = d3.range(1, 6).map((e) => {
    const c = hard.filter((d) => d.energy === e);
    return {e, n: c.length, m: d3.mean(c, (d) => d.focus)};
  });
  const ok = byE.filter((o) => o.n >= 3 && o.m >= 3.5).map((o) => o.e);
  const enough = byE.filter((o) => o.n >= 3);
  const lyr = hard.filter((d) => d.lyrics === "Yes"), ins = hard.filter((d) => d.lyrics === "No");
  const gap = lyr.length >= 3 && ins.length >= 3 ? d3.mean(ins, (d) => d.focus) - d3.mean(lyr, (d) => d.focus) : null;
  const avg = d3.mean(hard, (d) => d.focus);
  const limit = ok.length ? Math.max(...ok) : null;
  const allOk = enough.length && enough.every((o) => o.m >= 3.5);
  const templated = name === "Manavpreet"; // near-identical ratings per activity; see DESIGN_NOTES
  const small = hard.length < 20;

  let line;
  if (templated) line = "Steady as a rock: focus sat at 3 whatever the energy, so no limit to report.";
  else if (allOk) line = "Focus held up on hard tasks at every energy level, even 5.";
  else if (limit && gap != null && gap >= 0.5) line = `Needs calm, instrumental music for hard tasks. Energy limit about ${limit}.`;
  else if (limit) line = `Hard tasks go best at energy ${limit} or below.`;
  else line = `Hard-task focus stayed near ${fmt(avg)} whatever the energy, so music isn’t the main lever.`;

  return {name, n: hard.length, noInstr: ins.length === 0, avg, limit, allOk, gap, line, templated, small, color: PERSON_COLOR[name]};
}

export function closingCards(rows, {person = "Everyone"} = {}) {
  const names = person === "Everyone" ? PEOPLE : [person];
  const wrap = document.createElement("div");
  wrap.className = names.length === 1 ? "cards single" : "cards";
  for (const name of names) {
    const s = personSummary(rows, name);
    const card = document.createElement("article");
    card.className = "pcard reveal";
    card.style.background = s.color;
    card.style.color = textOn(s.color);
    card.innerHTML = `
      <h3 class="who">${s.name}</h3>
      <p class="line">${s.line}</p>
      <dl>
        <dt>Hard-task songs</dt><dd>${s.n}</dd>
        <dt>Average focus</dt><dd>${fmt(s.avg)} / 5</dd>
        <dt>Energy limit</dt><dd>${s.templated ? "–" : s.allOk ? "none" : s.limit ?? "none found"}</dd>
        <dt>Instrumental boost</dt><dd>${s.noInstr ? "no instrumental songs" : s.gap == null ? "too few songs" : (s.gap >= 0 ? "+" : "−") + fmt(Math.abs(s.gap))}</dd>
      </dl>
      ${s.small && !s.templated ? `<p class="caveat">Only ${s.n} hard-task songs, so treat this as a hint.</p>` : ""}`;
    wrap.append(card);
  }
  return wrap;
}
