const SVG_NS = "http://www.w3.org/2000/svg";
const levels = [1, 2, 3, 4, 5];
const familiarityGroups = ["Familiar favourites", "Less familiar songs"];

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

function drawGroove(record, sessions, energy, familiarityGroup, state, toggle) {
  const radius = 23 + (energy - 1) * 14;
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
  const groove = svg("g", { class: "mark" });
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

  if (selected) {
    groove.append(svg("circle", {
      r: radius + 5.5,
      fill: "none",
      stroke: "var(--accent)",
      "stroke-width": 2,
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

  panel.append(
    element("p", "Song energy runs from 1 at the centre to 5 at the edge.", "legend"),
    legend,
  );

  const records = element("div");
  records.style.cssText = `
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 190px), 1fr));
    gap: 12px;
    margin-top: 12px;
  `;

  for (const familiarityGroup of familiarityGroups) {
    const sessions = rows.filter(
      (row) =>
        row.familiarityGroup === familiarityGroup &&
        levels.includes(row.energy) &&
        levels.includes(row.focus),
    );

    const card = element("div", undefined, "panel");
    card.append(
      element("h4", familiarityGroup),
      element("p", `${sessions.length} rated sessions`, "legend"),
    );
    card.firstElementChild.style.margin = "0";

    const record = svg("svg", {
      viewBox: "-92 -92 184 184",
      class: "plot",
      "aria-label": `${familiarityGroup} focus outcomes by energy`,
    });
    record.style.cssText = "max-width: 230px; margin: 8px auto 0;";

    record.append(svg("circle", {
      r: 89,
      fill: "var(--surface)",
      stroke: "var(--line)",
    }));

    for (const energy of levels) {
      drawGroove(
        record,
        sessions.filter((row) => row.energy === energy),
        energy,
        familiarityGroup,
        state,
        toggle,
      );
    }

    record.append(svg("circle", {
      r: 9,
      fill: "var(--muted)",
      "pointer-events": "none",
    }));

    card.append(record);

    if (!sessions.length) {
      card.append(element("p", "No rated sessions for these filters.", "empty"));
    }

    records.append(card);
  }

  panel.append(records);
  return panel;
}