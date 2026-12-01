// Q2 chart 1 (Sami): story slot for the energy-match chart in ./energyMatch.js.
// The chart itself is shared with the dashboard; this only applies the global
// "Whose Wrapped?" selector and adds the credit line used by every story chart.
import {energyMatch} from "./energyMatch.js";
import {CREDITS} from "./theme.js";

export function focusChart(allRows, {person = "Everyone", width = 760} = {}) {
  const rows = person === "Everyone" ? allRows : allRows.filter((d) => d.name === person);
  const root = document.createElement("figure");
  root.className = "chart";
  root.append(energyMatch(rows, {width: Math.min(width, 760)}));
  const cap = document.createElement("figcaption");
  cap.innerHTML = `<span class="credit">Chart by ${CREDITS.q2a}</span>`;
  root.append(cap);
  return root;
}
