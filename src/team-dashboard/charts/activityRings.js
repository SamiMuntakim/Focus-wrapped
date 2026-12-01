import { shareColor } from "./palette.js";

// Ring colour follows the focus legend: blue = better for focus, coral = worse.
const metrics = {
  focus: {
    label: "Focus rating",
    value: (row) => row.focus === null ? null : row.focus / 5,
    format: (value) => `${(value * 5).toFixed(1)}/5`,
    // value is focus / 5, so map 0.2–1 back onto the 1–5 focus scale.
    color: (value) => shareColor((value * 5 - 1) / 4),
  },
  completion: {
    label: "Task completion",
    value: (row) => row.completion === null ? null : Number(
      ["Mostly completed", "Completed as planned"].includes(row.completion),
    ),
    format: (value) => `${Math.round(value * 100)}%`,
    color: (value) => shareColor(value),
  },
  difficulty: {
    label: "Felt harder than expected",
    value: (row) => row.difficulty === null ? null : Number(
      ["Slightly harder than expected", "Much harder than expected"].includes(row.difficulty),
    ),
    format: (value) => `${Math.round(value * 100)}%`,
    color: (value) => shareColor(value, { invert: true }),
  },
};

let metricKey = "focus";

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, selected, action) {
  const node = element("button", text, "chart-button");
  node.type = "button";
  node.setAttribute("aria-pressed", String(selected));
  node.addEventListener("click", action);
  return node;
}

export function activityRings(rows, state, toggle) {
  const panel = element("div");
  const label = element("label", "Measure ");
  const select = element("select");
  const grid = element("div");
  grid.style.cssText = `
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 145px), 1fr));
    gap: 10px;
    margin-top: 12px;
  `;

  for (const [key, metric] of Object.entries(metrics)) {
    select.add(new Option(metric.label, key));
  }
  select.value = metricKey;
  label.append(select);
  panel.append(label, grid);

  const activities = [...new Set(rows.map((row) => row.activity))].sort();

  function draw() {
    grid.replaceChildren();
    const metric = metrics[metricKey];

    if (!activities.length) {
      grid.append(element("p", "No sessions for these filters.", "empty"));
      return;
    }

    for (const activity of activities) {
      const card = element("div", undefined, "panel");
      const heading = button(
        activity,
        state.activity === activity,
        () => toggle({ activity }),
      );
      const rings = element("div");
      rings.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-top:8px;";

      // Lyrics are told apart by label; colour is reserved for the focus legend.
      for (const [lyrics, name] of [
        ["Yes", "With lyrics"],
        ["No", "No lyrics"],
      ]) {
        const values = rows
          .filter((row) => row.activity === activity && row.lyrics === lyrics)
          .map(metric.value)
          .filter(Number.isFinite);

        const mean = values.length
          ? values.reduce((sum, value) => sum + value, 0) / values.length
          : null;
        const formatted = mean === null ? "—" : metric.format(mean);
        const color = mean === null ? "var(--line)" : metric.color(mean);
        const selected = state.activity === activity && state.lyrics === lyrics;
        const tile = button(undefined, selected, () => toggle({ activity, lyrics }));
        tile.disabled = mean === null && !selected;
        tile.title = `${activity} · ${name} · ${metric.label}: ${formatted} · n = ${values.length}`;
        tile.setAttribute("aria-label", tile.title);
        tile.style.cssText = "display:grid;justify-items:center;gap:4px;min-width:0;padding:5px 2px;";

        const ring = element("span");
        ring.style.cssText = `
          display:grid;
          place-items:center;
          width:46px;
          height:46px;
          border-radius:50%;
          --pct:${(mean ?? 0) * 100}%;
          background:conic-gradient(${color} var(--pct), var(--line) 0);
        `;
        ring.dataset.motionKey = `${activity}:${lyrics}:ring`;
        const centre = element("strong", formatted);
        centre.dataset.motionKey = `${activity}:${lyrics}:value`;
        centre.dataset.motionText = "";
        centre.style.cssText = `
          display:grid;place-items:center;width:36px;height:36px;
          border-radius:50%;background:var(--panel);font-size:.72rem;
        `;
        ring.append(centre);
        const countText = element("small", `n = ${values.length}`);
        countText.dataset.motionKey = `${activity}:${lyrics}:n`;
        countText.dataset.motionText = "";
        tile.append(ring, element("small", name), countText);
        rings.append(tile);
      }

      card.append(heading, rings);
      grid.append(card);
    }
  }

  select.addEventListener("change", () => {
    metricKey = select.value;
    draw();
  });

  draw();
  return panel;
}