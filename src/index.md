---
title: Focus Wrapped
---

```js
import {personPicker, topbar} from "./components/story.js";
import {renderSlot} from "./components/charts.js";
import {closingCards} from "./components/closing.js";

const rows = FileAttachment("data/music.json").json();
const picker = personPicker();
const person = Generators.input(picker);
display(topbar(picker));
```

```js
// One render function per slot, re-run when the person or the width changes.
const slot = (id) => resize((width) => renderSlot(id, rows, {person, width}));
```

<section class="screen field intro" data-label="Intro">
  <div class="inner">
    <h1 class="reveal">Focus Wrapped</h1>
    <p class="lede reveal">Five of us contributed ${rows.length.toLocaleString()} listening records about music, everyday activities and self-reported focus.</p>
  </div>
</section>

<section class="screen field q1" data-label="Chapter 1: Lyrics">
  <div class="inner">
    <p class="num reveal">Chapter 1</p>
    <h2 class="reveal">Lyrics are linked to lower focus on hard tasks.</h2>
    <p class="lede reveal">Compare lyrical and instrumental music within listeners, then explore how the pattern differs across activities.</p>
  </div>
</section>

<section class="screen" data-label="Lyrics, chart 1"><div class="inner">${slot("q1a")}</div></section>

<section class="screen" data-label="Lyrics, chart 2"><div class="inner">${slot("q1b")}</div></section>

<section class="screen field q2" data-label="Chapter 2: Energy mismatch">
  <div class="inner">
    <p class="num reveal">Chapter 2</p>
    <h2 class="reveal">For hard tasks, the music we play can be more intense than we want.</h2>
    <p class="lede reveal">The mismatch view compares desired and perceived song energy, with easy and hard tasks shown on the same scale.</p>
  </div>
</section>

<section class="screen" data-label="Mismatch, chart 1"><div class="inner">${slot("q2a")}</div></section>

<section class="screen" data-label="Mismatch, chart 2"><div class="inner">${slot("q2b")}</div></section>

<section class="screen field q3" data-label="Chapter 3: Genre">
  <div class="inner">
    <p class="num reveal">Chapter 3</p>
    <h2 class="reveal">Genre and focus depend on the task.</h2>
    <p class="lede reveal">Compare genre ratings across task demands, check sample sizes, and see whether a pattern depends on who contributed the records.</p>
  </div>
</section>

<section class="screen" data-label="Genre, chart 1"><div class="inner">${slot("q3a")}</div></section>

<section class="screen" data-label="Genre, chart 2"><div class="inner">${slot("q3b")}</div></section>

<section class="screen field q4" data-label="Chapter 4: Thresholds">
  <div class="inner">
    <p class="num reveal">Chapter 4</p>
    <h2 class="reveal">There’s no universal rule. Distraction depends on the person.</h2>
    <p class="lede reveal">Individual views reveal differences that can disappear when all listeners are averaged together.</p>
  </div>
</section>

<section class="screen" data-label="Thresholds, chart 1"><div class="inner">${slot("q4a")}</div></section>

<section class="screen" data-label="Thresholds, chart 2"><div class="inner">${slot("q4b")}</div></section>

<section class="screen closing" data-label="Your Wrapped">
  <div class="inner">
    <h2 class="closing-title">${person === "Everyone" ? "Our Focus Wrapped" : `${person}’s Focus Wrapped`}</h2>
    ${closingCards(rows, {person})}
    <p class="cta-row"><a class="cta" href="./dashboard">Mix your own Wrapped: every chart on one screen →</a></p>
    <div class="footnotes">
      <p>All ratings are self-reported at the moment of listening, so the dashboard shows what focus is linked to, not what causes it. Every song had music playing; there is no silent baseline.</p>
      <p>Exercise is excluded from hard-task analysis: workouts were sometimes rated as high-focus, but they demand physical, not cognitive, focus.</p>    </div>
  </div>
</section>
