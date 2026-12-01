import { focusColor } from "./palette.js";

const levels = [1, 2, 3, 4, 5];
const gaps = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
const NS = "http://www.w3.org/2000/svg";
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function svg(parent, tag, attributes = {}, text) {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  if (parent) parent.append(node);
  return node;
}

function plot(viewBox, label) {
  const node = svg(null, "svg", { viewBox, "aria-label": label });
  node.classList.add("plot");
  return node;
}

function clickable(node, label, active, select) {
  node.setAttribute("role", "button");
  node.setAttribute("tabindex", "0");
  node.setAttribute("aria-label", label);
  node.setAttribute("aria-pressed", String(active));
  node.classList.add("mark");
  node.classList.toggle("active", active);
  svg(node, "title", {}, label);
  node.addEventListener("click", select);
  node.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      select();
    }
  });
}

function button(label, active, select) {
  const node = element("button", "chart-button");
  node.type = "button";
  node.title = label;
  node.setAttribute("aria-label", label);
  node.setAttribute("aria-pressed", String(active));
  node.addEventListener("click", select);
  return node;
}

export function contour(rows, genres, state, toggle) {
  const root = plot("-290 -212 580 424", "Mean focus rating by genre");
  const radius = (score) => 38 + (score - 1) * 25;
  const point = (angle, r) => [Math.sin(angle) * r, -Math.cos(angle) * r];

  for (const score of levels) {
    svg(root, "circle", { r: radius(score), class: "grid-line" });
    svg(root, "text", { x: 6, y: -radius(score) + 13, class: "axis" }, score);
  }

  const groups = genres.map((genre, i) => {
    const scores = rows.filter((d) => d.genre === genre && d.focus !== null).map((d) => d.focus);
    const angle = i * 2 * Math.PI / genres.length;
    return { genre, scores, angle, position: scores.length ? point(angle, radius(mean(scores))) : null };
  });

  if (groups.length >= 3 && groups.every((group) => group.position)) {
    for (const scale of [0.45, 0.63, 0.81, 1]) {
      svg(root, "polygon", {
        points: groups.map(({ position: [x, y] }) => `${x * scale},${y * scale}`).join(" "),
        class: scale === 1 ? "contour-edge" : "contour-ring",
        "data-motion-key": `ring-${scale}`,
      });
    }
  } else if (groups.length > 1) {
    groups.forEach((group, i) => {
      const next = groups[(i + 1) % groups.length];
      if (!group.position || !next.position) return;
      const [x1, y1] = group.position;
      const [x2, y2] = next.position;
      svg(root, "line", { x1, y1, x2, y2, class: "contour-ring", "data-motion-key": `edge-${i}` });
    });
  }

  for (const { genre, scores, angle, position } of groups) {
    const [x, y] = point(angle, 156);
    const mark = svg(root, "g");
    const label = genre.length > 23 ? `${genre.slice(0, 22)}…` : genre;
    svg(mark, "text", {
      x, y, dy: "0.35em", class: "genre-label",
      "text-anchor": x > 12 ? "start" : x < -12 ? "end" : "middle",
    }, label);

    if (position) {
        svg(mark, "circle", {
  cx: position[0],
  cy: position[1],
  r: 6,
  class: "genre-dot",
  style: `fill: ${focusColor(mean(scores))}`,
  "data-motion-key": genre,
});
    }

    const details = scores.length
      ? `${genre} · Mean focus ${mean(scores).toFixed(2)}/5 · ${scores.length} songs`
      : `${genre} · No rated songs`;
    clickable(mark, details, state.genre === genre, () => toggle({ genre }));
  }

  if (!groups.some((group) => group.position)) {
    svg(root, "text", { y: 12, "text-anchor": "middle", class: "axis" }, "No rated songs");
  }
  return root;
}

export function mismatch(rows, state, toggle) {
  const wrapper = element("div");
  const root = plot("0 0 480 210", "Mean focus by played energy minus wanted energy");
  const x = (gap) => 45 + (gap + 4) * 48;
  const y = (score) => 158 - (score - 1) * 33;

  for (const score of levels) {
    svg(root, "line", { x1: 45, x2: 429, y1: y(score), y2: y(score), class: "grid-line" });
    svg(root, "text", { x: 29, y: y(score) + 4, class: "axis" }, score);
  }
  svg(root, "line", { x1: x(0), x2: x(0), y1: 26, y2: 158, class: "zero-line" });
  gaps.forEach((gap) => svg(root, "text", {
    x: x(gap), y: 178, "text-anchor": "middle", class: "axis",
  }, gap > 0 ? `+${gap}` : gap));
  svg(root, "text", { x: 237, y: 201, "text-anchor": "middle", class: "axis" },
    "Calmer than wanted ← Matched → More intense");

  const series = ["Low", "High"].map((demand) => ({
    demand,
    groups: gaps.map((gap) => {
      const scores = rows.filter((d) => d.demand === demand && d.gap === gap && d.focus !== null)
        .map((d) => d.focus);
      return { gap, scores, score: scores.length ? mean(scores) : null };
    }),
  }));

  for (const { demand, groups } of series) {
    const layer = svg(root, "g", { class: demand === "Low" ? "series-low" : "series-high" });
    let previous = null;

    for (const group of groups) {
      if (group.score === null) {
        previous = null;
        continue;
      }

      if (previous) {
        svg(layer, "line", {
          x1: x(previous.gap), y1: y(previous.score),
          x2: x(group.gap), y2: y(group.score), class: "series-line",
        });
      }
      previous = group;
    }

    for (const { gap, score, scores } of groups) {
      if (score === null) continue;
      const mark = svg(layer, "g");
      // Larger invisible click target.
      svg(mark, "circle", { cx: x(gap), cy: y(score), r: 10, fill: "transparent" });
      // Visible dot, coloured by its series and tracked during transitions.
      svg(mark, "circle", { cx: x(gap), cy: y(score), r: 5, class: "series-dot",
    "data-motion-key": `${demand}:${gap}`, });
      const label = `${demand} demand · Gap ${gap} · Mean focus ${score.toFixed(2)}/5 · ${scores.length} songs`;
      clickable(mark, label, state.gap === gap && state.demand === demand,
        () => toggle({ gap, demand }));
    }
  }

  if (!series.some(({ groups }) => groups.some((group) => group.score !== null))) {
    svg(root, "text", { x: 237, y: 93, "text-anchor": "middle", class: "axis" }, "No rated songs");
  }
  const legend = element("p", "legend outcome-legend");
  for (const [text, cls] of [["Low demand (1–2)", "low"], ["High demand (4–5)", "high"]]) {
    const item = element("span", "", text);
    item.prepend(element("i", cls));
    legend.append(item);
  }
  legend.append(element("span", "", "Mean focus /5"));
  wrapper.append(root, legend);
  return wrapper;
}

    const moodEmoji = {
  Neutral: "😐", Tired: "😴", Stressed: "😫", Calm: "🙂",
  Anxious: "😟", Happy: "😄", Motivated: "💪", Sad: "😢",
  "More relaxed": "😌", "More alert": "🧐", "More motivated": "💪",
  "More distracted": "😵", "More fatigued": "🥱",
};

