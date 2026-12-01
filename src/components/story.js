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
    // Screen reveal: each screen plays its entrance once, when its top quarter
    // is in view. If its content is redrawn later (a new person picked in
    // "Whose Wrapped?"), the entrance plays again for the new content.
    const play = (s) => {
      prepare(s);
      s.classList.remove("is-in");
      void s.offsetWidth; // restart CSS transitions
      s.classList.add("is-in");
      countUp(s);
    };
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { play(e.target); io.unobserve(e.target); }
    }, {threshold: 0, rootMargin: "0px 0px -25% 0px"});
    screens.forEach((s) => { prepare(s); io.observe(s); });
    new MutationObserver((records) => {
      const hit = new Set();
      for (const r of records) {
        const s = r.target.closest?.("section.screen");
        if (s && s.classList.contains("is-in") && [...r.addedNodes].some((n) => n.nodeType === 1 && (n.matches(".reveal, .split, [data-count]") || n.querySelector?.(".reveal, .split, [data-count]")))) hit.add(s);
      }
      hit.forEach(play);
    }).observe(document.querySelector("#observablehq-main") || document.body, {childList: true, subtree: true});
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

const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Give a screen's animated items their order (--i drives the stagger), and
// split .split headlines into words so they can rise in one at a time.
function prepare(s) {
  s.querySelectorAll(".split:not([data-split])").forEach((el) => {
    el.dataset.split = "";
    const words = el.textContent.trim().split(/\s+/);
    el.replaceChildren(...words.flatMap((w, i) => {
      const outer = document.createElement("span");
      outer.className = "w";
      const inner = document.createElement("span");
      inner.textContent = w;
      inner.style.setProperty("--w", i);
      outer.append(inner);
      return i ? [" ", outer] : [outer];
    }));
  });
  s.querySelectorAll(".reveal").forEach((r, i) => r.style.setProperty("--i", Math.min(i, 10)));
}

// Big numbers count up from zero. The real value is already in the markup, and
// a timer puts it back in case animation frames are paused (background tab).
function countUp(s) {
  if (reduced()) return;
  s.querySelectorAll("[data-count]").forEach((el) => {
    const to = +el.dataset.count, suf = el.dataset.suffix || "", final = el.textContent;
    const t0 = performance.now(), dur = 1400;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 4))).toLocaleString("en-US") + suf;
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    setTimeout(() => { el.textContent = final; }, dur + 200);
  });
}
