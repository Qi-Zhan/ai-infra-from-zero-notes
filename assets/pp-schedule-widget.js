/**
 * Interactive Pipeline Parallelism Comparison Widget (GPipe vs 1F1B vs Zero-Bubble ZB-H1).
 * Mounts onto `<figure data-markc-widget="assets/pp-schedule-widget.js">`.
 *
 * Renders all three schedules stacked on a single shared time axis (0..33t, P=4, M=8)
 * with a unified time cursor sweeping through all three in lockstep, live per-stage
 * in-flight activation meters on the right, and click-to-trace for any micro-batch m.
 */

const P = 4;
const M = 8;
const MAX_T = 33;

function buildGPipe() {
  const blocks = [];
  for (let s = 0; s < P; s++) {
    for (let m = 0; m < M; m++) {
      blocks.push({ s, kind: "F", m, start: s + m, end: s + m + 1 });
    }
  }
  const bStartLast = M + P - 1; // 11
  for (let s = P - 1; s >= 0; s--) {
    for (let idx = 0; idx < M; idx++) {
      const m = M - 1 - idx;
      const start = bStartLast + 2 * (P - 1 - s) + 2 * idx;
      blocks.push({ s, kind: "B", m, start, end: start + 2 });
    }
  }
  return {
    id: "gpipe",
    title: "(a) GPipe",
    meta: "气泡 27.3% · 峰值激活 O(M) = 8",
    splitBW: false,
    T: 33,
    blocks,
  };
}

function build1F1B() {
  const queues = [];
  for (let s = 0; s < P; s++) {
    const warmup = P - s;
    const q = [];
    for (let m = 0; m < warmup; m++) q.push(["F", m]);
    let fi = warmup;
    let bi = 0;
    while (fi < M) {
      q.push(["B", bi++]);
      q.push(["F", fi++]);
    }
    while (bi < M) q.push(["B", bi++]);
    queues.push(q);
  }
  const fEnd = new Map();
  const bEnd = new Map();
  const free = Array(P).fill(0);
  const ptrs = Array(P).fill(0);
  const blocks = [];

  while (ptrs.some((p, s) => p < queues[s].length)) {
    for (let s = 0; s < P; s++) {
      if (ptrs[s] >= queues[s].length) continue;
      const [kind, m] = queues[s][ptrs[s]];
      if (kind === "F") {
        if (s === 0 || fEnd.has(`${s - 1},${m}`)) {
          const st = Math.max(free[s], s === 0 ? 0 : fEnd.get(`${s - 1},${m}`));
          fEnd.set(`${s},${m}`, st + 1);
          free[s] = st + 1;
          blocks.push({ s, kind: "F", m, start: st, end: st + 1 });
          ptrs[s]++;
        }
      } else {
        const hasF = fEnd.has(`${s},${m}`);
        const hasB = s === P - 1 || bEnd.has(`${s + 1},${m}`);
        if (hasF && hasB) {
          const dep =
            s === P - 1
              ? fEnd.get(`${s},${m}`)
              : Math.max(fEnd.get(`${s},${m}`), bEnd.get(`${s + 1},${m}`));
          const st = Math.max(free[s], dep);
          bEnd.set(`${s},${m}`, st + 2);
          free[s] = st + 2;
          blocks.push({ s, kind: "B", m, start: st, end: st + 2 });
          ptrs[s]++;
        }
      }
    }
  }
  return {
    id: "1f1b",
    title: "(b) 同步 1F1B",
    meta: "气泡 27.3% · 峰值激活 O(P) = 4",
    splitBW: false,
    T: 33,
    blocks,
  };
}

