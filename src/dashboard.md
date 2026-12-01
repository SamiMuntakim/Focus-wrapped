---
title: Focus Wrapped · Dashboard
style: team-dashboard/style.css
---

```js
// The group's coordinated dashboard, ported from its Vite build. Its own stylesheet
// (set in the front matter) replaces the story's for this page only.
import {parseRows} from "./team-dashboard/load.js";
import {mount} from "./team-dashboard/main.js";

const rows = parseRows(await FileAttachment("data/music.tsv").text());

const root = document.createElement("main");
root.className = "dashboard";
root.innerHTML = `
  <nav class="site-nav" aria-label="Pages">
    <a href="./">Story</a>
    <a href="./dashboard" aria-current="page">Dashboard</a>
  </nav>

  <header class="page-header">
    <div>
      <h1>Focus Wrapped</h1>
      <p class="dashboard-intro">
        Filter by listener, activity, genre, or lyrics. Click a mark to update
        the other charts, or hover for details.
      </p>
    </div>
    <span id="session-count" role="status"></span>
  </header>

  <div class="filters" role="group" aria-label="Dashboard filters">
    <label>Listener <select id="person"></select></label>
    <label>Activity <select id="activity"></select></label>
    <label>Genre <select id="genre"></select></label>
    <label>Lyrics <select id="lyrics"></select></label>
    <button id="reset" type="button">Reset</button>
  </div>
  <div id="chips" class="chips" role="group" aria-label="Active filters"></div>

  <div class="color-key" aria-label="Colour key used by every chart">
    <span class="legend outcome-legend"><strong>Focus</strong>
      <span><i class="bad"></i>Distracted (1–2)</span>
      <span><i class="neutral"></i>No effect (3)</span>
      <span><i class="good"></i>Helped focus (4–5)</span>
      <span><i class="scale"></i>Averages blend between them</span>
    </span>
    <span class="legend outcome-legend"><strong>Task demand</strong>
      <span><i class="low"></i>Low (1–2)</span>
      <span><i class="high"></i>High (4–5)</span>
    </span>
    <span class="legend outcome-legend"><strong>Lyrics</strong>
      <span><i style="background:#9333ea"></i>With lyrics</span>
      <span><i style="background:#059669"></i>No lyrics</span>
    </span>
    <span class="note">White outline = selected</span>
  </div>

  <div class="charts">
    <section class="panel faces">
      <header><h2>Mood before and after</h2><small>Sneegha</small></header>
      <div id="faces"></div>
    </section>
    <section class="panel contour">
      <header><h2>Focus by genre</h2><small>Ishika</small></header>
      <div id="contour"></div>
    </section>
    <section class="panel mismatch">
      <header><h2>Focus by energy match</h2><small>Sami</small></header>
      <div id="mismatch"></div>
    </section>
    <section class="panel mosaic">
      <header><h2>Lyrics and focus</h2><small>Tausif</small></header>
      <div id="mosaic"></div>
    </section>
  </div>

  <section class="detail-section" aria-labelledby="detail-heading">
    <h2 id="detail-heading">Explore in detail</h2>
    <div class="detail-context">
      <span id="detail-listener">All listeners</span>
      <div id="detail-chips" class="chips" role="group" aria-label="Active filters in detail view"></div>
      <span id="detail-count"></span>
    </div>
    <div class="detail-charts">
      <div class="detail-column">
        <h3>Task and music</h3>
        <section class="panel">
          <header><h4>Genre and task demand</h4><small>Manavpreet</small></header>
          <div id="genre-demand"></div>
        </section>
      </div>
      <div class="detail-column">
        <h3>Energy and familiarity</h3>
        <section class="panel">
          <header><h4>Where does focus drop?</h4><small>Ishika</small></header>
          <div id="focus-drop"></div>
        </section>
        <section class="panel">
          <header><h4>Focus Vinyl</h4><small>Tausif</small></header>
          <div id="focus-vinyl"></div>
        </section>
      </div>
    </div>
    <section class="panel" style="margin-top: 12px">
      <header><h4>Lyrics by activity</h4><small>Sneegha</small></header>
      <div id="activity-rings"></div>
    </section>
  </section>

  <section class="story-cta" aria-labelledby="story-cta-heading">
    <div class="story-cta-text">
      <p class="story-cta-kicker">Seen the numbers?</p>
      <h2 id="story-cta-heading">Now hear the story behind them.</h2>
      <p>Four questions, five listeners, ${rows.length.toLocaleString("en-US")} songs. Scroll through what we found, Wrapped-style.</p>
      <ul class="story-cta-questions" aria-label="Questions in the story">
        <li style="--q: var(--f-q1)">Do lyrics hurt focus?</li>
        <li style="--q: var(--f-q2)">Do we play the energy we want?</li>
        <li style="--q: var(--f-q3)">Which genres help us focus?</li>
        <li style="--q: var(--f-q4)">When does energy start to distract?</li>
      </ul>
    </div>
    <a class="story-cta-button" href="./">Play the story <span aria-hidden="true">→</span></a>
  </section>`;

// Show the markup first so charts can measure their panel width.
display(root);
mount(root, rows);
```
