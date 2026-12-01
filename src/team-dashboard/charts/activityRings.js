import * as d3 from "npm:d3";
let savedOutcome = "focus";
export function activityRings(dashRows, dash, toggle) {
  const musicData = dashRows.map(r => ({ "Participant ID": r.person, "Activity": r.activity, "Lyrics present": r.lyrics, "Focus required": r.need, "Perceived effect on focus": r.focus, "Task_Completion_Status": r.completion, "Task_Difficulty_Experienced": r.difficulty }));
  const T = { bg: "#111111", ink: "#f2f2f2", ink2: "#a8a8a8", track: "#262626", lyrics: "#9333ea", plain: "#059669", worse: "#eb6263" };
  const FONT = "Inter, system-ui, sans-serif";

  const DONE = ["Unable to continue the planned task", "Not completed", "Stopped midway",
                "Partially completed", "Mostly completed", "Completed as planned"];
  const DIFF = ["Much easier than expected", "Slightly easier than expected", "As expected",
                "Slightly harder than expected", "Much harder than expected"];

  // frac = how much of the ring to fill (0–1); good = +1 if a higher value is better, -1 if lower is better
  const OUTCOMES = {
    focus: {
      label: "Focus rating", good: +1, score: r => r.focus, frac: v => v / 5,
      fmt: v => v.toFixed(1), gap: d => Math.abs(d).toFixed(1), unit: "pts of 5",
      ring: "Ring length = average focus rating out of 5 (longer is better).",
      noun: "avg focus rating", head: "avg focus rating"
    },
    completion: {
      label: "Task completion", good: +1, score: r => (r.done >= 5 ? 1 : 0), frac: v => v,
      fmt: v => Math.round(v * 100) + "%", gap: d => String(Math.abs(Math.round(d * 100))), unit: "pts",
      ring: "Ring length = % of songs where the task was completed fully or mostly (longer is better).",
      noun: "share who finished the task", head: "finished the task"
    },
    difficulty: {
      label: "Felt difficulty", good: -1, score: r => (r.diff >= 4 ? 1 : 0), frac: v => v,
      fmt: v => Math.round(v * 100) + "%", gap: d => String(Math.abs(Math.round(d * 100))), unit: "pts",
      ring: "Ring length = % of songs where the task felt harder than expected (shorter is better).",
      noun: "share who found it harder than expected", head: "felt harder than expected"
    }
  };
  const levelOK = { focus: r => r.focus > 0, completion: r => r.done > 0, difficulty: r => r.diff > 0 };

  function prep(rows) {
    return rows
      .filter(r => r["Lyrics present"] === "Yes" || r["Lyrics present"] === "No")
      .map(r => ({
        pid: String(r["Participant ID"] ?? "").trim(),
        act: r["Activity"],
        lyr: r["Lyrics present"] === "Yes" ? "With lyrics" : "No lyrics",
        need: +r["Focus required"],
        focus: +r["Perceived effect on focus"],
        done: DONE.indexOf(r["Task_Completion_Status"]) + 1,
        diff: DIFF.indexOf(r["Task_Difficulty_Experienced"]) + 1
      }))
      .filter(r => r.pid && r.act && r.focus >= 1 && r.need >= 1);
  }

  const GROUPS = ["With lyrics", "No lyrics"];
  const SHOW = ["Studying", "Exercising", "Chores", "Socializing", "Commuting", "Relaxing or hobbies", "Sleeping", "Listening to music", "Other"];

  function model(rows, { outcome = "focus", pid = "All" } = {}) {
    const O = OUTCOMES[outcome];
    const d = prep(rows).filter(r => (pid === "All" || r.pid === pid) && levelOK[outcome](r));
    const info = SHOW.filter(act => d.some(r => r.act === act)).map(act => {
      const sub = d.filter(r => r.act === act);
      const parts = GROUPS.map(g => sub.filter(r => r.lyr === g));
      return {
        act, need: d3.mean(sub, r => r.need),
        g: GROUPS.map((grp, i) => ({ grp, n: parts[i].length, stat: parts[i].length ? d3.mean(parts[i], O.score) : null }))
      };
    });
    info.sort((a, b) => b.need - a.need);
    return { O, info };
  }

  function chart(rows, opts, width) {
    const { O, info } = model(rows, opts);
    const wrap = document.createElement("div");
    if (!info.length) {
      wrap.style.cssText = `color:${T.ink2};padding:40px 0;text-align:center`;
      wrap.textContent = "No songs for this selection.";
      return wrap;
    }
    if (opts.pid && opts.pid !== "All") {
      const tot = k => d3.sum(info, a => a.g[k].n);
      if (!tot(0) || !tot(1)) {
        const msg = document.createElement("p");
        msg.style.cssText = `margin:0 0 12px;padding:10px 14px;border-radius:8px;background:#1c1c1c;color:${T.ink};font-size:13px;line-height:1.45`;
        msg.textContent = `${opts.pid} has no songs ${!tot(1) ? "without" : "with"} lyrics in the data, so there is nothing to compare. Only the ${!tot(1) ? "with" : "without"}-lyrics ring is drawn.`;
        wrap.appendChild(msg);
      }
    }
    const PER_ROW = Math.max(2, Math.min(9, Math.floor(width / 140))), R = 64, PITCH = 308, TOP = 78;
    const perRow = Math.min(PER_ROW, info.length), colW = Math.min(190, width / PER_ROW);
    const nRows = Math.ceil(info.length / PER_ROW), W = colW * perRow, H = nRows * PITCH + 8;
    const gaps = info.map(a => (a.g[0].stat != null && a.g[1].stat != null) ? a.g[0].stat - a.g[1].stat : null);
    const maxGap = d3.max(gaps.filter(x => x != null), Math.abs);

    const svg = d3.create("svg").attr("width", W).attr("height", H).attr("viewBox", [0, 0, W, H])
      .style("font-family", FONT).style("display", "block").style("margin", "0 auto").style("overflow", "visible");
    const arc = d3.arc().startAngle(0).cornerRadius(5);
    const rings = [["No lyrics", 52, R, T.plain], ["With lyrics", 34, 46, T.lyrics]];   // outer = no lyrics, inner = with lyrics
    const cols = [];
    // When the dashboard Lyrics filter is set, fade the other group so the chosen one stands out.
    const dimmed = grp => (dash.lyrics === "No" && grp === "With lyrics") || (dash.lyrics === "Yes" && grp === "No lyrics");
    const text = (g, y, size, weight, fill, str) => g.append("text").attr("text-anchor", "middle").attr("y", y)
      .attr("font-size", size).attr("font-weight", weight).attr("fill", fill).text(str);

    info.forEach((a, i) => {
      const row = Math.floor(i / PER_ROW), inRow = Math.min(PER_ROW, info.length - row * PER_ROW), col = i % PER_ROW;
      const x = (W - inRow * colW) / 2 + colW * col + colW / 2;
      const gdelta = gaps[i], haveBoth = gdelta != null;
      const small = O === OUTCOMES.focus ? 0.25 : 0.05;   // what counts as "about the same"
      const verdict = !haveBoth ? [a.g[1].n === 0 ? "no songs without lyrics" : "no songs with lyrics", T.ink2]
                    : Math.abs(gdelta) < small ? ["about the same", T.ink2]
                    : gdelta * O.good < 0 ? ["lyrics worse", T.worse] : ["lyrics better", T.ink];
      const g = svg.append("g").attr("transform", `translate(${x},${row * PITCH + TOP})`).style("transition", "opacity .15s");
      // When an activity is selected in the dashboard, keep it bright and fade the rest.
      g.node().__op = (dash.activity && dash.activity !== a.act) ? 0.35 : 1;
      g.style("opacity", g.node().__op);
      cols.push(g);
      g.style("cursor", "pointer").on("click", () => toggle({ activity: a.act }));

      rings.forEach(([grp, r0, r1, color]) => {
        const gd = a.g.find(q => q.grp === grp);
        const ringG = g.append("g").style("opacity", dimmed(grp) ? 0.25 : 1);
        // Clicking a ring filters the dashboard to this activity + With/No lyrics (click again to clear).
        const lv = grp === "With lyrics" ? "Yes" : "No";
        const sel = dash.activity === a.act && dash.lyrics === lv;
        ringG.style("cursor", "pointer").on("click", ev => { ev.stopPropagation(); toggle({ activity: a.act, lyrics: lv }); });
        ringG.append("path").attr("d", arc({ innerRadius: r0, outerRadius: r1, endAngle: 2 * Math.PI })).attr("fill", T.track)
          .attr("stroke", sel ? "#ffffff" : null).attr("stroke-width", sel ? 2 : null);
        if (gd.stat == null) return;
        const f = Math.max(0, Math.min(0.999, O.frac(gd.stat)));
        if (f > 0.004) ringG.append("path").attr("d", arc({ innerRadius: r0, outerRadius: r1, endAngle: 2 * Math.PI * f })).attr("fill", color)
          .attr("stroke", sel ? "#ffffff" : null).attr("stroke-width", sel ? 2 : null);
        ringG.append("title").text(`${a.act} · ${grp}\n${O.head}: ${O.fmt(gd.stat)}\n(${gd.n} songs)`);
      });

      // centre = the gap between the two rings
      const big = haveBoth && Math.abs(gdelta) === maxGap;
      text(g, 2, big ? 20 : 17, 800, big ? T.ink : T.ink2, haveBoth ? (gdelta < 0 ? "▼ " : "▲ ") + O.gap(gdelta) : "–");
      text(g, 16, 10, 400, T.ink2, haveBoth ? O.unit : "no gap");

      // labels under each ring pair
      text(g, R + 28, 13, 800, T.ink, a.act === "Relaxing or hobbies" ? "Relaxing / hobbies" : a.act).attr("text-decoration", dash.activity === a.act ? "underline" : null);
      text(g, R + 44, 12, 400, T.ink2, `needs ${a.need.toFixed(1)}/5 focus`);
      [["With lyrics", T.lyrics, 74], ["No lyrics", T.plain, 94]].forEach(([grp, color, dy]) => {
        const s = a.g.find(q => q.grp === grp);
        const r = g.append("g").attr("transform", `translate(0,${R + dy})`).style("opacity", dimmed(grp) ? 0.3 : 1);
        r.append("text").attr("x", -6).attr("text-anchor", "end").attr("font-size", 14).attr("font-weight", 800).attr("fill", color).text(s.stat == null ? "–" : O.fmt(s.stat));
        r.append("text").attr("x", 2).attr("font-size", 12).attr("fill", T.ink2).text(grp === "With lyrics" ? "with lyrics" : "no lyrics");
      });
      text(g, R + 128, 11, 400, "#8a8f98", `${a.g[0].n} with lyrics`);
      text(g, R + 142, 11, 400, "#8a8f98", `${a.g[1].n} without lyrics`);
      text(g, R + 162, 12, 700, verdict[1], verdict[0]);
      if (a.g.some(q => q.n < 10)) text(g, R + 178, 11, 400, "#8a8f98", "small sample");

      // hover: spotlight one activity
      g.on("pointerenter", () => cols.forEach(c => c.style("opacity", c === g ? 1 : 0.28)))
       .on("pointerleave", () => cols.forEach(c => c.style("opacity", c.node().__op)));
    });
    svg.selectAll("text").style("stroke", "none");
    wrap.appendChild(svg.node());

    const note = document.createElement("p");
    note.style.cssText = `margin:6px 0 0;color:${T.ink2};font-size:0.75rem;line-height:1.5`;
    note.textContent = O.ring;
    wrap.appendChild(note);
    if (opts.outcome && opts.outcome !== "focus") {
      const tend = document.createElement("p");
      tend.style.cssText = `margin:2px 0 0;color:${T.ink2};font-size:0.68rem;line-height:1.5`;
      tend.textContent = "Task completion and felt difficulty usually move in opposite directions: a longer completion ring tends to go with a shorter difficulty ring. It's a tendency, not an exact match.";
      wrap.appendChild(tend);
    }
    return wrap;
  }

  function insight(rows, opts) {
    const { O, info } = model(rows, opts);
    const both = info.filter(a => a.g[0].stat != null && a.g[1].stat != null);   // activities that have both song types
    const oc = opts.outcome || "focus";
    const how = "Centre number = gap between the two rings (with lyrics minus without). ▼ = lower with lyrics, ▲ = higher.";
    const mirror = oc === "focus" ? "" : "Task completion and felt difficulty are opposites: a longer completion ring should pair with a shorter felt-difficulty ring.";
    if (!both.length) return { title: "No activity here has songs both with and without lyrics", lines: [], how, mirror };

    const small = oc === "focus" ? 0.25 : 0.05;                    // gap that counts as "about the same"
    const rows2 = both.map(a => {
      const w = a.g[0].stat, wo = a.g[1].stat, d = w - wo;
      return { act: a.act, need: a.need, d, effect: d * O.good, thin: a.g[0].n < 10 || a.g[1].n < 10 };
    });
    const worse = rows2.filter(r => r.effect < -small).sort((x, y) => x.effect - y.effect);
    const better = rows2.filter(r => r.effect > small).sort((x, y) => y.effect - x.effect);
    const same = rows2.filter(r => Math.abs(r.effect) <= small);
    const label = a => (a === "Relaxing or hobbies" ? "Relaxing / hobbies" : a);
    const list = arr => arr.length > 1 ? arr.slice(0, -1).join(", ") + " and " + arr[arr.length - 1] : arr[0];
    const mark = r => label(r.act) + (r.thin ? "*" : "");
    const tag = r => `${mark(r)} ${r.d < 0 ? "▼" : "▲"}${O.gap(r.d)}`;

    const VERB = { focus: ["lowered focus", "helped"], completion: ["lowered task completion", "helped"], difficulty: ["made tasks feel harder", "made them feel easier"] }[oc];
    const names = (arr, k) => list(arr.slice(0, k).map(r => label(r.act)));
    let title = "";
    const build = (kw, kb) => {
      if (worse.length && better.length) return `Lyrics ${VERB[0]} most on ${names(worse, kw)}, and ${VERB[1]} on ${names(better, kb)}`;
      if (worse.length) return `Lyrics ${VERB[0]} most on ${names(worse, kw)}`;
      if (better.length) return `Lyrics ${VERB[1]} on ${names(better, kb)}`;
      return `Lyrics made little difference to ${oc === "focus" ? "focus" : oc === "completion" ? "finishing tasks" : "how hard tasks felt"} in any activity`;
    };
    title = build(3, 2);
    if (title.length > 92) title = build(2, 1);
    if (title.length > 92) title = build(1, 1);

    // correlation of the gap with how demanding the activity is
    let r = null;
    if (rows2.length >= 4) {
      const mx = d3.mean(rows2, q => q.need), my = d3.mean(rows2, q => q.effect);
      const sxy = d3.sum(rows2, q => (q.need - mx) * (q.effect - my)), sxx = d3.sum(rows2, q => (q.need - mx) ** 2), syy = d3.sum(rows2, q => (q.effect - my) ** 2);
      r = sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
    }
    const lines = [];
    const l1 = [];
    if (worse.length) l1.push(`Worst: ${worse.slice(0, 3).map(tag).join(" · ")}`);
    if (better.length) l1.push(`Best: ${better.slice(0, 2).map(tag).join(" · ")}`);
    if (l1.length) lines.push(l1.join("   |   "));
    const l2 = [];
    if (same.length) l2.push(`About the same: ${same.map(q => label(q.act)).join(", ")}`);
    if (r != null) l2.push(r <= -0.4 ? `the more focus an activity needs, the bigger the gap (r = ${r.toFixed(2)})` : `the gap doesn’t clearly grow with focus need (r = ${r.toFixed(2)})`);
    if (l2.length) lines.push(l2.join(" · "));
    if (lines.length && lines.join("").includes("*")) lines[lines.length - 1] += "   (* = small sample)";
    return { title, lines, how, mirror };
  }

  // ---------- dropdowns + layout ----------
  const PIDS = [...new Set(musicData.map(d => String(d["Participant ID"] ?? "").trim()).filter(Boolean))];
  const state = { outcome: savedOutcome, pid: "All" };
  const root = document.createElement("div");
  root.style.cssText = `background:${T.bg};color:${T.ink};padding:22px;border-radius:14px;font-family:${FONT}`;
  const select = (label, options, key) => {
    const wrap = document.createElement("label");
    wrap.style.cssText = `display:flex;align-items:center;gap:8px;font-size:0.72rem;letter-spacing:.08em;text-transform:uppercase;color:${T.ink2}`;
    const s = document.createElement("select");
    s.style.cssText = `font:inherit;font-size:0.85rem;letter-spacing:0;text-transform:none;color:${T.ink};background:#1c1c1c;border:1px solid #333;border-radius:8px;padding:7px 10px;cursor:pointer`;
    options.forEach(([v, t]) => { const o = document.createElement("option"); o.value = v; o.textContent = t; s.appendChild(o); });
    s.value = state[key]; s.onchange = () => { state[key] = s.value; render(); };
    wrap.append(label, s); return wrap;
  };
  const bar = document.createElement("div"); bar.style.cssText = "display:flex;flex-wrap:wrap;gap:22px;margin-bottom:18px";
  bar.append(
    select("Outcome", Object.entries(OUTCOMES).map(([k, o]) => [k, o.label]), "outcome"));

  const h = document.createElement("h2"); h.style.cssText = `margin:0 0 8px;font-family:var(--display, Figtree, Inter, sans-serif);font-size:1.1rem;font-weight:900;letter-spacing:-0.02em;line-height:1.25;color:${T.ink};text-shadow:none;max-width:60ch`;
  const p = document.createElement("div"); p.style.cssText = `margin:0 0 8px;color:${T.ink2};font-size:14px;line-height:1.5`;
  const mirrorEl = document.createElement("p"); mirrorEl.style.cssText = `margin:0 0 4px;color:${T.ink};font-size:13px;line-height:1.45`;
  const howEl = document.createElement("p"); howEl.style.cssText = `margin:0 0 8px;color:${T.ink2};font-size:0.78rem;line-height:1.45`;
  const key = document.createElement("div"); key.style.cssText = `font-size:0.75rem;color:${T.ink2};margin-bottom:6px`;
  key.innerHTML = `<span style="color:${T.lyrics}">●</span> With lyrics &nbsp;&nbsp; <span style="color:${T.plain}">●</span> No lyrics`;
  const box = document.createElement("div");
  root.append(bar, howEl, key, box);

  function render() {
    savedOutcome = state.outcome; const o = { outcome: state.outcome, pid: state.pid };
    const i = insight(musicData, o);
    howEl.textContent = i.how;
    box.replaceChildren(chart(musicData, o, (document.getElementById("activity-rings")?.clientWidth || 520) - 44));
  }
  render();
  return root;
}