function buildZBH1() {
  const queues = [];
  for (let s = 0; s < P; s++) {
    const wInit = P - s;
    const q = [];
    for (let m = 0; m < wInit; m++) q.push(["F", m]);
    let fi = wInit;
    let bi = 0;
    let wi = 0;
    for (let k = 0; k < Math.min(s, M - wInit); k++) {
      q.push(["Bx", bi++]);
      q.push(["F", fi++]);
    }
    while (fi < M) {
      q.push(["Bx", bi++]);
      q.push(["W", wi++]);
      q.push(["F", fi++]);
    }
    while (bi < M) {
      q.push(["Bx", bi++]);
      if (wi < bi) q.push(["W", wi++]);
    }
    while (wi < M) q.push(["W", wi++]);
    queues.push(q);
  }
  const fEnd = new Map();
  const bxEnd = new Map();
  const free = Array(P).fill(0);
  const ptrs = Array(P).fill(0);
  const blocks = [];

  while (ptrs.some((p, s) => p < queues[s].length)) {
    for (let s = 0; s < P; s++) {
      if (ptrs[s] >= queues[s].length) continue;
      const [kind, m] = queues[s][ptrs[s]];
      if (kind === "F") {
        if (s === 0 || fEnd.has(`${s - 1},${m}`)) {
          const st = Math.max(free[s], s === 0 ? 0 : fEnd.get(`${s - 1},${m}`));
          fEnd.set(`${s},${m}`, st + 1);
          free[s] = st + 1;
          blocks.push({ s, kind: "F", m, start: st, end: st + 1 });
          ptrs[s]++;
        }
      } else if (kind === "Bx") {
        const hasF = fEnd.has(`${s},${m}`);
        const hasB = s === P - 1 || bxEnd.has(`${s + 1},${m}`);
        if (hasF && hasB) {
          const dep =
            s === P - 1
              ? fEnd.get(`${s},${m}`)
              : Math.max(fEnd.get(`${s},${m}`), bxEnd.get(`${s + 1},${m}`));
          const st = Math.max(free[s], dep);
          bxEnd.set(`${s},${m}`, st + 1);
          free[s] = st + 1;
          blocks.push({ s, kind: "Bx", m, start: st, end: st + 1 });
          ptrs[s]++;
        }
      } else {
        if (bxEnd.has(`${s},${m}`)) {
          const st = Math.max(free[s], bxEnd.get(`${s},${m}`));
          free[s] = st + 1;
          blocks.push({ s, kind: "W", m, start: st, end: st + 1 });
          ptrs[s]++;
        }
      }
    }
  }
  return {
    id: "zb",
    title: "(c) Zero-Bubble (ZB-H1)",
    meta: "气泡 11.1% · 峰值激活 O(P) = 4",
    splitBW: true,
    T: 27,
    blocks,
  };
}

const SCHEDULES = [buildGPipe(), build1F1B(), buildZBH1()];

function computeInFlight(schedule, s, t) {
  const freeKind = schedule.splitBW ? "W" : "B";
  let count = 0;
  for (let m = 0; m < M; m++) {
    const fBlk = schedule.blocks.find((b) => b.s === s && b.kind === "F" && b.m === m);
    const eBlk = schedule.blocks.find((b) => b.s === s && b.kind === freeKind && b.m === m);
    if (fBlk && eBlk && fBlk.start <= t && t < eBlk.end) {
      count++;
    }
  }
  return count;
}

function computePeakInFlight(schedule, s) {
  let peak = 0;
  for (let t = 0; t < schedule.T; t++) {
    peak = Math.max(peak, computeInFlight(schedule, s, t));
  }
  return peak;
}

