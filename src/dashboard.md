---
title: Focus Wrapped · Dashboard
---

```js
import {dashboard} from "./components/dashboard.js";

const rows = await FileAttachment("data/music.json").json();

const bar = document.createElement("header");
bar.className = "topbar dashboard-topbar";
bar.innerHTML = `<a class="brand" href="./">Focus Wrapped</a>
  <nav class="toplinks" aria-label="Pages"><a href="./">Story</a><a href="./dashboard" aria-current="page">Dashboard</a></nav>`;
display(bar);
display(dashboard(rows));
```
