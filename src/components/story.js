// Story mechanics, ported from the portfolio's Wrapped slides: segmented progress
// bar (clickable), one screen per idea, and a fade-and-scale chapter reveal.
// Adapted from slide-index state to scroll position, so the dashboard stays a
// normal scrollable, linkable page.
import {PEOPLE} from "./theme.js";

// "Whose Wrapped?" selector. A native <select> is keyboard- and screen-reader
// friendly; Generators.input(picker) turns it into a reactive value.
export function personPicker(initial = "Everyone") {
  const sel = document.createElement("select");
  sel.id = "whose";
  for (const p of ["Everyone", ...PEOPLE]) sel.append(new Option(p === "Everyone" ? "Everyone" : p, p, false, p === initial));
  return sel;
}

export function topbar(picker) {
  const bar = document.createElement("header");
  bar.className = "topbar";
  const brand = document.createElement("span");
  brand.className = "brand";
  brand.textContent = "Focus Wrapped";
  const nav = document.createElement("nav");
  nav.className = "progress";
  nav.setAttribute("aria-label", "Story progress");
  const pick = document.createElement("div");
  pick.className = "picker";
  const lab = document.createElement("label");
  lab.htmlFor = picker.id;
  lab.textContent = "Whose Wrapped?";
  pick.append(lab, picker);
  const dash = document.createElement("a");
  dash.className = "toplink";
  dash.href = "./dashboard";
  dash.textContent = "Dashboard";
  bar.append(brand, nav, dash, pick);

  requestAnimationFrame(() => {
    const screens = [...document.querySelectorAll("section.screen")];
    const buttons = screens.map((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", s.dataset.label || `Screen ${i + 1}`);
      b.title = s.dataset.label || "";
      b.addEventListener("click", () => s.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"}));
      return b;
    });
    nav.replaceChildren(...buttons);
    // Chapter reveal: fires once per opener when it scrolls into view.
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }, {threshold: 0.35});
    screens.forEach((s) => io.observe(s));
    // Progress: current = last screen whose top is above mid-viewport.
    let raf = 0;
    const update = () => {
      const mid = innerHeight / 2;
      let cur = 0;
      screens.forEach((s, i) => { if (s.getBoundingClientRect().top < mid) cur = i; });
      buttons.forEach((b, i) => {
        b.classList.toggle("done", i < cur);
        b.setAttribute("aria-current", i === cur ? "true" : "false");
      });
    };
    addEventListener("scroll", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(update); }, {passive: true});
    update();
  });
  return bar;
}
