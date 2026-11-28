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
    <p class="lede reveal">Five of us logged 1,231 songs during everyday tasks and rated how each one affected our focus.</p>
  </div>
</section>

<section class="screen field q1" data-label="Chapter 1: Lyrics">
  <div class="inner">
    <p class="num reveal">Chapter 1</p>
    <h2 class="reveal">Lyrics only cost focus when the task is hard.</h2>
    <p class="lede reveal">All four of us who logged both kinds of song focused better on hard tasks without vocals.</p>
  </div>
</section>

<section class="screen" data-label="Lyrics, chart 1"><div class="inner">${slot("q1a")}</div></section>

<section class="screen" data-label="Lyrics, chart 2"><div class="inner">${slot("q1b")}</div></section>

<section class="screen field q2" data-label="Chapter 2: Energy mismatch">
  <div class="inner">
    <p class="num reveal">Chapter 2</p>
    <h2 class="reveal">We want calmer music for hard tasks, but we don’t play it.</h2>
    <p class="lede reveal">The energy we wanted fell from 3.1 to 2.2 on hard tasks. The energy we actually played barely moved.</p>
  </div>
</section>

<section class="screen" data-label="Mismatch, chart 1"><div class="inner">${slot("q2a")}</div></section>

<section class="screen" data-label="Mismatch, chart 2"><div class="inner">${slot("q2b")}</div></section>

<section class="screen field q3" data-label="Chapter 3: Genre">
  <div class="inner">
    <p class="num reveal">Chapter 3</p>
    <h2 class="reveal">For hard tasks, calm genres win. For easy ones, genre barely matters.</h2>
    <p class="lede reveal">Classical and lo-fi led on hard tasks; on easy tasks every well-sampled genre landed between 3.4 and 3.9.</p>
  </div>
</section>

<section class="screen" data-label="Genre, chart 1"><div class="inner">${slot("q3a")}</div></section>

<section class="screen" data-label="Genre, chart 2"><div class="inner">${slot("q3b")}</div></section>

<section class="screen field q4" data-label="Chapter 4: Thresholds">
  <div class="inner">
    <p class="num reveal">Chapter 4</p>
    <h2 class="reveal">There’s no universal rule. Distraction depends on the person.</h2>
    <p class="lede reveal">One of us loses focus past energy 3; another stays focused at energy 5.</p>
  </div>
</section>

<section class="screen" data-label="Thresholds, chart 1"><div class="inner">${slot("q4a")}</div></section>

<section class="screen" data-label="Thresholds, chart 2"><div class="inner">${slot("q4b")}</div></section>

<section class="screen closing" data-label="Your Wrapped">
  <div class="inner">
    <h2 class="closing-title">${person === "Everyone" ? "Our Focus Wrapped" : `${person}’s Focus Wrapped`}</h2>
    ${closingCards(rows, {person})}
    <div class="footnotes">
      <p>All ratings are self-reported at the moment of listening, so the dashboard shows what focus is linked to, not what causes it. Every song had music playing; there is no silent baseline.</p>
      <p>Exercise is excluded from hard-task analysis: workouts were sometimes rated as high-focus, but they demand physical, not cognitive, focus.</p>
      <p>Manavpreet rated songs very consistently within each activity, and all of their songs had lyrics, so we double-checked that every headline also holds without their rows. It does.</p>
    </div>
  </div>
</section>
