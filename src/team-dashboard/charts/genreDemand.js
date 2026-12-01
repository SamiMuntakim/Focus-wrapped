const SVG_NS = "http://www.w3.org/2000/svg";
const demands = [
  { key: "Low", color: "var(--low)" },
  { key: "High", color: "var(--high)" },
];

function svg(parent, tag, attributes = {}, text) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attributes)) {
    node.setAttribute(key, value);
  }
  if (text !== undefined) node.textContent = text;
  if (parent) parent.append(node);
  return node;
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function summarize(sessions) {
  const listeners = new Map();

  for (const { person, focus } of sessions) {
    if (!listeners.has(person)) listeners.set(person, []);
    listeners.get(person).push(focus);
  }

  const listenerMeans = [...listeners.values()].map(mean);
  return {
    sessions,
    listeners: listeners.size,
    score: listenerMeans.length ? mean(listenerMeans) : null,
  };
}

function interactive(mark, label, selected, action) {
  mark.setAttribute("class", "mark");
  mark.setAttribute("role", "button");
  mark.setAttribute("tabindex", "0");
  mark.setAttribute("aria-label", label);
  mark.setAttribute("aria-pressed", String(selected));
  svg(mark, "title", {}, label);

  mark.addEventListener("click", action);
  mark.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      action();
    }
  });
}

export function genreDemand(rows, state, toggle) {
  const panel = element("div");
  const rated = rows.filter((row) => row.genre && Number.isFinite(row.focus));
  const genres = [...new Set(rated.map((row) => row.genre))].sort();

  if (state.genre && !genres.includes(state.genre)) {
    genres.push(state.genre);
    genres.sort();
  }

  const entries = genres.map((genre) => ({
    genre,
    groups: demands.map(({ key, color }) => ({
      key,
      color,
      ...summarize(rated.filter((row) => row.genre === genre && row.demand === key)),
    })),
  }));

  if (!entries.some(({ groups }) => groups.some(({ sessions }) => sessions.length))) {
    panel.append(element("p", "No rated low- or high-demand sessions for these filters.", "empty"));
    return panel;
  }

  const legend = element("div", undefined, "legend outcome-legend");
  for (const [text, color] of [
    ["Low demand (1–2)", "var(--low)"],
    ["High demand (4–5)", "var(--high)"],
  ]) {
    const item = element("span", text);
    const swatch = element("i");
    swatch.style.background = color;
    swatch.setAttribute("aria-hidden", "true");
    item.prepend(swatch);
    legend.append(item);
  }
  panel.append(legend);

  const bottom = entries.length * 27 + 22;
  const plot = svg(null, "svg", {
    viewBox: `0 0 540 ${bottom + 42}`,
    class: "plot",
    "aria-label": "Mean perceived focus by genre and task demand",
  });
  const x = (score) => 150 + (score - 1) * 86;

  entries.forEach(({ genre }, index) => {
    if (state.genre !== genre) return;
    svg(plot, "rect", {
      x: 2, y: 10 + index * 27, width: 536, height: 26,
      rx: 5, fill: "var(--accent)", opacity: 0.14,
    });
  });

  for (let score = 1; score <= 5; score++) {
    svg(plot, "line", {
      x1: x(score), x2: x(score), y1: 10, y2: bottom,
      class: "grid-line",
    });
    svg(plot, "text", {
      x: x(score), y: bottom + 17, "text-anchor": "middle", class: "axis",
    }, score);
  }

  entries.forEach(({ genre, groups }, index) => {
    const y = 23 + index * 27;
    const [low, high] = groups;
    const genreMark = svg(plot, "g");

    svg(genreMark, "text", {
      x: 134, y, dy: "0.35em", "text-anchor": "end",
      fill: state.genre === genre ? "var(--accent)" : "currentColor",
      "font-size": 12,
    }, genre.length > 21 ? `${genre.slice(0, 20)}…` : genre);

    interactive(genreMark, `Filter by ${genre}`, state.genre === genre,
      () => toggle({ genre }));

    if (low.score !== null && high.score !== null) {
      svg(plot, "line", {
        x1: x(low.score), y1: y - 4,
        x2: x(high.score), y2: y + 4,
        stroke: "var(--muted)", opacity: 0.65,
        "data-motion-key": `${genre}:link`,
      });
    }

    for (const group of groups) {
      const { score, key, color, sessions, listeners } = group;
      if (score === null) continue;

      const cy = y + (key === "Low" ? -4 : 4);
      const sparse = sessions.length < 5 || listeners < 2;
      const selected = state.genre === genre && state.demand === key;
      const mark = svg(plot, "g");

      svg(mark, "circle", {
        cx: x(score), cy, r: 9, fill: "transparent",
      });
      svg(mark, "circle", {
        cx: x(score), cy, r: 5,
        fill: sparse ? "var(--panel)" : color,
        stroke: selected ? "var(--accent)" : color,
        "stroke-width": selected ? 3 : 1.5,
        "data-motion-key": `${genre}:${key}`,
      });

      const label = `${genre} · ${key} demand · Mean focus ${score.toFixed(2)}/5 · ${sessions.length} sessions · ${listeners} listeners${sparse ? " · Sparse group" : ""}`;
      interactive(mark, label, selected, () => toggle({ genre, demand: key }));
    }
  });

  svg(plot, "text", {
    x: 322, y: bottom + 35, "text-anchor": "middle", class: "axis",
  }, "Mean perceived effect on focus");

  panel.append(
    plot,
    element("p", "Equal listener weight · Hollow dots indicate sparse groups.", "legend"),
  );

  const selected = entries.find(({ genre }) => genre === state.genre);
  if (selected) {
    const details = element("details");
    details.append(element("summary", `${selected.genre} · Raw rating counts`));

    for (const { key, sessions } of selected.groups) {
      const counts = [1, 2, 3, 4, 5].map((rating) =>
        `${rating}/5: ${sessions.filter((row) => row.focus === rating).length}`,
      );
      details.append(element("p", `${key} demand · ${counts.join(" · ")}`, "legend"));
    }

    panel.append(details);
  }

  return panel;
}