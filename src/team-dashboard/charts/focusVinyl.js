const SVG_NS = "http://www.w3.org/2000/svg";
const levels = [1, 2, 3, 4, 5];
const familiarityGroups = ["Familiar favourites", "Less familiar songs"];
const thresholdColor = "#ffd278";
const minSessions = 3;
const grooveRadius = (energy) => 23 + (energy - 1) * 14;

const outcomes = [
  { label: "Distracted", color: "var(--bad)", includes: (score) => score <= 2 },
  { label: "No effect", color: "var(--neutral)", includes: (score) => score === 3 },
  { label: "Helped focus", color: "var(--good)", includes: (score) => score >= 4 },
];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function svg(tag, attributes = {}) {
  const node = document.createElementNS(SVG_NS, tag);

  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, value);
  }

  return node;
}

// Chart-local calculation. Compare the counts within each energy level;
// the distracted and helped shares have the same denominator.
function observedThreshold(byEnergy) {
  let comparable = false;
  for (let i = 1; i < levels.length; i++) {
    const previous = byEnergy[i - 1];
    const current = byEnergy[i];
    if (previous.length < minSessions || current.length < minSessions) continue;
    comparable = true;
    const balance = (group) => group.filter((d) => d.focus <= 2).length -
      group.filter((d) => d.focus >= 4).length;
    if (balance(previous) <= 0 && balance(current) > 0) {
      return { energy: levels[i], comparable };
    }
  }
  return { energy: null, comparable };
}

function drawGroove(record, sessions, energy, familiarityGroup, state, toggle, threshold) {
  const radius = grooveRadius(energy);
  const count = sessions.length;
  const selected =
    state.energy === energy &&
    (state.familiarityGroup === null || state.familiarityGroup === familiarityGroup);

  const shares = outcomes.map(({ includes }) =>
    count ? sessions.filter(({ focus }) => includes(focus)).length / count : 0,
  );

  const summary = count
    ? outcomes.map(({ label }, index) => `${label} ${Math.round(shares[index] * 100)}%`).join(" · ")
    : "No rated sessions";

  const label = `${familiarityGroup} · Energy ${energy} · ${summary} · n = ${count}`;
  const groove = svg("g", { class: "mark", "data-vinyl-energy": energy });
  const title = svg("title");
  title.textContent = label;
  groove.append(title);

  groove.append(svg("circle", {
    r: radius,
    fill: "none",
    stroke: "var(--line)",
    "stroke-width": 8,
    ...(count ? {} : { "stroke-dasharray": "2 4" }),
  }));

  let offset = 0;
  for (const [index, share] of shares.entries()) {
    // Zero-length segments are kept (they draw nothing) so they can sweep
    // to and from zero when filters change.
    const length = share * 100;

    groove.append(svg("circle", {
      r: radius,
      pathLength: 100,
      fill: "none",
      stroke: outcomes[index].color,
      "stroke-width": 8,
      "stroke-dasharray": `${length} ${100 - length}`,
      "stroke-dashoffset": -offset,
      transform: "rotate(-90)",
      "data-motion-key": `${familiarityGroup}:${energy}:${index}`,
    }));

    offset += length;
  }

  if (threshold === energy) {
    // A thin gold inner/outer outline leaves the original outcome arcs visible.
    for (const r of [radius - 5, radius + 5]) {
      groove.append(svg("circle", {
        r, fill: "none", stroke: thresholdColor, "stroke-width": 1.2,
        "pointer-events": "none", "data-vinyl-threshold": "",
      }));
    }
  }

  if (selected) {
    groove.append(svg("circle", {
      r: radius + 6.8,
      fill: "none",
      stroke: "var(--accent)",
      "stroke-width": 1.4,
      "pointer-events": "none",
    }));
  }

  if (count || selected) {
    const select = () => toggle({ energy, familiarityGroup });
    groove.setAttribute("role", "button");
    groove.setAttribute("tabindex", "0");
    groove.setAttribute("aria-label", label);
    groove.setAttribute("aria-pressed", String(selected));

    groove.append(svg("circle", {
      r: radius,
      fill: "none",
      stroke: "transparent",
      "stroke-width": 13,
      "pointer-events": "stroke",
    }));

    groove.addEventListener("click", select);
    groove.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select();
      }
    });
  }

  record.append(groove);
}

