// Filter-change motion for every dashboard chart.
//
// Charts are rebuilt from scratch on each filter change, so motion works by
// matching marks across the old and new DOM with `data-motion-key` and
// animating from the old value to the new one:
//   - numeric SVG attributes (cx, cy, r, x1…y2, points, stroke-dash*) tween,
//     so dots glide, the radar shape morphs and vinyl segments sweep;
//   - `--pct` (conic rings) tweens, so rings fill or drain;
//   - `data-motion-text` elements count their number up or down;
//   - anything else whose class, colour or glyph changed flips in.
// New keyed marks grow in from zero. Observable Plot charts (no keys) redraw
// their lines, dots, areas and bars. Charts with nothing keyed fade up.
// Everything is skipped under prefers-reduced-motion.

// Slow and in-out so the movement itself is visible, not just the result.
const DURATION = 950;
const EASING = "cubic-bezier(0.65, 0, 0.35, 1)";       // ease-in-out
const OVERSHOOT = "cubic-bezier(0.34, 1.56, 0.64, 1)";  // pops settle with a bounce
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2); // matches EASING
const ATTRS = ["cx", "cy", "r", "x1", "y1", "x2", "y2", "points",
  "stroke-dasharray", "stroke-dashoffset"];
const NUMBER = /-?\d*\.?\d+/g;

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const running = new WeakMap(); // container -> rAF id

const numbers = (text) => (text ?? "").match(NUMBER)?.map(Number) ?? [];

// Interpolate every number in `to` from the matching number in `from`.
// `places` null keeps each target number's own decimal places (for text).
function lerpNumbers(from, to, t, places = 2) {
  if (t >= 1) return to;
  const a = numbers(from);
  const b = numbers(to);
  if (!b.length || a.length !== b.length) return to;
  let i = 0;
  return to.replace(NUMBER, (token) => {
    const value = a[i] + (b[i] - a[i]) * t;
    i++;
    const decimals = places ?? (token.split(".")[1]?.length ?? 0);
    return String(Number(value.toFixed(decimals)));
  });
}

function snapshot(root) {
  const marks = new Map();
  for (const el of root.querySelectorAll("[data-motion-key]")) {
    const attrs = {};
    for (const name of ATTRS) {
      if (el.hasAttribute(name)) attrs[name] = el.getAttribute(name);
    }
    marks.set(el.dataset.motionKey, {
      attrs,
      pct: el.style.getPropertyValue("--pct"),
      text: el.textContent,
      look: `${el.getAttribute("class")}|${el.style.background}|${el.getAttribute("fill")}|${el.getAttribute("stroke")}`,
    });
  }
  return marks;
}

function pop(el, delay = 0) {
  if (el instanceof SVGElement) {
    el.style.transformBox = "fill-box";
    el.style.transformOrigin = "center";
  } else if (getComputedStyle(el).display === "inline") {
    el.style.display = "inline-block";
  }
  el.animate(
    [{ transform: "scale(0.2)", opacity: 0 }, { transform: "scale(1)", opacity: 1 }],
    { duration: 700, delay, easing: OVERSHOOT, fill: "backwards" },
  );
}

// A changing number swells while it counts, so the eye catches it.
function swell(el) {
  if (getComputedStyle(el).display === "inline") el.style.display = "inline-block";
  el.animate(
    [{ transform: "scale(1)" }, { transform: "scale(1.3)", offset: 0.35 }, { transform: "scale(1)" }],
    { duration: DURATION, easing: "ease-in-out" },
  );
}

// Starting value for a keyed mark that didn't exist before.
function enterFrom(name, value) {
  if (name === "r") return "0";
  if (name === "stroke-dasharray") {
    const [, total] = numbers(value);
    return `0 ${total ?? 100}`;
  }
  return null; // positions don't tween in from nowhere
}

