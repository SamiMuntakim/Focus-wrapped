// Design tokens and small helpers shared by every chart.
import * as d3 from "npm:d3";

export const PEOPLE = ["Ishika", "Sneegha", "Sami", "Tausif", "Manavpreet"];

// Validated with the dataviz palette checker on #121212 (all pairs):
// CVD ΔE ≥ 8.4, normal-vision ΔE ≥ 15.9, contrast ≥ 3:1.
export const PERSON_COLOR = {
  Ishika: "#9c5420",
  Sneegha: "#1a8cbd",
  Sami: "#7a52bd",
  Tausif: "#a8902a",
  Manavpreet: "#d24080"
};

export const INK = "#ffffff";
export const MUTED = "#b3b3b3";
export const FAINT = "#8a8f98";
export const GRID = "#2a2a2a";
export const SURFACE = "#121212";
export const EASY = "#8a8f98";
export const HARD = "#f2f2f2";

// Chart authorship. Fill in names before submitting.
export const CREDITS = {
  q1a: "Team member",
  q1b: "Team member",
  q2a: "Sami",
  q2b: "Team member",
  q3a: "Team member",
  q3b: "Team member",
  q4a: "Team member",
  q4b: "Team member"
};

export const MIN_N = 5;

// Mean with a normal-approximation 95% CI, clamped to the 1–5 scale.
export function stat(values) {
  const n = values.length;
  const mean = d3.mean(values);
  const half = n > 1 ? (1.96 * d3.deviation(values)) / Math.sqrt(n) : 0;
  return {n, mean, lo: Math.max(1, mean - half), hi: Math.min(5, mean + half)};
}

export const fmt = (v, d = 1) => (v == null || Number.isNaN(v) ? "–" : v.toFixed(d));
export const signed = (m) => (m > 0 ? `+${m}` : m < 0 ? `−${-m}` : "0");

export const plotStyle = {fontSize: "13px", color: MUTED, background: "transparent", fontFamily: "Inter, system-ui, sans-serif"};

// Chart figure: a title that states the finding, at most one line of context,
// the plot, then a credit and a small footnote.
export function figure({title, sub, plot, controls, note, credit}) {
  const root = document.createElement("figure");
  root.className = "chart";
  const h = document.createElement("h3");
  h.textContent = title;
  root.append(h);
  if (sub) {
    const p = document.createElement("p");
    p.className = "chart-sub";
    p.textContent = sub;
    root.append(p);
  }
  if (controls) root.append(controls);
  root.append(plot);
  const cap = document.createElement("figcaption");
  if (credit) {
    const c = document.createElement("span");
    c.className = "credit";
    c.textContent = `Chart by ${credit}`;
    cap.append(c);
  }
  if (note) {
    const n = document.createElement("span");
    n.className = "footnote";
    n.textContent = note;
    cap.append(n);
  }
  root.append(cap);
  return root;
}

// Accessible two-option toggle (radio group styled as segments).
export function toggle(options, value, onChange, label) {
  const wrap = document.createElement("div");
  wrap.className = "seg";
  wrap.setAttribute("role", "radiogroup");
  wrap.setAttribute("aria-label", label);
  const name = `seg-${Math.random().toString(36).slice(2)}`;
  for (const o of options) {
    const l = document.createElement("label");
    const i = document.createElement("input");
    i.type = "radio";
    i.name = name;
    i.value = o;
    i.checked = o === value;
    i.addEventListener("change", () => onChange(o));
    l.append(i, document.createTextNode(o));
    wrap.append(l);
  }
  return wrap;
}

// Re-render helper for charts with a local toggle.
export function stateful(render) {
  const slot = document.createElement("div");
  const update = () => slot.replaceChildren(render(update));
  update();
  return slot;
}
