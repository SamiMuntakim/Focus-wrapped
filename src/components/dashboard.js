// Four coordinated charts, driven by one shared filter bar.
import {PEOPLE, PERSON_COLOR, CREDITS, linkKey} from "./theme.js";
import {lyricsMosaic} from "./lyricsMosaic.js";
import {focusChart} from "./energyMismatch.js";
import {genreDemand} from "./genreDemand.js";
import {focusFaces} from "./focusFaces.js";

const TASKS = ["Easy", "Medium", "Hard"];
const ACTS = ["Studying", "Chores", "Commuting", "Relaxing", "Socializing", "Exercising", "Other"];
const actOf = (d) => ({"Relaxing or hobbies": "Relaxing", "Sleeping": "Other", "Listening to music": "Other"})[d.activity] ?? d.activity;

const CHARTS = [
  {slot: "q2a", question: "Do we play the energy we want?", render: focusChart, skip: ["task"]},
  {slot: "q3b", question: "Which genres help focus?", render: genreDemand, skip: ["task", "genre"]},
  {slot: "q1b", question: "Do lyrics affect focus?", render: lyricsMosaic, skip: ["lyrics"]},
  {slot: "q4a", question: "When does song energy affect focus?", render: focusFaces, skip: ["person", "energy"]}
];

const fresh = () => ({person: "Everyone", task: null, lyrics: null, act: null, genre: null, energy: null});

