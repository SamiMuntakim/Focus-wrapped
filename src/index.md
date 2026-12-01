---
title: Focus Wrapped
---

```js
import {personPicker, topbar} from "./components/story.js";
import {renderSlot} from "./components/charts.js";
import {closingCards} from "./components/closing.js";
import {QUESTIONS, headline, introLede, ticker, collection, dataset, questionList,
  lyricsDiscovery, mismatchDiscovery, genreDiscovery, thresholdDiscovery, recap} from "./components/discoveries.js";

const rows = FileAttachment("data/music.json").json();
const picker = personPicker();
const person = Generators.input(picker);
display(topbar(picker));
```

```js
// One render function per slot, re-run when the person or the width changes.
const slot = (id) => resize((width) => renderSlot(id, rows, {person, width}));
// Chapter opener: the research question and how we tested it.
const opener = (i) => {
  const q = QUESTIONS[i];
  return html`<div class="inner">
    <span class="ghost" aria-hidden="true">${q.n}</span>
    <p class="num reveal">Question ${q.n} · ${q.label}</p>
    <h2 class="split">${q.title}</h2>
    <p class="qfull reveal">${q.full}</p>
    <p class="method reveal">How we tested it: ${q.method}</p>
  </div>`;
};
```

<section class="screen field intro" data-label="Intro">
  <div class="inner">
    <h1 class="split">Focus Wrapped</h1>
    ${introLede(rows, person)}
  </div>
  ${ticker(rows)}
</section>

<section class="screen dark" data-label="How we collected the data"><div class="inner">${collection()}</div></section>

<section class="screen dark" data-label="The dataset"><div class="inner">${dataset(rows, person)}</div></section>

<section class="screen dark" data-label="Research questions"><div class="inner">${questionList()}</div></section>

<section class="screen field q1" id="q1" data-label="Question 1: Lyrics">${opener(0)}</section>

<section class="screen" data-label="Lyrics, chart 1"><div class="inner">${slot("q1a")}</div></section>

<section class="screen" data-label="Lyrics, chart 2"><div class="inner">${slot("q1b")}</div></section>

<section class="screen dark" data-label="Answer 1"><div class="inner">${lyricsDiscovery(rows, person)}</div></section>

<section class="screen field q2" id="q2" data-label="Question 2: Energy mismatch">${opener(1)}</section>

<section class="screen" data-label="Mismatch, chart 1"><div class="inner">${slot("q2a")}</div></section>

<section class="screen" data-label="Mismatch, chart 2"><div class="inner">${slot("q2b")}</div></section>

<section class="screen dark" data-label="Answer 2"><div class="inner">${mismatchDiscovery(rows, person)}</div></section>

<section class="screen field q3" id="q3" data-label="Question 3: Genre">${opener(2)}</section>

<section class="screen" data-label="Genre, chart 1"><div class="inner">${slot("q3a")}</div></section>

<section class="screen" data-label="Genre, chart 2"><div class="inner">${slot("q3b")}</div></section>

<section class="screen dark" data-label="Answer 3"><div class="inner">${genreDiscovery(rows, person)}</div></section>

<section class="screen field q4" id="q4" data-label="Question 4: Thresholds">${opener(3)}</section>

<section class="screen" data-label="Thresholds, chart 1"><div class="inner">${slot("q4a")}</div></section>

<section class="screen" data-label="Thresholds, chart 2"><div class="inner">${slot("q4b")}</div></section>

<section class="screen dark" data-label="Answer 4"><div class="inner">${thresholdDiscovery(rows, person)}</div></section>

<section class="screen dark" data-label="What we found"><div class="inner">${recap(rows, person)}</div></section>

<section class="screen closing" data-label="Your Wrapped">
  <div class="inner">
    ${headline(person === "Everyone" ? "Our Focus Wrapped" : `${person}’s Focus Wrapped`, "closing-title")}
    ${closingCards(rows, {person})}
    <p class="cta-row"><a class="cta" href="./dashboard">Mix your own Wrapped: every chart on one screen →</a></p>
    <div class="footnotes">
      <p>All ratings are self-reported at the moment of listening, so this shows what focus is linked to, not what causes it. Every song had music playing; there is no silent baseline.</p>
      <p>Exercise is left out of task comparisons: workouts were sometimes rated as high-focus, but they demand physical, not cognitive, focus.</p>
      <p>Lyrics and genre are tied to who was listening (Manavpreet logged no instrumental songs; most classical and lo-fi came from two people), so lyric comparisons are made within each person. Manavpreet’s ratings were near-identical within each activity, so they’re left out of personal thresholds.</p>
    </div>
  </div>
</section>
