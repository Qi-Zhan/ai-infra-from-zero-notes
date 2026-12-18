/**
 * Minimalist Step-by-Step KV Cache Animation Widget.
 * Mounts onto `<figure data-markc-widget="assets/kv-cache-widget.js">`.
 */

const TOKENS = ["从", "前", "有", "座"];
const NEXT_TOKENS = ["前", "有", "座", "山"];
const SUB = ["₁", "₂", "₃", "₄"];
const MAX_STEP = 4;

function buildKvSvg(step) {
  // Spacious, centered 5-matrix layout across 760px
  const X_TOK = 46;
  const X_Q = 56;
  const W_VEC = 92;
  const X_MUL1 = 166;
  const X_KT = 184;
  const COL_W = 20;
  const COL_GAP = 5;
  const X_EQ1 = 296;
  const X_ATT = 314;
  const CELL_W = 22;
  const CELL_GAP = 4;
  const X_MUL2 = 432;
  const X_V = 450;
  const X_EQ2 = 560;
  const X_OUT = 578;
  const W_OUT = 92;
  const X_PRED = 682;

  const ROW_H = 20;
  const ROW_GAP = 5;
  const ROW_STEP = ROW_H + ROW_GAP; // 25
  const MAT_H = 4 * ROW_H + 3 * ROW_GAP; // 95

  const topY = 10;
  const topH = 176;
  const topMatY = 62;
  const topShapeY = 174;

  const botY = 198;
  const botH = 176;
  const botMatY = 250;
  const botShapeY = 362;

  const legY = 398;
  const svgH = 412;

  const pred = NEXT_TOKENS[step - 1];
  const curR = step - 1;

  const ktCenter = X_KT + (step * COL_W + (step - 1) * COL_GAP) / 2;
  const attCenter = X_ATT + (step * CELL_W + (step - 1) * CELL_GAP) / 2;
  const ktFullCenter = X_KT + (4 * COL_W + 3 * COL_GAP) / 2;
  const attFullCenter = X_ATT + (4 * CELL_W + 3 * CELL_GAP) / 2;

  // ---------- Panel (a): Without KV Cache ----------
  let topSvg = "";
  topSvg += `<rect x="12" y="${topY}" width="736" height="${topH}" rx="14" class="kv-panel"/>`;
  topSvg += `<text x="28" y="${topY + 23}" class="f-sans kv-ptitle">(a) 无 KV Cache</text>`;

  const hdrTopY = topMatY - 12;
  topSvg += `<text x="${X_Q + W_VEC / 2}" y="${hdrTopY}" text-anchor="middle" class="f-mono kv-chdr">Q</text>`;
  topSvg += `<text x="${ktFullCenter}" y="${hdrTopY}" text-anchor="middle" class="f-mono kv-chdr">Kᵀ</text>`;
  topSvg += `<text x="${attFullCenter}" y="${hdrTopY}" text-anchor="middle" class="f-mono kv-chdr">QKᵀ</text>`;
  topSvg += `<text x="${X_V + W_VEC / 2}" y="${hdrTopY}" text-anchor="middle" class="f-mono kv-chdr">V</text>`;
  topSvg += `<text x="${X_OUT + W_OUT / 2}" y="${hdrTopY}" text-anchor="middle" class="f-mono kv-chdr">Attention</text>`;

  const topMidY = topMatY + (step * ROW_H + (step - 1) * ROW_GAP) / 2 + 4;
  topSvg += `<text x="${X_MUL1}" y="${topMidY}" text-anchor="middle" class="f-sans kv-op">×</text>`;
  topSvg += `<text x="${X_EQ1}" y="${topMidY}" text-anchor="middle" class="f-sans kv-op">=</text>`;
  topSvg += `<text x="${X_MUL2}" y="${topMidY}" text-anchor="middle" class="f-sans kv-op">×</text>`;
  topSvg += `<text x="${X_EQ2}" y="${topMidY}" text-anchor="middle" class="f-sans kv-op">=</text>`;

  for (let r = 0; r < step; r++) {
    const ry = topMatY + r * ROW_STEP;
    const isNew = r === curR;
    const boxCls = isNew ? "kv-new" : "kv-waste";
    const txtCls = isNew ? "kv-tn" : "kv-tw";

    topSvg += `<text x="${X_TOK}" y="${ry + 14}" text-anchor="end" class="f-sans ${isNew ? "kv-tok-n" : "kv-tok-w"}">${TOKENS[r]}</text>`;
    topSvg += `<rect x="${X_Q}" y="${ry}" width="${W_VEC}" height="${ROW_H}" rx="4" class="${boxCls}"/>`;
    topSvg += `<text x="${X_Q + W_VEC / 2}" y="${ry + 13.5}" text-anchor="middle" class="f-mono ${txtCls}">q${SUB[r]}</text>`;

    const kx = X_KT + r * (COL_W + COL_GAP);
    topSvg += `<rect x="${kx}" y="${topMatY}" width="${COL_W}" height="${MAT_H}" rx="4" class="${boxCls}"/>`;
    topSvg += `<text x="${kx + COL_W / 2}" y="${topMatY + MAT_H / 2 + 4}" text-anchor="middle" class="f-mono ${txtCls}">k${SUB[r]}</text>`;

    for (let c = 0; c < step; c++) {
      const cx = X_ATT + c * (CELL_W + CELL_GAP);
      if (c > r) {
        topSvg += `<rect x="${cx}" y="${ry}" width="${CELL_W}" height="${ROW_H}" rx="3.5" class="kv-mask"/>`;
      } else {
        topSvg += `<rect x="${cx}" y="${ry}" width="${CELL_W}" height="${ROW_H}" rx="3.5" class="${boxCls}"/>`;
      }
    }

    topSvg += `<rect x="${X_V}" y="${ry}" width="${W_VEC}" height="${ROW_H}" rx="4" class="${boxCls}"/>`;
    topSvg += `<text x="${X_V + W_VEC / 2}" y="${ry + 13.5}" text-anchor="middle" class="f-mono ${txtCls}">v${SUB[r]}</text>`;

    topSvg += `<rect x="${X_OUT}" y="${ry}" width="${W_OUT}" height="${ROW_H}" rx="4" class="${boxCls}"/>`;
    topSvg += `<text x="${X_OUT + W_OUT / 2}" y="${ry + 13.5}" text-anchor="middle" class="f-mono ${txtCls}">o${SUB[r]}</text>`;

    if (isNew) {
      topSvg += `<text x="${X_PRED}" y="${ry + 14}" class="f-sans kv-pred">→「${pred}」</text>`;
    }
  }

  topSvg += `<text x="${X_Q + W_VEC / 2}" y="${topShapeY}" text-anchor="middle" class="f-mono kv-shape">(${step}, D)</text>`;
  topSvg += `<text x="${ktCenter}" y="${topShapeY}" text-anchor="middle" class="f-mono kv-shape">(D, ${step})</text>`;
  topSvg += `<text x="${attCenter}" y="${topShapeY}" text-anchor="middle" class="f-mono kv-shape">(${step}, ${step})</text>`;
  topSvg += `<text x="${X_V + W_VEC / 2}" y="${topShapeY}" text-anchor="middle" class="f-mono kv-shape">(${step}, D)</text>`;
  topSvg += `<text x="${X_OUT + W_OUT / 2}" y="${topShapeY}" text-anchor="middle" class="f-mono kv-shape">(${step}, D)</text>`;

  // ---------- Panel (b): With KV Cache ----------
  let botSvg = "";
  botSvg += `<rect x="12" y="${botY}" width="736" height="${botH}" rx="14" class="kv-panel"/>`;
  botSvg += `<text x="28" y="${botY + 23}" class="f-sans kv-ptitle">(b) 有 KV Cache</text>`;

  const hdrBotY = botMatY - 12;
  botSvg += `<text x="${X_Q + W_VEC / 2}" y="${hdrBotY}" text-anchor="middle" class="f-mono kv-chdr">q${SUB[curR]}</text>`;
  botSvg += `<text x="${ktFullCenter}" y="${hdrBotY}" text-anchor="middle" class="f-mono kv-chdr">Kᵀ</text>`;
  botSvg += `<text x="${attFullCenter}" y="${hdrBotY}" text-anchor="middle" class="f-mono kv-chdr">q${SUB[curR]}Kᵀ</text>`;
  botSvg += `<text x="${X_V + W_VEC / 2}" y="${hdrBotY}" text-anchor="middle" class="f-mono kv-chdr">V</text>`;
  botSvg += `<text x="${X_OUT + W_OUT / 2}" y="${hdrBotY}" text-anchor="middle" class="f-mono kv-chdr">Attention</text>`;

  const curRy = botMatY + curR * ROW_STEP;
  const botOpY = curRy + 14;

  botSvg += `<text x="${X_TOK}" y="${curRy + 14}" text-anchor="end" class="f-sans kv-tok-n">${TOKENS[curR]}</text>`;
  botSvg += `<rect x="${X_Q}" y="${curRy}" width="${W_VEC}" height="${ROW_H}" rx="4" class="kv-new"/>`;
  botSvg += `<text x="${X_Q + W_VEC / 2}" y="${curRy + 13.5}" text-anchor="middle" class="f-mono kv-tn">q${SUB[curR]}</text>`;

  botSvg += `<text x="${X_MUL1}" y="${botOpY}" text-anchor="middle" class="f-sans kv-op">×</text>`;
  botSvg += `<text x="${X_EQ1}" y="${botOpY}" text-anchor="middle" class="f-sans kv-op">=</text>`;
  botSvg += `<text x="${X_MUL2}" y="${botOpY}" text-anchor="middle" class="f-sans kv-op">×</text>`;
  botSvg += `<text x="${X_EQ2}" y="${botOpY}" text-anchor="middle" class="f-sans kv-op">=</text>`;

  for (let i = 0; i < step; i++) {
    const isNew = i === curR;
    const cls = isNew ? "kv-new" : "kv-cache";
    const tcls = isNew ? "kv-tn" : "kv-tc";

    const kx = X_KT + i * (COL_W + COL_GAP);
    botSvg += `<rect x="${kx}" y="${botMatY}" width="${COL_W}" height="${MAT_H}" rx="4" class="${cls}"/>`;
    botSvg += `<text x="${kx + COL_W / 2}" y="${botMatY + MAT_H / 2 + 4}" text-anchor="middle" class="f-mono ${tcls}">k${SUB[i]}</text>`;

    const vy = botMatY + i * ROW_STEP;
    botSvg += `<rect x="${X_V}" y="${vy}" width="${W_VEC}" height="${ROW_H}" rx="4" class="${cls}"/>`;
    botSvg += `<text x="${X_V + W_VEC / 2}" y="${vy + 13.5}" text-anchor="middle" class="f-mono ${tcls}">v${SUB[i]}</text>`;

    const cx = X_ATT + i * (CELL_W + CELL_GAP);
    botSvg += `<rect x="${cx}" y="${curRy}" width="${CELL_W}" height="${ROW_H}" rx="3.5" class="kv-new"/>`;
  }

  botSvg += `<rect x="${X_OUT}" y="${curRy}" width="${W_OUT}" height="${ROW_H}" rx="4" class="kv-new"/>`;
  botSvg += `<text x="${X_OUT + W_OUT / 2}" y="${curRy + 13.5}" text-anchor="middle" class="f-mono kv-tn">o${SUB[curR]}</text>`;
  botSvg += `<text x="${X_PRED}" y="${curRy + 14}" class="f-sans kv-pred">→「${pred}」</text>`;

  botSvg += `<text x="${X_Q + W_VEC / 2}" y="${botShapeY}" text-anchor="middle" class="f-mono kv-shape-hi">(1, D)</text>`;
  botSvg += `<text x="${ktCenter}" y="${botShapeY}" text-anchor="middle" class="f-mono kv-shape">(D, ${step})</text>`;
  botSvg += `<text x="${attCenter}" y="${botShapeY}" text-anchor="middle" class="f-mono kv-shape-hi">(1, ${step})</text>`;
  botSvg += `<text x="${X_V + W_VEC / 2}" y="${botShapeY}" text-anchor="middle" class="f-mono kv-shape">(${step}, D)</text>`;
  botSvg += `<text x="${X_OUT + W_OUT / 2}" y="${botShapeY}" text-anchor="middle" class="f-mono kv-shape-hi">(1, D)</text>`;

  return `
<svg xmlns="http://www.w3.org/2000/svg" class="kv-svg" viewBox="0 0 760 ${svgH}" role="img" aria-label="Step ${step}: Attention matrices without KV Cache versus with KV Cache">
  <style>
    .kv-svg .f-sans { font-family: var(--font-sans, -apple-system, BlinkMacSystemFont, "PingFang SC", "Inter", sans-serif); }
    .kv-svg .f-mono { font-family: var(--font-mono, "JetBrains Mono", ui-monospace, Menlo, monospace); }

    .kv-svg .kv-panel  { fill: var(--surface, #f4f2ec); fill-opacity: 0.72; stroke: var(--border-strong, #c5c0b4); stroke-width: 1; }
    .kv-svg .kv-waste  { fill: rgba(184, 116, 24, 0.14); stroke: rgba(184, 116, 24, 0.58); stroke-width: 1; }
    .kv-svg .kv-cache  { fill: rgba(31, 122, 100, 0.15); stroke: rgba(31, 122, 100, 0.65); stroke-width: 1; }
    .kv-svg .kv-new    { fill: rgba(26, 75, 156, 0.15); stroke: rgba(26, 75, 156, 0.72); stroke-width: 1.05; }
    .kv-svg .kv-mask   { fill: var(--surface-elevated, #ffffff); fill-opacity: 0.55; stroke: var(--border, #dcd8ce); stroke-width: 0.9; stroke-dasharray: 2.5 2; }

    .kv-svg .kv-ptitle   { font-size: 12px; font-weight: 650; fill: var(--fg, #16181d); }
    .kv-svg .kv-chdr     { font-size: 10.5px; font-weight: 620; fill: var(--fg-secondary, #4b5563); }
    .kv-svg .kv-op       { font-size: 12.5px; font-weight: 600; fill: var(--fg-secondary, #4b5563); }
    .kv-svg .kv-pred     { font-size: 10.5px; font-weight: 640; fill: var(--insight-border, #1a4b9c); }

    .kv-svg .kv-tok-w  { font-size: 10.5px; fill: rgba(154, 92, 12, 0.9); }
    .kv-svg .kv-tok-n  { font-size: 10.5px; font-weight: 650; fill: var(--insight-border, #1a4b9c); }
    .kv-svg .kv-tw     { font-size: 10px; font-weight: 560; fill: rgba(154, 92, 12, 0.95); }
    .kv-svg .kv-tc     { font-size: 10px; font-weight: 620; fill: rgba(23, 102, 82, 1); }
    .kv-svg .kv-tn     { font-size: 10px; font-weight: 640; fill: var(--insight-border, #1a4b9c); }

    .kv-svg .kv-shape    { font-size: 10px; fill: var(--muted, #6e7480); }
    .kv-svg .kv-shape-hi { font-size: 10px; font-weight: 640; fill: var(--insight-border, #1a4b9c); }
    .kv-svg .kv-leg      { font-size: 10.5px; font-weight: 560; fill: var(--fg, #16181d); }
  </style>

  ${topSvg}
  ${botSvg}

  <g>
    <rect x="116" y="${legY - 9}" width="14" height="10" rx="2.5" class="kv-waste"/>
    <text x="136" y="${legY}" class="f-sans kv-leg">历史重算</text>

    <rect x="242" y="${legY - 9}" width="14" height="10" rx="2.5" class="kv-cache"/>
    <text x="262" y="${legY}" class="f-sans kv-leg">KV Cache 复用</text>

    <rect x="396" y="${legY - 9}" width="14" height="10" rx="2.5" class="kv-new"/>
    <text x="416" y="${legY}" class="f-sans kv-leg">本步新算</text>

    <rect x="520" y="${legY - 9}" width="14" height="10" rx="2.5" class="kv-mask"/>
    <text x="540" y="${legY}" class="f-sans kv-leg">Causal Mask</text>
  </g>
</svg>`;
}

