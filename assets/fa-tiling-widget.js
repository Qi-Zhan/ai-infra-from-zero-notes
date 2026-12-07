/**
 * Interactive FlashAttention Tiling Animation (No Row Reduction / Elementwise ψ).
 * Mounts onto `<figure data-markc-widget="assets/fa-tiling-widget.js">`.
 *
 * - Top row (a): static tall-and-skinny Q (S×D) × Kᵀ (D×S) exploding into S×S in HBM.
 * - Bottom row (b): 4×4 tiled loop animating Qᵢ × Kⱼᵀ → on-chip Sᵢⱼ → × Vⱼ += Oᵢ,
 *   synchronizing active line highlights with Algorithm 1 via `window.markc.highlight`.
 */

const SVG_NS = "http://www.w3.org/2000/svg";
const N_TILES = 4;
const TILE = 32; // 4 * 32 = 128px (exact match with S = 128px, D = 20px -> 6.4 : 1)

// Build ordered timeline of discrete steps:
// For each row i in 0..3:
//   j = 0..3 -> phase "tile" (compute S_ij on SRAM & accumulate into O_i)
//   end of row -> phase "write" (write O_i back to HBM)
const STEPS = [];
for (let i = 0; i < N_TILES; i++) {
  for (let j = 0; j < N_TILES; j++) {
    STEPS.push({ i, j, phase: "tile" });
  }
  STEPS.push({ i, j: N_TILES - 1, phase: "write" });
}

function el(tag, attrs = {}, text = "") {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  if (text) node.textContent = text;
  return node;
}

