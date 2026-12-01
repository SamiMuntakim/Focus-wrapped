// Shared outcome colours for the dashboard, matching the colour key on the page:
// 1–2 = distracted (--bad), 3 = no effect (--neutral), 4–5 = helped (--good),
// and averages in between blend linearly. Colours come from the CSS tokens in
// team-dashboard/style.css so the charts and the legend can't drift apart.

const fallback = { bad: "#ff5a4e", neutral: "#5e5e5e", good: "#7f97ff" };

function token(name) {
  const value = typeof document === "undefined"
    ? ""
    : getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback[name];
}

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function mix(from, to, t) {
  const a = toRgb(from);
  const b = toRgb(to);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(", ")})`;
}

// score: a focus rating or mean on the 1–5 scale.
export function focusColor(score) {
  if (score === null || score === undefined || Number.isNaN(score)) return token("neutral");
  if (score <= 2) return token("bad");
  if (score >= 4) return token("good");
  return score < 3
    ? mix(token("bad"), token("neutral"), score - 2)
    : mix(token("neutral"), token("good"), score - 3);
}

// value: a 0–1 share where 1 is good for focus. With invert, 1 is bad
// (e.g. "felt harder than expected").
export function shareColor(value, { invert = false } = {}) {
  if (value === null || value === undefined || Number.isNaN(value)) return token("neutral");
  const t = Math.min(1, Math.max(0, invert ? 1 - value : value));
  return focusColor(1 + t * 4);
}