// A fixed pivot and fixed-length tonearm. The stylus is placed on the
// intersection of its reach circle and the threshold groove. Existing
// transitionChart interpolates the keyed line/circle coordinates on redraw.
function drawTonearm(record, familiarityGroup, threshold) {
  const px = 104, py = -86, length = 144;
  let x = px, y = py + length;
  if (threshold !== null) {
    const r = grooveRadius(threshold);
    const d = Math.hypot(px, py);
    const a = (r * r + d * d - length * length) / (2 * d);
    const h = Math.sqrt(Math.max(0, r * r - a * a));
    x = (a * px - h * py) / d;
    y = (a * py + h * px) / d;
  }
  const arm = svg("g", { "pointer-events": "none", "aria-hidden": "true" });
  arm.append(svg("circle", { cx: px, cy: py, r: 11, fill: "#303030", stroke: "#737373", "stroke-width": 1 }));
  for (const [key, color, width] of [["shadow", "#090909", 6.5], ["arm", "#bdbdbd", 3]]) {
    arm.append(svg("line", {
      x1: px, y1: py, x2: x, y2: y, stroke: color, "stroke-width": width,
      "stroke-linecap": "round", "data-motion-key": `${familiarityGroup}:needle:${key}`,
    }));
  }
  arm.append(svg("circle", { cx: px, cy: py, r: 5, fill: "#aaa", stroke: "#525252" }));
  arm.append(svg("circle", {
    cx: x, cy: y, r: 3.8, fill: threshold === null ? "#888" : thresholdColor,
    stroke: "#121212", "stroke-width": 1.2,
    "data-motion-key": `${familiarityGroup}:needle:tip`, "data-vinyl-needle": "",
  }));
  record.append(arm);
}

function thresholdLabel(result, byEnergy, total) {
  const label = element("div", undefined, "vinyl-threshold-label");
  // Reserve equal space for all result states, so filter changes cannot
  // resize this card just because the threshold appears or disappears.
  label.style.cssText = `
    box-sizing: border-box; min-width: 0; height: 3.45rem;
    display: flex; flex-direction: column; justify-content: center;
    gap: 2px; padding: 4px 5px; text-align: center;
    border: 1px solid var(--line); border-radius: 7px;
    background: var(--surface); line-height: 1.2;
  `;
  const energy = result.energy;
  const headline = element("strong", energy !== null ? `Observed threshold: E${energy}` :
    !total ? "No rated sessions" : result.comparable ? "No observed threshold" : "Insufficient data");
  headline.style.cssText = `font-size: 0.78rem; color: ${energy !== null ? thresholdColor : "var(--muted)"};`;
  const detail = element("small", energy !== null
    ? `E${energy - 1}: n=${byEnergy[energy - 2].length} · E${energy}: n=${byEnergy[energy - 1].length}`
    : !total ? "Try broader filters" : result.comparable ? "No qualifying change" : `Need ${minSessions}+ at adjacent levels`);
  detail.style.cssText = "font-size: 0.69rem; color: var(--muted);";
  label.append(headline, detail);
  label.dataset.threshold = energy === null ? "" : String(energy);
  if (energy !== null) {
    const describe = (group) => {
      const share = (predicate) => (100 * group.filter(predicate).length / group.length).toFixed(1) + "%";
      return `${share((d) => d.focus <= 2)} distracted, ${share((d) => d.focus >= 4)} helped (n=${group.length})`;
    };
    label.title = `E${energy - 1}: ${describe(byEnergy[energy - 2])}; E${energy}: ${describe(byEnergy[energy - 1])}. First qualifying transition, not a fixed personal limit.`;
  } else {
    label.title = "No qualifying transition was established by these records. This does not mean the listener cannot be overstimulated.";
  }
  return label;
}

