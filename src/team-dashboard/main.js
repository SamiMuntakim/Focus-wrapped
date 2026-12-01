// Ported from the group's Vite dashboard (ishikaghosh04/CPSC-482-Final-Project--Data-Viz).
// The page markup lives in src/dashboard.md; mount(root, rows) wires it up.
import {
  contour,
  moodJourney,
  mosaic,
} from "./charts/dashboardCharts.js";

import { energyMatch } from "../components/energyMatch.js";
import { genreDemand } from "./charts/genreDemand.js";
import { focusDrop } from "./charts/focusDrop.js";
import { activityRings } from "./charts/activityRings.js";
import { focusVinyl } from "./charts/focusVinyl.js";
import { transitionChart } from "./motion.js";

const detailCharts = [
  {
    id: "genre-demand",
    draw: genreDemand,
    skip: ["genre", "demand"],
  },
  {
    id: "focus-drop",
    draw: focusDrop,
    skip: ["energy"],
  },
  {
    id: "activity-rings",
    draw: activityRings,
    skip: ["activity", "lyrics"],
  },
  {
    id: "focus-vinyl",
    draw: focusVinyl,
    skip: ["energy", "familiarityGroup"],
  },
];

export function mount(root, rows) {
const byId = (id) => root.querySelector(`#${id}`);

const unique = (key) =>
  [...new Set(rows.map((row) => row[key]).filter(Boolean))].sort();

const genres = unique("genre");

const controls = {
  person: ["All listeners", unique("person")],
  activity: ["All activities", unique("activity")],
  genre: ["All genres", genres],
  lyrics: ["With or without lyrics", ["Yes", "No"]],
};

const fresh = () => ({
  person: null,
  activity: null,
  genre: null,
  lyrics: null,
  gap: null,
  demand: null,
  need: null,
  moodBefore: null,
  moodAfter: null,
  energy: null,
  familiarityGroup: null,
});

let state = fresh();
// Local presentation state; never included in dashboard filters.
const mosaicView = { highlight: null };

function filtered(skip = []) {
  const filters = Object.entries(state).filter(
    ([key, value]) => value !== null && !skip.includes(key),
  );

  return rows.filter((row) =>
    filters.every(([key, value]) => row[key] === value),
  );
}

function update(patch) {
  state = { ...state, ...patch };
  render();
}

function toggle(patch) {
  const selected = Object.entries(patch).every(
    ([key, value]) => state[key] === value,
  );

  update(
    selected
      ? Object.fromEntries(Object.keys(patch).map((key) => [key, null]))
      : patch,
  );
}

const keyLabel = {
  person: (value) => value,
  activity: (value) => value,
  genre: (value) => value,
  lyrics: (value) => (value === "Yes" ? "With lyrics" : "No lyrics"),
  gap: (value) => `Gap ${value > 0 ? "+" : ""}${value}`,
  demand: (value) => `${value} demand`,
  need: (value) => `Focus required ${value}`,
  moodBefore: (value) => `Before: ${value}`,
  moodAfter: (value) => `After: ${value}`,
  energy: (value) => `Energy ${value}`,
  familiarityGroup: (value) => value,
};

for (const [key, [placeholder, values]] of Object.entries(controls)) {
  const select = byId(key);
  select.add(new Option(placeholder, ""));

  for (const value of values) {
    select.add(new Option(keyLabel[key](value), value));
  }

  select.addEventListener("change", () => {
    update({ [key]: select.value || null });
  });
}

byId("reset").addEventListener("click", () => {
  state = fresh();
  mosaicView.highlight = null;
  render();
});

function replaceChart(id, next) {
  transitionChart(byId(id), next);
}

function render() {
  document.documentElement.dataset.listener =
    state.person?.trim().toLowerCase() ?? "all";

  for (const key of Object.keys(controls)) {
    byId(key).value = state[key] ?? "";
  }

const count = filtered().length;
const countText =
  `${count.toLocaleString()} matching ${count === 1 ? "session" : "sessions"}`;

byId("session-count").textContent = countText;
byId("detail-count").textContent = countText;
byId("detail-listener").textContent = state.person ?? "All listeners";

const chips = byId("chips");
const detailChips = byId("detail-chips");
chips.replaceChildren();
detailChips.replaceChildren();

for (const [key, value] of Object.entries(state)) {
  if (value === null) continue;

  const label = keyLabel[key](value);
  const targets = key === "person" ? [chips] : [chips, detailChips];

  for (const target of targets) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.textContent = `${label} ×`;
    chip.setAttribute("aria-label", `Clear ${label}`);
    chip.addEventListener("click", () => update({ [key]: null }));
    target.append(chip);
  }
}

  replaceChart(
    "contour",
    contour(filtered(["genre"]), genres, state, toggle),
  );

  replaceChart(
    "mismatch",
    energyMatch(filtered(), { width: byId("mismatch").clientWidth || 480 }),
  );

  replaceChart(
    "faces",
    moodJourney(filtered(["moodBefore", "moodAfter"]), state, toggle),
  );

  replaceChart(
    "mosaic",
    mosaic(filtered(["need", "lyrics"]), state, toggle, mosaicView),
  );

  for (const { id, draw, skip } of detailCharts) {
    if (typeof draw === "function") {
      replaceChart(id, draw(filtered(skip), state, toggle));
    } else {
      const placeholder = document.createElement("p");
      placeholder.className = "empty";
      placeholder.textContent = "Chart coming soon";
      byId(id).replaceChildren(placeholder);
    }
  }
}

render();
}