export function moodJourney(rows, state, toggle) {
  const wrapper = element("div", "mood-journey");
  const paired = rows.filter((row) => row.moodBefore && row.moodAfter);

  if (!paired.length) {
    return element("p", "empty", "No sessions with both mood ratings.");
  }

  for (const [key, label] of [
    ["moodBefore", "Most common before"],
    ["moodAfter", "Most common after"],
  ]) {
    if (key === "moodAfter") {
      const arrow = element("span", "mood-arrow", "→");
      arrow.setAttribute("aria-hidden", "true");
      wrapper.append(arrow);
    }

    const counts = new Map();
    for (const row of paired) {
      const mood = row[key];
      counts.set(mood, (counts.get(mood) ?? 0) + 1);
    }

    const ranked = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const [mood, count] = ranked[0];
    const tied = ranked[1]?.[1] === count;
    const share = Math.round(100 * count / paired.length);
    const caption = tied ? `${label} (tie)` : label;
    const tile = button(
      `${caption}: ${mood}, ${count} of ${paired.length} sessions`,
      state[key] === mood,
      () => toggle({ [key]: mood }),
    );
    tile.classList.add("mood-tile");
    const icon = element("span", "mood-emoji", moodEmoji[mood] ?? "🎵");
    icon.setAttribute("aria-hidden", "true");
    icon.dataset.motionKey = `${key}:emoji`;
    icon.dataset.motionText = "";
    const shareText = element("strong", "", `${share}%`);
    shareText.dataset.motionKey = `${key}:share`;
    shareText.dataset.motionText = "";
    const moodText = element("span", "", mood);
    moodText.dataset.motionKey = `${key}:mood`;
    moodText.dataset.motionText = "";
    tile.append(element("small", "", caption), icon, shareText, moodText);
    wrapper.append(tile);
  }

  return wrapper;
}

export function mosaic(rows, state, toggle) {
  const wrapper = element("div");
  const strip = element("div", "mosaic-grid");
  const outcomes = ["Distracted", "No effect", "Helped focus"];
  const classes = ["bad", "neutral", "good"];

  for (const need of levels) {
    const column = element("div", "mosaic-column");
    column.append(element("strong", "", `Focus required ${need}`));

    for (const lyrics of ["Yes", "No"]) {
      const scores = rows.filter((d) => d.need === need && d.lyrics === lyrics && d.focus !== null)
        .map((d) => d.focus);
      const counts = [
        scores.filter((score) => score <= 2).length,
        scores.filter((score) => score === 3).length,
        scores.filter((score) => score >= 4).length,
      ];
      const shares = counts.map((count) => scores.length ? count / scores.length : 0);
      const name = lyrics === "Yes" ? "With lyrics" : "No lyrics";
      const details = scores.length
        ? outcomes.map((outcome, i) => `${outcome}: ${Math.round(shares[i] * 100)}%`).join(" · ")
        : "No rated songs";

      const tile = button(`${name} · Focus required ${need} · ${details} · n = ${scores.length}`,
        state.need === need && state.lyrics === lyrics, () => toggle({ need, lyrics }));
      tile.classList.add("mosaic-tile");
      const countText = element("small", "", `${name} · n = ${scores.length}`);
      countText.dataset.motionKey = `${need}:${lyrics}:n`;
      countText.dataset.motionText = "";
      tile.append(countText);

      if (scores.length) {
        const grid = element("span", "waffle");
        const split1 = Math.round(shares[0] * 100);
        const split2 = Math.round((shares[0] + shares[1]) * 100);
        for (let i = 0; i < 100; i++) {
          const cell = element("i", classes[i < split1 ? 0 : i < split2 ? 1 : 2]);
          cell.dataset.motionKey = `${need}:${lyrics}:${i}`;
          grid.append(cell);
        }
        grid.setAttribute("aria-hidden", "true");
        tile.append(grid);
      } else {
        tile.append(element("span", "empty", "No rated songs"));
      }
      column.append(tile);
    }

    strip.append(column);
  }

  const legend = element("div", "legend outcome-legend");
  outcomes.forEach((outcome, i) => {
    const item = element("span", "", outcome);
    item.prepend(element("i", classes[i]));
    legend.append(item);
  });
  wrapper.append(strip, legend);
  return wrapper;
}