// Entrance for Observable Plot output, whose marks carry no keys.
function animatePlot(root) {
  let found = false;
  root.querySelectorAll('[aria-label="line"] path').forEach((path) => {
    const length = path.getTotalLength?.();
    if (!length) return;
    found = true;
    path.animate(
      [{ strokeDasharray: `${length}`, strokeDashoffset: `${length}` },
        { strokeDasharray: `${length}`, strokeDashoffset: "0" }],
      { duration: DURATION + 400, easing: EASING },
    );
  });
  root.querySelectorAll('[aria-label="dot"] circle').forEach((dot, i) => {
    found = true;
    pop(dot, 250 + Math.min(i * 50, 600));
  });
  root.querySelectorAll('[aria-label="area"] path').forEach((area) => {
    found = true;
    area.animate([{ opacity: 0 }, { opacity: 1 }], { duration: DURATION, delay: 400, easing: "ease-out", fill: "backwards" });
  });
  root.querySelectorAll('[aria-label="bar"] rect').forEach((bar, i) => {
    found = true;
    bar.style.transformBox = "fill-box";
    bar.style.transformOrigin = "left center";
    bar.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }],
      { duration: DURATION, delay: i * 150, easing: EASING, fill: "backwards" });
  });
  return found;
}

export function transitionChart(container, next) {
  const previous = container.firstElementChild;
  cancelAnimationFrame(running.get(container));

  if (!previous || reduceMotion.matches) {
    container.replaceChildren(next);
    return;
  }

  const before = snapshot(previous);
  container.replaceChildren(next);

  const tweens = []; // (t) => void, run every frame
  let flips = 0;
  const keyed = next.querySelectorAll("[data-motion-key]");

  for (const el of keyed) {
    const old = before.get(el.dataset.motionKey);

    // SVG geometry
    for (const name of ATTRS) {
      if (!el.hasAttribute(name)) continue;
      const to = el.getAttribute(name);
      const from = old ? old.attrs[name] : enterFrom(name, to);
      if (from == null || from === to) continue;
      el.setAttribute(name, from);
      tweens.push((t) => el.setAttribute(name, lerpNumbers(from, to, t)));
    }

    // Conic ring fill
    const pct = el.style.getPropertyValue("--pct");
    if (pct) {
      const from = old?.pct || "0%";
      if (from !== pct) {
        el.style.setProperty("--pct", from);
        tweens.push((t) => el.style.setProperty("--pct", lerpNumbers(from, pct, t)));
      }
    }

    // Counting numbers, or a flip for changed words/glyphs
    if ("motionText" in el.dataset) {
      const to = el.textContent;
      const from = old ? old.text : to.replace(NUMBER, "0");
      if (from !== to) {
        if (numbers(from).length && numbers(from).length === numbers(to).length) {
          el.textContent = from;
          swell(el);
          tweens.push((t) => { el.textContent = lerpNumbers(from, to, t, null); });
        } else {
          pop(el);
        }
      }
      continue;
    }

    // Colour or class change on a mark with nothing to tween (waffle cells, faces)
    const look = `${el.getAttribute("class")}|${el.style.background}|${el.getAttribute("fill")}|${el.getAttribute("stroke")}`;
    const moved = ATTRS.some((name) => el.hasAttribute(name)) || pct;
    if (!moved && (!old || old.look !== look)) {
      pop(el, Math.min(flips++ * 6, 500));
    }
  }

  const plotted = animatePlot(next);

  if (!keyed.length && !plotted) {
    next.animate(
      [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "none" }],
      { duration: DURATION, easing: EASING },
    );
  }

  if (!tweens.length) return;
  const start = performance.now();
  const frame = (now) => {
    // rAF timestamps can predate `start` slightly; clamp so tweens never undershoot.
    const t = Math.min(1, Math.max(0, (now - start) / DURATION));
    const eased = ease(t);
    for (const tween of tweens) tween(eased);
    if (t < 1) running.set(container, requestAnimationFrame(frame));
  };
  running.set(container, requestAnimationFrame(frame));
}