function passes(row, state, skip = []) {
  if (!skip.includes("person") && state.person !== "Everyone" && row.name !== state.person) return false;
  if (!skip.includes("task") && state.task && row.task !== state.task) return false;
  if (!skip.includes("lyrics") && state.lyrics && row.lyrics !== state.lyrics) return false;
  if (!skip.includes("act") && state.act && row.act !== state.act) return false;
  if (!skip.includes("genre") && state.genre && row.genre !== state.genre) return false;
  if (!skip.includes("energy") && state.energy != null && row.energy !== state.energy) return false;
  return true;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

export function dashboard(raw) {
  const rows = raw.map((d) => ({...d, act: actOf(d)}));
  let state = fresh();
  let renderId = 0;
  let resizeFrame = 0;

  const root = element("div", "dash");
  const intro = element("header", "dash-intro");
  intro.append(
    element("h1", null, "Explore the data"),
    element("p", null, `Five of us logged ${rows.length.toLocaleString()} listening sessions. Filter the charts, hover to link matching groups, or click a genre, listener, or energy level to explore.`)
  );
  const bar = element("div", "filterbar");
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Dashboard filters");
  const grid = element("div", "chart-grid");
  root.append(intro, bar, grid);

  function set(patch) {
    state = {...state, ...patch};
    render();
  }

  function filterGroup(label, values, current, onPick, {linkDimension = null} = {}) {
    const group = element("div", "filter-group");
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", label);
    group.append(element("span", "filter-label", label));
    const options = element("div", "filter-options");
    for (const {value, text, color} of values) {
      const button = element("button", "filter-button");
      button.type = "button";
      button.textContent = text;
      button.setAttribute("aria-pressed", String(value === current));
      if (color) {
        const dot = element("i", "listener-dot");
        dot.style.backgroundColor = color;
        button.prepend(dot);
      }
      if (linkDimension) button.dataset.link = linkKey({[linkDimension]: value});
      button.addEventListener("click", () => onPick(value));
      options.append(button);
    }
    group.append(options);
    return group;
  }

  function activeFilters() {
    const active = [];
    if (state.person !== "Everyone") active.push(["Listener", state.person, () => set({person: "Everyone"})]);
    if (state.act) active.push(["Activity", state.act, () => set({act: null})]);
    if (state.task) active.push(["Task", state.task, () => set({task: null})]);
    if (state.lyrics) active.push(["Lyrics", state.lyrics === "Yes" ? "With lyrics" : "Without lyrics", () => set({lyrics: null})]);
    if (state.genre) active.push(["Genre", state.genre, () => set({genre: null})]);
    if (state.energy != null) active.push(["Energy", state.energy, () => set({energy: null})]);
    return active;
  }

  function renderFilters() {
    const listener = filterGroup("Listener", [
      {value: "Everyone", text: "Everyone"},
      ...PEOPLE.map((name) => ({value: name, text: name, color: PERSON_COLOR[name]}))
    ], state.person, (person) => set({person}), {linkDimension: "person"});
    const activity = filterGroup("Activity", [
      {value: null, text: "All"},
      ...ACTS.map((act) => ({value: act, text: act}))
    ], state.act, (act) => set({act}));
    const task = filterGroup("Task", [
      {value: null, text: "All"},
      ...TASKS.map((value) => ({value, text: value}))
    ], state.task, (value) => set({task: value}), {linkDimension: "task"});
    const lyrics = filterGroup("Lyrics", [
      {value: null, text: "Any"},
      {value: "Yes", text: "With"},
      {value: "No", text: "Without"}
    ], state.lyrics, (value) => set({lyrics: value}), {linkDimension: "lyrics"});

    const end = element("div", "filter-end");
    const selected = activeFilters();
    for (const [label, value, clear] of selected) {
      const chip = element("button", "active-filter", `${label}: ${value} ×`);
      chip.type = "button";
      chip.setAttribute("aria-label", `Remove ${label.toLowerCase()} filter ${value}`);
      chip.addEventListener("click", clear);
      end.append(chip);
    }
    const count = rows.filter((row) => passes(row, state)).length;
    end.append(element("span", "session-count", `${count.toLocaleString()} matching sessions`));
    const reset = element("button", "reset-button", "Reset");
    reset.type = "button";
    reset.disabled = selected.length === 0;
    reset.addEventListener("click", () => { state = fresh(); render(); });
    end.append(reset);
    bar.replaceChildren(listener, activity, task, lyrics, end);
  }

  function drawChart(panel, chart, id) {
    if (id !== renderId || !panel.isConnected) return;
    const style = getComputedStyle(panel);
    const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
    const borders = parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
    const width = Math.max(240, Math.floor(panel.clientWidth - padding - borders));
    const data = rows.filter((row) => passes(row, state, chart.skip));
    try {
      const node = chart.render(data, {
        person: state.person,
        width,
        lock: true,
        activity: state.act === "Relaxing" ? "Relaxing or hobbies" : state.act,
        task: state.task,
        genre: state.genre,
        onGenre: (genre) => set({genre: state.genre === genre ? null : genre}),
        energy: state.energy,
        onEnergy: (energy) => set({energy: state.energy === energy ? null : energy}),
        onPerson: (person) => set({person})
      });
      panel.append(node);
    } catch (error) {
      console.warn(`Chart ${chart.slot} could not draw this selection`, error);
      panel.append(element("p", "panel-empty", `${CREDITS[chart.slot]}’s chart could not draw this selection.`));
    }
  }

  function render() {
    const id = ++renderId;
    hoverSignature = "";
    renderFilters();
    const panels = CHARTS.map((chart) => {
      const panel = element("section", `chart-panel ${chart.slot}`);
      const heading = element("h2", "panel-question", chart.question);
      panel.append(heading);
      return {panel, chart};
    });
    grid.replaceChildren(...panels.map(({panel}) => panel));
    requestAnimationFrame(() => {
      for (const {panel, chart} of panels) drawChart(panel, chart, id);
    });
  }

  window.addEventListener("resize", () => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(render);
  });

  let hoverSignature = "";
  function linkedKeys(target) {
    const mark = target.closest?.("[data-link]");
    const keys = new Map();
    if (mark && root.contains(mark)) {
      for (const token of mark.dataset.link.split(" ")) {
        const [dimension, value] = token.split(":");
        keys.set(dimension, value);
      }
    }
    return keys;
  }
  function highlight(keys) {
    const signature = [...keys].map(([key, value]) => `${key}:${value}`).sort().join(" ");
    if (signature === hoverSignature) return;
    hoverSignature = signature;
    root.querySelectorAll("[data-link]").forEach((mark) => {
      let dim = false, match = false;
      for (const token of mark.dataset.link.split(" ")) {
        const [dimension, value] = token.split(":");
        if (keys.has(dimension)) {
          if (keys.get(dimension) === value) match = true;
          else dim = true;
        }
      }
      mark.classList.toggle("link-dim", dim);
      mark.classList.toggle("link-on", match && !dim);
    });
  }
  root.addEventListener("pointerover", (event) => highlight(linkedKeys(event.target)));
  root.addEventListener("pointerleave", () => highlight(new Map()));
  root.addEventListener("focusin", (event) => highlight(linkedKeys(event.target)));
  root.addEventListener("focusout", (event) => {
    if (!root.contains(event.relatedTarget)) highlight(new Map());
  });

  render();
  return root;
}