function mountWidget(fig) {
  const mount = fig.querySelector(".markc-widget-mount");
  if (!mount || mount.dataset.mounted === "1") return;
  mount.dataset.mounted = "1";

  const targetSymbol = fig.dataset.target || "";

  const svg = el("svg", {
    viewBox: "0 0 760 396",
    role: "img",
    "aria-label": "Tiled elementwise attention animation vs naive SxS materialization",
  });

  const style = el("style");
  style.textContent = `
    .f-sans { font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "PingFang SC", "Inter", sans-serif); }
    .f-mono { font-family: var(--font-mono, "JetBrains Mono", ui-monospace, Menlo, monospace); }
    .div-h   { stroke: var(--border, #dcd8ce); stroke-width: 1; stroke-dasharray: 3 3; }

    .mat     { fill: var(--surface, #f4f2ec); stroke: var(--muted, #7a808c); stroke-width: 1.05; }
    .mat-big { fill: var(--warning-bg, rgba(180, 83, 9, 0.08)); stroke: var(--warning-border, #b45309); stroke-opacity: 0.68; stroke-width: 1.1; stroke-dasharray: 4 3; }
    .mat-gh  { fill: none; stroke: var(--border-strong, #c9c4b8); stroke-width: 1; stroke-dasharray: 4 3; }
    .grid-ln { stroke: var(--border, #dcd8ce); stroke-width: 0.85; }
    .grid-gh { stroke: var(--border, #e5e1d8); stroke-width: 0.7; stroke-dasharray: 2 3; }

    .tile-act  { fill: var(--insight-bg, rgba(26, 75, 156, 0.22)); stroke: var(--insight-border, #1a4b9c); stroke-opacity: 0.85; stroke-width: 1.15; transition: all 0.2s ease; }
    .tile-sram { fill: var(--tip-bg, rgba(15, 118, 110, 0.2)); stroke: var(--tip-border, #0f766e); stroke-opacity: 0.9; stroke-width: 1.25; transition: all 0.18s ease; }
    .tile-done { fill: var(--insight-bg, rgba(26, 75, 156, 0.09)); stroke: var(--insight-border, #1a4b9c); stroke-opacity: 0.35; stroke-width: 0.9; transition: all 0.2s ease; }
    .tile-hit  { fill: transparent; cursor: pointer; }
    .tile-hit:hover { fill: var(--tip-bg, rgba(15, 118, 110, 0.07)); }
    @keyframes fa-tile-pulse {
      0% { opacity: 0.25; }
      100% { opacity: 1; }
    }
    .is-pulsing { animation: fa-tile-pulse 0.28s ease-out; }

    .t-sec  { font-size: 12px; font-weight: 620; fill: var(--fg, #16181d); }
    .t-lbl  { font-size: 11px; font-weight: 620; fill: var(--fg, #16181d); }
    .t-dim  { font-size: 9.5px; fill: var(--muted, #6e7480); }
    .t-op   { font-size: 14px; font-weight: 560; fill: var(--muted, #6e7480); }
    .t-warn { font-size: 10.5px; font-weight: 600; fill: var(--warning-border, #b45309); }
    .t-sram { font-size: 10px; font-weight: 650; fill: var(--tip-border, #0f766e); }
    .t-acc  { font-size: 10px; font-weight: 600; fill: var(--insight-border, #1a4b9c); }
  `;
  svg.appendChild(style);

  // ── Row (a): Static naive materialization ─────────────────────────
  svg.appendChild(
    el(
      "text",
      { x: 20, y: 22, class: "f-sans t-sec" },
      "(a) 朴素展开：长远大于宽（S ≫ D），中间结果 S × S 体积爆炸",
    ),
  );

  const gA = el("g", { transform: "translate(24, 40)" });
  gA.appendChild(el("rect", { x: 136, y: 0, width: 20, height: 128, rx: 2, class: "mat" }));
  gA.appendChild(el("text", { x: 146, y: 68, "text-anchor": "middle", class: "f-mono t-lbl" }, "Q"));
  gA.appendChild(el("text", { x: 146, y: 143, "text-anchor": "middle", class: "f-mono t-dim" }, "S×D"));

  gA.appendChild(el("text", { x: 171, y: 69, "text-anchor": "middle", class: "f-sans t-op" }, "×"));

  gA.appendChild(el("rect", { x: 186, y: 54, width: 128, height: 20, rx: 2, class: "mat" }));
  gA.appendChild(el("text", { x: 250, y: 68, "text-anchor": "middle", class: "f-mono t-lbl" }, "Kᵀ"));
  gA.appendChild(el("text", { x: 250, y: 90, "text-anchor": "middle", class: "f-mono t-dim" }, "D×S"));

  gA.appendChild(el("text", { x: 329, y: 69, "text-anchor": "middle", class: "f-sans t-op" }, "="));

  gA.appendChild(el("rect", { x: 344, y: 0, width: 128, height: 128, rx: 3, class: "mat-big" }));
  gA.appendChild(el("text", { x: 408, y: 58, "text-anchor": "middle", class: "f-mono t-lbl" }, "S = QKᵀ"));
  gA.appendChild(el("text", { x: 408, y: 74, "text-anchor": "middle", class: "f-mono t-warn" }, "S × S"));
  gA.appendChild(el("text", { x: 408, y: 90, "text-anchor": "middle", class: "f-sans t-warn" }, "完整写回 HBM"));
  gA.appendChild(el("text", { x: 408, y: 143, "text-anchor": "middle", class: "f-mono t-dim" }, "O(S²) 显存与带宽"));

  gA.appendChild(el("text", { x: 487, y: 69, "text-anchor": "middle", class: "f-sans t-op" }, "×"));

  gA.appendChild(el("rect", { x: 502, y: 0, width: 20, height: 128, rx: 2, class: "mat" }));
  gA.appendChild(el("text", { x: 512, y: 68, "text-anchor": "middle", class: "f-mono t-lbl" }, "V"));
  gA.appendChild(el("text", { x: 512, y: 143, "text-anchor": "middle", class: "f-mono t-dim" }, "S×D"));

  gA.appendChild(el("text", { x: 539, y: 69, "text-anchor": "middle", class: "f-sans t-op" }, "="));

  gA.appendChild(el("rect", { x: 556, y: 0, width: 20, height: 128, rx: 2, class: "mat" }));
  gA.appendChild(el("text", { x: 566, y: 68, "text-anchor": "middle", class: "f-mono t-lbl" }, "O"));
  gA.appendChild(el("text", { x: 566, y: 143, "text-anchor": "middle", class: "f-mono t-dim" }, "S×D"));
  svg.appendChild(gA);

  svg.appendChild(el("line", { x1: 20, y1: 198, x2: 740, y2: 198, class: "div-h" }));

  // ── Row (b): Interactive tiled loop ───────────────────────────────
  svg.appendChild(
    el(
      "text",
      { x: 20, y: 220, class: "f-sans t-sec" },
      "(b) 保留逐元素非线性 ψ（去掉行归约）：按块累加 Oᵢ = Σⱼ ψ(Qᵢ Kⱼᵀ) Vⱼ，全程不落盘 S × S",
    ),
  );

  const gB = el("g", { transform: "translate(24, 238)" });

  // Base matrices + 4-tile gridlines
  gB.appendChild(el("rect", { x: 136, y: 0, width: 20, height: 128, rx: 2, class: "mat" }));
  gB.appendChild(el("rect", { x: 186, y: 54, width: 128, height: 20, rx: 2, class: "mat" }));
  gB.appendChild(el("rect", { x: 344, y: 0, width: 128, height: 128, rx: 3, class: "mat-gh" }));
  gB.appendChild(el("rect", { x: 502, y: 0, width: 20, height: 128, rx: 2, class: "mat" }));
  gB.appendChild(el("rect", { x: 556, y: 0, width: 20, height: 128, rx: 2, class: "mat" }));

  for (let t = 1; t < N_TILES; t++) {
    const pos = t * TILE;
    gB.appendChild(el("line", { x1: 136, y1: pos, x2: 156, y2: pos, class: "grid-ln" }));
    gB.appendChild(el("line", { x1: 186 + pos, y1: 54, x2: 186 + pos, y2: 74, class: "grid-ln" }));
    gB.appendChild(el("line", { x1: 344, y1: pos, x2: 472, y2: pos, class: "grid-gh" }));
    gB.appendChild(el("line", { x1: 344 + pos, y1: 0, x2: 344 + pos, y2: 128, class: "grid-gh" }));
    gB.appendChild(el("line", { x1: 502, y1: pos, x2: 522, y2: pos, class: "grid-ln" }));
    gB.appendChild(el("line", { x1: 556, y1: pos, x2: 576, y2: pos, class: "grid-ln" }));
  }

  // Completed O rows layer (rows 0..i-1 written to HBM)
  const oDoneRects = [];
  for (let r = 0; r < N_TILES; r++) {
    const rect = el("rect", {
      x: 556,
      y: r * TILE,
      width: 20,
      height: TILE,
      rx: 1.5,
      class: "tile-done",
      opacity: "0",
    });
    gB.appendChild(rect);
    oDoneRects.push(rect);
  }

  // Active tile overlays
  const qTile = el("rect", { x: 136, y: 0, width: 20, height: TILE, rx: 1.5, class: "tile-act" });
  const kTile = el("rect", { x: 186, y: 54, width: TILE, height: 20, rx: 1.5, class: "tile-act" });
  const sTile = el("rect", { x: 344, y: 0, width: TILE, height: TILE, rx: 2, class: "tile-sram" });
  const sTileTxt = el("text", { x: 360, y: 20, "text-anchor": "middle", class: "f-mono t-sram" }, "Sᵢⱼ");
  const vTile = el("rect", { x: 502, y: 0, width: 20, height: TILE, rx: 1.5, class: "tile-act" });
  const oTile = el("rect", { x: 556, y: 0, width: 20, height: TILE, rx: 1.5, class: "tile-act" });

  // Dynamic labels next to active tiles
  const qLbl = el("text", { x: 128, y: 20, "text-anchor": "end", class: "f-mono t-acc" }, "Q₀");
  const kLbl = el("text", { x: 202, y: 45, "text-anchor": "middle", class: "f-mono t-acc" }, "K₀ᵀ");
  const oLbl = el("text", { x: 584, y: 20, "text-anchor": "start", class: "f-mono t-acc" }, "O₀ (1/4)");

  gB.appendChild(qTile);
  gB.appendChild(kTile);
  gB.appendChild(sTile);
  gB.appendChild(sTileTxt);
  gB.appendChild(vTile);
  gB.appendChild(oTile);
  gB.appendChild(qLbl);
  gB.appendChild(kLbl);
  gB.appendChild(oLbl);

  // Static operators & axis labels
  gB.appendChild(el("text", { x: 146, y: 143, "text-anchor": "middle", class: "f-mono t-dim" }, "Q"));
  gB.appendChild(el("text", { x: 171, y: 69, "text-anchor": "middle", class: "f-sans t-op" }, "×"));
  gB.appendChild(el("text", { x: 250, y: 90, "text-anchor": "middle", class: "f-mono t-dim" }, "Kᵀ"));
  gB.appendChild(el("text", { x: 329, y: 69, "text-anchor": "middle", class: "f-sans t-op" }, "="));
  const sFoot = el(
    "text",
    { x: 408, y: 143, "text-anchor": "middle", class: "f-mono t-dim" },
    "片上 SRAM (Br×Bc)",
  );
  gB.appendChild(sFoot);
  gB.appendChild(el("text", { x: 487, y: 69, "text-anchor": "middle", class: "f-sans t-op" }, "×"));
  gB.appendChild(el("text", { x: 512, y: 143, "text-anchor": "middle", class: "f-mono t-dim" }, "V"));
  gB.appendChild(el("text", { x: 539, y: 69, "text-anchor": "middle", class: "f-mono t-op" }, "+="));
  gB.appendChild(el("text", { x: 566, y: 143, "text-anchor": "middle", class: "f-mono t-dim" }, "O"));

  // Clickable hit cells on the 4×4 ghost S matrix to jump directly to any (i, j)
  for (let r = 0; r < N_TILES; r++) {
    for (let c = 0; c < N_TILES; c++) {
      const hit = el("rect", {
        x: 344 + c * TILE,
        y: r * TILE,
        width: TILE,
        height: TILE,
        class: "tile-hit",
      });
      hit.addEventListener("click", () => {
        stopPlay();
        stepIdx = r * (N_TILES + 1) + c;
        freshStart = false;
        renderStep(true);
      });
      gB.appendChild(hit);
    }
  }

  svg.appendChild(gB);
  mount.appendChild(svg);

  // ── Minimal transport controls bar ────────────────────────────────
  const bar = document.createElement("div");
  bar.className = "markc-widget-bar";

  const playBtn = document.createElement("button");
  playBtn.type = "button";
  playBtn.className = "markc-widget-btn";
  playBtn.setAttribute("aria-label", "播放或暂停");

  const prevBtn = document.createElement("button");
  prevBtn.type = "button";
  prevBtn.className = "markc-widget-btn";
  prevBtn.textContent = "‹";
  prevBtn.title = "上一步";

  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "markc-widget-btn";
  nextBtn.textContent = "›";
  nextBtn.title = "下一步";

  const resetBtn = document.createElement("button");
  resetBtn.type = "button";
  resetBtn.className = "markc-widget-btn";
  resetBtn.textContent = "↺";
  resetBtn.title = "重置";

  bar.append(prevBtn, playBtn, nextBtn, resetBtn);
  mount.appendChild(bar);

  // Start cleanly at (i=0, j=0) so playback always animates Q0 × K0ᵀ → S00 first
  let stepIdx = 0;
  let freshStart = true;
  let timer = null;

  function pulseActiveTiles() {
    for (const node of [qTile, kTile, sTile, vTile]) {
      node.classList.remove("is-pulsing");
      void node.getBoundingClientRect();
      node.classList.add("is-pulsing");
    }
  }

  function syncAlgHighlight(step, active) {
    if (!active || !targetSymbol || !window.markc?.highlight) return;
    if (step.phase === "tile") {
      window.markc.highlight([`${targetSymbol}:L7`, `${targetSymbol}:L8`]);
    } else {
      window.markc.highlight([`${targetSymbol}:L10`]);
    }
  }

  function renderStep(shouldHighlightAlg = false) {
    const step = STEPS[stepIdx];
    const { i, j, phase } = step;

    // Previously written O rows
    for (let r = 0; r < N_TILES; r++) {
      const done = r < i || (r === i && phase === "write");
      oDoneRects[r].setAttribute("opacity", done ? "1" : "0");
    }

    qTile.setAttribute("y", String(i * TILE));
    qLbl.setAttribute("y", String(i * TILE + 20));
    qLbl.textContent = `Q${i} (Br×D)`;

    if (phase === "tile") {
      kTile.setAttribute("opacity", "1");
      kTile.setAttribute("x", String(186 + j * TILE));
      kLbl.setAttribute("opacity", "1");
      kLbl.setAttribute("x", String(186 + j * TILE + TILE / 2));
      kLbl.textContent = `K${j}ᵀ (D×Bc)`;

      sTile.setAttribute("opacity", "1");
      sTile.setAttribute("x", String(344 + j * TILE));
      sTile.setAttribute("y", String(i * TILE));
      sTileTxt.setAttribute("opacity", "1");
      sTileTxt.setAttribute("x", String(344 + j * TILE + TILE / 2));
      sTileTxt.setAttribute("y", String(i * TILE + 20));
      sTileTxt.textContent = `S${i}${j}`;

      vTile.setAttribute("opacity", "1");
      vTile.setAttribute("y", String(j * TILE));

      oTile.setAttribute("opacity", String(0.45 + 0.14 * (j + 1)));
      oTile.setAttribute("y", String(i * TILE));
      oLbl.setAttribute("y", String(i * TILE + 20));
      oLbl.textContent = `O${i} (${j + 1}/${N_TILES})`;
    } else {
      kTile.setAttribute("opacity", "0");
      kLbl.setAttribute("opacity", "0");
      sTile.setAttribute("opacity", "0");
      sTileTxt.setAttribute("opacity", "0");
      vTile.setAttribute("opacity", "0");

      oTile.setAttribute("opacity", "1");
      oTile.setAttribute("y", String(i * TILE));
      oLbl.setAttribute("y", String(i * TILE + 20));
      oLbl.textContent = `O${i} → HBM`;
    }

    playBtn.textContent = timer ? "⏸ 暂停" : "▶ 播放";
    playBtn.classList.toggle("is-active", Boolean(timer));
    syncAlgHighlight(step, shouldHighlightAlg);
  }

  function stopPlay() {
    if (timer) {
      clearInterval(timer);
      timer = null;
      playBtn.textContent = "▶ 播放";
      playBtn.classList.remove("is-active");
    }
  }

  playBtn.addEventListener("click", () => {
    if (timer) {
      stopPlay();
      return;
    }
    if (freshStart) {
      freshStart = false;
      renderStep(true);
      pulseActiveTiles();
    } else {
      stepIdx = (stepIdx + 1) % STEPS.length;
      renderStep(true);
    }
    timer = setInterval(() => {
      stepIdx = (stepIdx + 1) % STEPS.length;
      renderStep(true);
    }, 900);
    playBtn.textContent = "⏸ 暂停";
    playBtn.classList.add("is-active");
  });

  prevBtn.addEventListener("click", () => {
    stopPlay();
    freshStart = false;
    stepIdx = (stepIdx - 1 + STEPS.length) % STEPS.length;
    renderStep(true);
  });

  nextBtn.addEventListener("click", () => {
    stopPlay();
    freshStart = false;
    stepIdx = (stepIdx + 1) % STEPS.length;
    renderStep(true);
  });

  resetBtn.addEventListener("click", () => {
    stopPlay();
    stepIdx = 0;
    freshStart = true;
    renderStep(false);
  });

  renderStep(false);
}

for (const fig of document.querySelectorAll(
  '[data-markc-widget="assets/fa-tiling-widget.js"]',
)) {
  mountWidget(fig);
}
