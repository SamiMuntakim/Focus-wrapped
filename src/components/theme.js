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
// Task demand, same as the dashboard key: easy (focus required 1–2) = --low,
// hard (4–5) = --high in team-dashboard/style.css.
export const EASY = "#ffb000";
export const HARD = "#ff8fc7";

// Focus outcome buckets (ratings 1–2 / 3 / 4–5). Same colours as the dashboard
// (--bad / --neutral / --good in team-dashboard/style.css) so a rating reads the
// same on both pages.
export const OUTCOME_NAME = ["Distracted", "No effect", "Helped focus"];
export const OUTCOME_COLOR = ["#ff5a4e", "#5e5e5e", "#2747c9"];
// Continuous version for a 1–5 mean (coral → grey → cobalt), shared with the dashboard.
export {focusColor} from "../team-dashboard/charts/palette.js";
export const bucket = (d) => (d.focus <= 2 ? 0 : d.focus === 3 ? 1 : 2);
// One accent for "the notable mark" (a tipping point, the top genre). Not identity.
export const ACCENT = "#ffb000";

// Chart authorship. Fill in names before submitting.
export const CREDITS = {
  q1a: "Sneegha",
  q1b: "Tausif",
  q2a: "Sami",
  q2b: "Sneegha",
  q3a: "Ishika",
  q3b: "Manavpreet",
  q4a: "Ishika",
  q4b: "Tausif"
};

export const MIN_N = 5;

// Linked hover (dashboard page). Charts tag a mark with what it stands for:
// el.dataset.link = linkKey({energy: 3, person: "Sami"}) → "energy:3 person:Sami".
// While one mark is hovered, the dashboard dims every mark in the same
// dimension that doesn't match. Nothing listens on the story page.
export const linkKey = (keys) => Object.entries(keys)
  .filter(([, v]) => v != null && v !== "Everyone")
  .map(([k, v]) => `${k}:${String(v).replace(/\s+/g, "_")}`).join(" ");
export const taskOfNeed = (k) => (k <= 2 ? "Easy" : k >= 4 ? "Hard" : "Medium");

export const list = (arr) => (arr.length > 1 ? `${arr.slice(0, -1).join(", ")} and ${arr.at(-1)}` : arr[0] ?? "");

export function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// Wrapping pill toggle (same radio group as toggle(), pill-styled).
export function pills(options, value, onChange, label, names = (o) => o) {
  const t = toggle(options, value, onChange, label);
  t.classList.add("pills");
  t.querySelectorAll("label").forEach((l, i) => { l.lastChild.textContent = names(options[i]); });
  return t;
}

// Set the global "Whose Wrapped?" selector from inside a chart.
export function choosePerson(p) {
  const sel = document.getElementById("whose");
  if (!sel || sel.value === p) return;
  sel.value = p;
  sel.dispatchEvent(new Event("input", {bubbles: true}));
}

// Mean with a normal-approximation 95% CI, clamped to the scale (1–5 by
// default; pass [0, 1] for shares). `se` is the standard error.
export function stat(values, [min, max] = [1, 5]) {
  const n = values.length;
  const mean = d3.mean(values);
  const se = n > 1 ? d3.deviation(values) / Math.sqrt(n) : 0;
  const half = 1.96 * se;
  return {n, mean, se, lo: Math.max(min, mean - half), hi: Math.min(max, mean + half)};
}

// Hover/focus tooltip for charts drawn without Plot (Plot charts use Plot.tip).
// Same look as Plot's tip: a title line, then label/value rows.
export function hoverTip(host) {
  host.style.position = "relative";
  const tip = document.createElement("div");
  tip.className = "htip";
  tip.setAttribute("role", "status");
  tip.hidden = true;
  host.append(tip);
  return {
    show(target, title, rows) {
      const h = document.createElement("strong");
      h.textContent = title;
      tip.replaceChildren(h, ...rows.map(([k, v]) => {
        const r = document.createElement("div");
        const a = document.createElement("span");
        a.textContent = `${k} `;
        const b = document.createElement("b");
        b.textContent = v;
        r.append(a, b);
        return r;
      }));
      tip.hidden = false;
      const hb = host.getBoundingClientRect(), tb = target.getBoundingClientRect();
      const w = tip.offsetWidth, ht = tip.offsetHeight;
      const x = Math.max(0, Math.min(hb.width - w, tb.left - hb.left + tb.width / 2 - w / 2));
      let y = tb.top - hb.top - ht - 8;
      if (tb.top - ht - 8 < 60) y = tb.bottom - hb.top + 8; // no room above (fixed top bar)
      tip.style.left = `${x}px`;
      tip.style.top = `${y}px`;
    },
    hide() { tip.hidden = true; }
  };
}

// A colored dot + label, for chart keys (text stays in text tokens).
export function keyItem(color, label) {
  const s = document.createElement("span");
  s.className = "key-item";
  const dot = document.createElement("i");
  dot.style.background = color;
  s.append(dot, document.createTextNode(label));
  return s;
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
