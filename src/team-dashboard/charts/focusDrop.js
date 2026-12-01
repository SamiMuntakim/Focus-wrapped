import { focusColor } from "./palette.js";

const levels = [1, 2, 3, 4, 5];

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function median(sessions) {
  const scores = sessions.map(({ focus }) => focus).sort((a, b) => a - b);
  const middle = Math.floor(scores.length / 2);

  return scores.length % 2
    ? scores[middle]
    : (scores[middle - 1] + scores[middle]) / 2;
}

function makeFace(score) {
  const face = element("span", score >= 4 ? "🙂" : score > 2 ? "😐" : "🙁");
  face.setAttribute("aria-hidden", "true");
  face.style.cssText = `
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    background: ${focusColor(score)};
  `;
  return face;
}

export function focusDrop(rows, state, toggle) {
  const panel = element("div");
  const strip = element("div", undefined, "face-strip");
  const groups = levels.map((energy) => {
    const sessions = rows.filter(
      (row) => row.energy === energy && levels.includes(row.focus),
    );
    return {
      energy,
      sessions,
      score: sessions.length ? median(sessions) : null,
    };
  });

  const lastAboveCutoff = groups.filter(
    ({ score }) => score !== null && score > 2,
  ).at(-1);
  const firstAtOrBelowCutoff = groups.find(
    ({ score }) => score !== null && score <= 2,
  );
  const hasDrop = Boolean(
    lastAboveCutoff &&
    firstAtOrBelowCutoff &&
    lastAboveCutoff.energy < firstAtOrBelowCutoff.energy &&
    lastAboveCutoff.sessions.length >= 2 &&
    firstAtOrBelowCutoff.sessions.length >= 2,
  );

  for (const group of groups) {
    const { energy, sessions, score } = group;
    const tile = element("button", undefined, "chart-button face-tile");
    const selected = state.energy === energy;

    tile.type = "button";
    tile.disabled = score === null && !selected;
    tile.setAttribute("aria-pressed", String(selected));
    tile.title = score === null
      ? `Energy ${energy} · No rated sessions`
      : `Energy ${energy} · Median focus ${score}/5 · ${sessions.length} sessions`;

    tile.append(element("small", `Energy ${energy}`));

    if (score !== null) {
      const face = makeFace(score);
      face.dataset.motionKey = `face-${energy}`;
      face.dataset.motionText = "";
      const scoreText = element("strong", `${score}/5`);
      scoreText.dataset.motionKey = `score-${energy}`;
      scoreText.dataset.motionText = "";
      tile.append(face, scoreText);
    } else {
      tile.append(element("span", "—"));
    }

    const countText = element("small", `n = ${sessions.length}`);
    countText.dataset.motionKey = `n-${energy}`;
    countText.dataset.motionText = "";
    tile.append(countText);
    tile.addEventListener("click", () => toggle({ energy }));

    if (hasDrop && (group === lastAboveCutoff || group === firstAtOrBelowCutoff)) {
      tile.style.outline = "1px solid var(--accent)";
      tile.style.outlineOffset = "1px";
    }

    strip.append(tile);
  }

  const legend = state.person ? "Median focus" : "Pooled median focus";
  panel.append(
    strip,
    element("p", `${legend} · Energy 1 = calm, 5 = intense`, "legend"),
  );

  const hasRatings = groups.some(({ sessions }) => sessions.length > 0);

  if (!hasRatings) {
    panel.append(element("p", "No rated sessions for these filters.", "empty"));
  } else if (hasDrop) {
    panel.append(element(
      "p",
      `Observed focus drop between energy ${lastAboveCutoff.energy} and ${firstAtOrBelowCutoff.energy} · Cutoff 2/5`,
      "legend",
    ));
  } else {
    panel.append(element("p", "No clear focus-drop interval · Cutoff 2/5", "legend"));
  }

  const selected = groups.find(({ energy }) => energy === state.energy);
  if (selected?.sessions.length) {
    const details = element("details");
    const list = element("ul");
    details.append(element("summary", `Songs at energy ${selected.energy}`));

    for (const { song, focus } of selected.sessions) {
      list.append(element("li", `${song} · Focus ${focus}/5`));
    }

    details.append(list);
    panel.append(details);
  }

  return panel;
}