export function focusVinyl(rows, state, toggle) {
  const panel = element("div");
  const legend = element("div", undefined, "legend outcome-legend");
  for (const { label, color } of outcomes) {
    const item = element("span", label);
    const swatch = element("i");
    swatch.style.background = color;
    swatch.setAttribute("aria-hidden", "true");
    item.prepend(swatch);
    legend.append(item);
  }
  const thresholdKey = element("span", "Observed threshold");
  const goldSwatch = element("i");
  goldSwatch.style.cssText = `box-sizing: border-box; border: 1.5px solid ${thresholdColor}; background: transparent;`;
  goldSwatch.setAttribute("aria-hidden", "true");
  thresholdKey.prepend(goldSwatch);
  legend.append(thresholdKey);
  panel.append(element("p", "Energy 1 (calm) is at the centre; energy 5 (intense) is at the edge. Colours show the share of sessions.", "legend"), legend);

  const records = element("div");
  records.style.cssText = `
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
    gap: 12px;
    margin-top: 12px;
  `;

  for (const familiarityGroup of familiarityGroups) {
    const sessions = rows.filter((row) => row.familiarityGroup === familiarityGroup &&
      levels.includes(row.energy) && levels.includes(row.focus));
    const byEnergy = levels.map((energy) => sessions.filter((row) => row.energy === energy));
    const result = observedThreshold(byEnergy);

    const card = element("div", undefined, "panel");
    card.append(element("h4", familiarityGroup), element("p", `${sessions.length} rated sessions`, "legend"));
    card.firstElementChild.style.margin = "0";
    const record = svg("svg", {
      viewBox: "-100 -112 224 224", class: "plot",
      "aria-label": `${familiarityGroup} focus outcomes by energy`,
    });
    // Same square aspect ratio, max width and margin as the existing chart.
    // The extra viewBox room makes space for the tonearm without growing it.
    record.style.cssText = "max-width: 230px; margin: 8px auto 0;";
    record.append(svg("rect", { x: -98, y: -108, width: 220, height: 216, rx: 12, fill: "var(--surface)", stroke: "var(--line)", "pointer-events": "none" }));
    record.append(svg("circle", { r: 89, fill: "#0d0d0d", stroke: "#444", "pointer-events": "none" }));
    record.append(svg("circle", { r: 86, fill: "none", stroke: "#242424", "pointer-events": "none" }));
    for (let i = 0; i < levels.length; i++) {
      drawGroove(record, byEnergy[i], levels[i], familiarityGroup, state, toggle, result.energy);
    }

  const centre = svg("g", { "pointer-events": "none", "aria-hidden": "true" });
  centre.append(svg("circle", { r: 10, fill: "#b3b3b3" }));
  centre.append(svg("circle", { r: 2.5, fill: "#121212" }));
  record.append(centre);
    
    drawTonearm(record, familiarityGroup, result.energy);
    card.append(record, thresholdLabel(result, byEnergy, sessions.length));
    records.append(card);
  }

  const hint = element("div", undefined, "vinyl-interaction-hint");
  hint.style.cssText = "font-size: 0.72rem; color: var(--muted); text-align: right; line-height: 1.4; margin-top: 7px;";
  const note = element("p", `Gold marks where distraction first overtakes improved focus, with at least ${minSessions} listening records at both adjacent energy levels. All listeners combines everyone’s sessions, not personal limits.`);
  const interaction = element("p", "Hover over a groove for details · Click a groove to filter the dashboard · Click again to clear");
  interaction.style.marginTop = "3px";
  hint.append(note, interaction);
  panel.append(records, hint);
  return panel;
}