function mountWidget(fig) {
  const mount = fig.querySelector(".markc-widget-mount");
  if (!mount || mount.dataset.mounted === "1") return;
  mount.dataset.mounted = "1";

  const X0 = 56;
  const UNIT = 16; // 33 * 16 = 528 -> x = 56..584
  const ROW_H = 21;
  const ROW_GAP = 4;
  const ROWS_H = P * ROW_H + (P - 1) * ROW_GAP; // 96px
  const PANEL_STEP = 128;
  const TOP_Y = 26;
  const ACT_X = 606;
  const ACT_W = 92;

  const svgWrap = document.createElement("div");
  mount.appendChild(svgWrap);

  const botBar = document.createElement("div");
  botBar.className = "markc-widget-bar";

  const statusEl = document.createElement("span");
  statusEl.className = "markc-widget-status";

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "markc-widget-btn";
  prevBtn.textContent = "‹";
  prevBtn.title = "上一拍";

  const playBtn = document.createElement("button");
  playBtn.type = "button";
  playBtn.className = "markc-widget-btn";
  playBtn.textContent = "▶ 播放";
  playBtn.title = "同步播放 / 暂停";

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "markc-widget-btn";
  nextBtn.textContent = "›";
  nextBtn.title = "下一拍";

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "markc-widget-btn";
  resetBtn.textContent = "↺";
  resetBtn.title = "重置为总览";

  botBar.append(statusEl, prevBtn, playBtn, nextBtn, resetBtn);
  mount.appendChild(botBar);

  let curT = -1; // -1 = overview, 0..MAX_T-1 = active tick across all 3 panels
  let selectedM = -1; // -1 = none, 0..7 = highlight micro-batch m across all 3 panels
  let timer = null;

  function stopPlay() {
    if (timer) {
      clearInterval(timer);
      timer = null;
      playBtn.textContent = "▶ 播放";
      playBtn.classList.remove("is-active");
    }
  }

  function render() {
    const centerX = X0 + (MAX_T * UNIT) / 2;
    const lastY0 = TOP_Y + 2 * PANEL_STEP;
    const axisY = lastY0 + ROWS_H + 14;
    const lastCapY = axisY + 18;
    const legY = lastCapY + 22;
    const svgH = legY + 10;

    let gridSvg = "";
    let panelsSvg = "";
    let cursorSvg = "";

    // Right-hand activation column header (top right, aligned with t=... header)
    const actTitle = curT >= 0 ? `在途激活 (t=${curT})` : "峰值在途激活";
    gridSvg += `<text x="${ACT_X + ACT_W / 2 + 16}" y="15" text-anchor="middle" class="f-sans t-act-hdr">${actTitle}</text>`;

    // Top time cursor label (cleanly above panel (a), never colliding with captions)
    if (curT >= 0 && curT < MAX_T) {
      const cx = X0 + curT * UNIT;
      cursorSvg += `<text x="${cx + UNIT / 2}" y="15" text-anchor="middle" class="f-mono t-cursor-lbl">t=${curT}</text>`;
    }

    // Bottom shared time axis ticks (0..33)
    for (let t = 0; t <= MAX_T; t++) {
      if (t % 5 === 0 || t === 27 || t === MAX_T) {
        if (t !== 25) {
          gridSvg += `<text x="${X0 + t * UNIT}" y="${axisY}" text-anchor="middle" class="f-mono t-tick">${t}</text>`;
        }
      }
    }
    gridSvg += `<text x="${X0 + MAX_T * UNIT + 8}" y="${axisY}" class="f-mono t-tick">t</text>`;

    // Render all 3 stacked panels (grid & cursor stay cleanly inside each panel's lane box)
    SCHEDULES.forEach((sched, idx) => {
      const y0 = TOP_Y + idx * PANEL_STEP;

      // Per-panel vertical gridlines
      for (let t = 0; t <= MAX_T; t++) {
        const gx = X0 + t * UNIT;
        const major = t % 5 === 0 || t === 27 || t === MAX_T;
        gridSvg += `<line x1="${gx}" y1="${y0 - 2}" x2="${gx}" y2="${y0 + ROWS_H + 2}" class="${major ? "grid-maj" : "grid-min"}"/>`;
      }

      // Per-panel time cursor band (never crosses inter-panel caption text)
      if (curT >= 0 && curT < MAX_T) {
        const cx = X0 + curT * UNIT;
        cursorSvg += `<rect x="${cx}" y="${y0 - 2}" width="${UNIT}" height="${ROWS_H + 4}" class="t-cursor"/>`;
      }

      // Lanes & stage labels
      for (let s = 0; s < P; s++) {
        const ry = y0 + s * (ROW_H + ROW_GAP);
        panelsSvg += `<rect x="${X0}" y="${ry}" width="${sched.T * UNIT}" height="${ROW_H}" rx="2.5" class="lane-bg"/>`;
        panelsSvg += `<text x="${X0 - 8}" y="${ry + ROW_H / 2 + 3.5}" text-anchor="end" class="f-mono t-stage">S${s}</text>`;

        if (curT >= 0 && curT < sched.T) {
          const busy = sched.blocks.some((b) => b.s === s && b.start <= curT && curT < b.end);
          if (!busy) {
            panelsSvg += `<rect x="${X0 + curT * UNIT + 1}" y="${ry + 1.5}" width="${UNIT - 2}" height="${ROW_H - 3}" rx="2" class="bubble-slot"/>`;
          }
        }
      }

      // Blocks
      for (const b of sched.blocks) {
        const ry = y0 + b.s * (ROW_H + ROW_GAP);
        const bx = X0 + b.start * UNIT + 1;
        const bw = (b.end - b.start) * UNIT - 2;
        const isNow = curT >= 0 && b.start <= curT && curT < b.end;
        const isFuture = curT >= 0 && b.start > curT;
        const isSel = selectedM >= 0 && b.m === selectedM;
        const isDim = (selectedM >= 0 && b.m !== selectedM) || (selectedM < 0 && isFuture);

        const kindCls = b.kind === "F" ? "blk-f" : b.kind === "W" ? "blk-w" : "blk-b";
        const stateCls = `${isNow ? " is-now" : ""}${isSel ? " is-sel" : ""}${isDim ? " is-dim" : ""}`;
        const lbl = (b.kind === "F" ? "F" : b.kind === "W" ? "W" : "B") + b.m;

        panelsSvg += `
          <g class="blk ${kindCls}${stateCls}" data-m="${b.m}">
            <rect x="${bx}" y="${ry + 1.5}" width="${bw}" height="${ROW_H - 3}" rx="2.5" class="blk-rect"/>
            <text x="${bx + bw / 2}" y="${ry + ROW_H / 2 + 3}" text-anchor="middle" class="f-mono blk-txt">${lbl}</text>
          </g>`;
      }

      // Right-hand in-flight activation meter per stage
      for (let s = 0; s < P; s++) {
        const ry = y0 + s * (ROW_H + ROW_GAP);
        const val =
          curT >= 0
            ? curT < sched.T
              ? computeInFlight(sched, s, curT)
              : 0
            : computePeakInFlight(sched, s);
        const fillW = (val / M) * ACT_W;
        const high = val > P;
        panelsSvg += `<rect x="${ACT_X}" y="${ry + 4.5}" width="${ACT_W}" height="${ROW_H - 9}" rx="2.5" class="act-track"/>`;
        panelsSvg += `<line x1="${ACT_X + ACT_W / 2}" y1="${ry + 3}" x2="${ACT_X + ACT_W / 2}" y2="${ry + ROW_H - 3}" class="act-mid"/>`;
        if (fillW > 0) {
          panelsSvg += `<rect x="${ACT_X}" y="${ry + 4.5}" width="${fillW}" height="${ROW_H - 9}" rx="2.5" class="${high ? "act-fill-hi" : "act-fill"}"/>`;
        }
        panelsSvg += `<text x="${ACT_X + ACT_W + 7}" y="${ry + ROW_H / 2 + 3.5}" class="f-mono ${high ? "t-act-hi" : "t-act-val"}">${val}/${M}</text>`;
      }

      // Centered caption below each panel
      const capY = idx === 2 ? lastCapY : y0 + ROWS_H + 17;
      panelsSvg += `<text x="${centerX}" y="${capY}" text-anchor="middle" class="f-sans t-hdr">${sched.title} <tspan class="f-mono t-meta">· ${sched.meta}</tspan></text>`;
    });

    svgWrap.innerHTML = `
<svg xmlns="http://www.w3.org/2000/svg" class="pp-svg" viewBox="0 0 760 ${svgH}" role="img" aria-label="Pipeline Parallelism Schedules: GPipe, 1F1B, and Zero-Bubble ZB-H1">
  <style>
    .pp-svg .f-sans { font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "PingFang SC", "Inter", sans-serif); }
    .pp-svg .f-mono { font-family: var(--font-mono, "JetBrains Mono", ui-monospace, Menlo, monospace); }

    .pp-svg .lane-bg    { fill: var(--surface, #f4f2ec); fill-opacity: 0.65; stroke: var(--border, #e0dcd2); stroke-width: 0.8; }
    .pp-svg .grid-min   { stroke: var(--border, #e5e1d8); stroke-width: 0.55; stroke-opacity: 0.42; }
    .pp-svg .grid-maj   { stroke: var(--border-strong, #cfc9bc); stroke-width: 0.75; stroke-dasharray: 2.5 2.5; stroke-opacity: 0.72; }
    .pp-svg .saved-band { fill: rgba(46, 138, 92, 0.06); stroke: rgba(15, 118, 110, 0.22); stroke-width: 0.8; stroke-dasharray: 3 2.5; }
    .pp-svg .finish-line{ stroke: var(--tip-border, #0f766e); stroke-width: 1.25; stroke-dasharray: 3.5 2.5; }
    .pp-svg .t-saved    { font-size: 9.5px; font-weight: 600; fill: var(--tip-border, #0f766e); }

    .pp-svg .t-hdr      { font-size: 11px; font-weight: 640; fill: var(--fg, #16181d); }
    .pp-svg .t-meta     { font-size: 9.5px; fill: var(--muted, #7a808c); }
    .pp-svg .t-stage    { font-size: 9.5px; font-weight: 600; fill: var(--fg-secondary, #4b5563); }
    .pp-svg .t-tick     { font-size: 9px; fill: var(--muted, #7a808c); }
    .pp-svg .t-act-hdr  { font-size: 9.5px; font-weight: 600; fill: var(--fg-secondary, #4b5563); }
    .pp-svg .t-act-val  { font-size: 9.5px; font-weight: 600; fill: var(--fg, #16181d); }
    .pp-svg .t-act-hi   { font-size: 9.5px; font-weight: 650; fill: var(--warning-border, #b45309); }
    .pp-svg .t-leg      { font-size: 10px; fill: var(--fg-secondary, #4b5563); }

    .pp-svg .t-cursor     { fill: rgba(26, 75, 156, 0.08); stroke: var(--insight-border, #1a4b9c); stroke-width: 1; stroke-opacity: 0.55; }
    .pp-svg .t-cursor-lbl { font-size: 9.5px; font-weight: 650; fill: var(--insight-border, #1a4b9c); }
    .pp-svg .bubble-slot  { fill: rgba(180, 83, 9, 0.08); stroke: var(--warning-border, #b45309); stroke-width: 0.85; stroke-dasharray: 2 2; stroke-opacity: 0.65; }

    .pp-svg .blk { cursor: pointer; transition: opacity 0.14s ease; }
    .pp-svg .blk.is-dim { opacity: 0.22; }
    .pp-svg .blk-f .blk-rect, .pp-svg .blk-f-leg { fill: rgba(59, 114, 196, 0.22); stroke: rgba(44, 94, 168, 0.72); stroke-width: 0.85; }
    .pp-svg .blk-b .blk-rect, .pp-svg .blk-b-leg { fill: rgba(36, 138, 104, 0.21); stroke: rgba(28, 112, 84, 0.72); stroke-width: 0.85; }
    .pp-svg .blk-w .blk-rect, .pp-svg .blk-w-leg { fill: rgba(217, 140, 48, 0.25); stroke: rgba(180, 102, 24, 0.78); stroke-width: 0.85; }
    .pp-svg .blk.is-now .blk-rect,
    .pp-svg .blk.is-sel .blk-rect { stroke-width: 1.65; filter: brightness(0.94); }
    .pp-svg .blk-txt { font-size: 7.8px; font-weight: 620; fill: var(--fg, #16181d); pointer-events: none; }

    .pp-svg .act-track   { fill: var(--surface, #f4f2ec); stroke: var(--border-strong, #cfc9bc); stroke-width: 0.8; }
    .pp-svg .act-mid     { stroke: var(--border-strong, #c0bab0); stroke-width: 0.75; stroke-dasharray: 2 2; }
    .pp-svg .act-fill    { fill: rgba(59, 114, 196, 0.56); transition: width 0.14s ease; }
    .pp-svg .act-fill-hi { fill: rgba(217, 119, 6, 0.68); transition: width 0.14s ease; }
  </style>

  ${gridSvg}
  ${cursorSvg}
  ${panelsSvg}

  <g>
    <rect x="${X0}" y="${legY - 8.5}" width="11" height="9.5" rx="2" class="blk-f-leg"/>
    <text x="${X0 + 16}" y="${legY}" class="f-sans t-leg">F 前向（1t）</text>
    <rect x="${X0 + 96}" y="${legY - 8.5}" width="11" height="9.5" rx="2" class="blk-b-leg"/>
    <text x="${X0 + 112}" y="${legY}" class="f-sans t-leg">B 反向（2t，ZB 中拆出 dX 占 1t）</text>
    <rect x="${X0 + 290}" y="${legY - 8.5}" width="11" height="9.5" rx="2" class="blk-w-leg"/>
    <text x="${X0 + 306}" y="${legY}" class="f-sans t-leg">W 权重梯度 dW（1t）</text>
  </g>
</svg>`;

    for (const blk of svgWrap.querySelectorAll(".blk")) {
      blk.addEventListener("click", () => {
        const m = Number(blk.dataset.m);
        selectedM = selectedM === m ? -1 : m;
        render();
      });
    }

    if (selectedM >= 0) {
      statusEl.textContent = `同步追踪 micro-batch ${selectedM}（再次点击取消）`;
    } else if (curT >= 0) {
      const gAct = computeInFlight(SCHEDULES[0], 0, curT);
      const fAct = computeInFlight(SCHEDULES[1], 0, curT);
      const zAct = curT < SCHEDULES[2].T ? computeInFlight(SCHEDULES[2], 0, curT) : 0;
      statusEl.textContent = `t = ${curT} · S0 在途激活：GPipe ${gAct} / 1F1B ${fAct} / ZB ${zAct}`;
    } else {
      statusEl.textContent = "";
    }
    playBtn.textContent = timer ? "⏸ 暂停" : "▶ 播放";
    playBtn.classList.toggle("is-active", Boolean(timer));
  }

  playBtn.addEventListener("click", () => {
    if (timer) {
      stopPlay();
      return;
    }
    selectedM = -1;
    curT = curT < 0 || curT >= MAX_T - 1 ? 0 : curT + 1;
    render();
    timer = setInterval(() => {
      curT = curT >= MAX_T - 1 ? 0 : curT + 1;
      render();
    }, 460);
    playBtn.textContent = "⏸ 暂停";
    playBtn.classList.add("is-active");
  });

  prevBtn.addEventListener("click", () => {
    stopPlay();
    selectedM = -1;
    curT = curT <= 0 ? MAX_T - 1 : curT - 1;
    render();
  });

  nextBtn.addEventListener("click", () => {
    stopPlay();
    selectedM = -1;
    curT = curT >= MAX_T - 1 ? 0 : curT + 1;
    render();
  });

  resetBtn.addEventListener("click", () => {
    stopPlay();
    curT = -1;
    selectedM = -1;
    render();
  });

  render();
}

for (const fig of document.querySelectorAll(
  '[data-markc-widget="assets/pp-schedule-widget.js"]',
)) {
  mountWidget(fig);
}