function mountWidget(fig) {
  const mount = fig.querySelector(".markc-widget-mount");
  if (!mount || mount.dataset.mounted === "1") return;
  mount.dataset.mounted = "1";

  const svgWrap = document.createElement("div");
  mount.appendChild(svgWrap);

  const botBar = document.createElement("div");
  botBar.className = "markc-widget-bar";

  const statusEl = document.createElement("span");
  statusEl.className = "markc-widget-status";

  const stepBtns = [];
  for (let s = 1; s <= MAX_STEP; s++) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "markc-widget-btn";
    b.textContent = `Step ${s}`;
    b.addEventListener("click", () => {
      curStep = s;
      render();
    });
    stepBtns.push(b);
  }

  botBar.append(statusEl, ...stepBtns);
  mount.appendChild(botBar);

  let curStep = 1;

  function render() {
    svgWrap.innerHTML = buildKvSvg(curStep);
    stepBtns.forEach((b, idx) => {
      b.classList.toggle("is-active", idx + 1 === curStep);
    });
    statusEl.textContent = `输入「${TOKENS.slice(0, curStep).join("")}」→ 预测「${NEXT_TOKENS[curStep - 1]}」`;
  }

  render();
}

for (const fig of document.querySelectorAll(
  '[data-markc-widget="assets/kv-cache-widget.js"]',
)) {
  mountWidget(fig);
}
