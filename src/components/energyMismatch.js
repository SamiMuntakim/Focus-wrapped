// Q2 chart 1 (Sami): story slot for the energy-match chart in ./energyMatch.js.
// The chart itself is shared with the dashboard; this only applies the global
// "Whose Wrapped?" selector and adds the credit line used by every story chart.
import {energyMatch} from "./energyMatch.js";
import {CREDITS} from "./theme.js";

export function focusChart(allRows, {person = "Everyone", width = 760} = {}) {
  const rows = person === "Everyone" ? allRows : allRows.filter((d) => d.name === person);
  const root = document.createElement("figure");
  root.className = "chart";
  // Draw at the chart's native size, then scale it up evenly to fill the
  // column like the other story charts (dots, lines and text grow together).
  const BASE = 760;
  const target = width;
  const chart = energyMatch(rows, {width: BASE});
  const k = target / BASE;
  for (const svg of chart.querySelectorAll("svg")) {
    svg.style.width = "100%";
    svg.style.height = "auto";
    svg.style.maxWidth = "none";
  }
  for (const div of chart.querySelectorAll(":scope > div")) {
    if (div.style.fontSize) div.style.fontSize = `${parseFloat(div.style.fontSize) * k}px`;
  }
  chart.style.width = `${target}px`;
  chart.style.maxWidth = "100%";
  chart.style.margin = "0 auto";
  root.append(chart);
  const cap = document.createElement("figcaption");
  cap.innerHTML = `<span class="credit">Chart by ${CREDITS.q2a}</span>`;
  root.append(cap);
  return root;
}
