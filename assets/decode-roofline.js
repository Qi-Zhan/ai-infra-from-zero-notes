// BF16 Qwen3-8B, one token per request, no prefix sharing.
// Regenerate the Raw fallback with: node assets/decode-roofline.js > assets/decode-roofline.svg
const weights = 2 * 7_568_097_280; // Linear layers including LM Head
const model = 2 * 8_190_735_360;   // All weights resident, including Embedding
const kvBytes = 2 * 36 * 8 * 128 * 2;
const bandwidth = 2e12;
const capacity = 80 * 2 ** 30;
const maxB = 128;
const initialB = 32;
const initialS = 4096;
const fmt = n => Math.round(n).toLocaleString("en-US");
const gb = n => (n / 1e9).toFixed(2) + " GB";

function estimate(b, s) {
  const kv = b * s * kvBytes;
  const total = weights + kv;
  const seconds = total / bandwidth;
  return { kv, total, ms: seconds * 1000, rate: b / seconds };
}

function draw(b, s, width) {
  const { kv, total, ms, rate } = estimate(b, s);
  const limit = Math.floor((capacity - model) / (s * kvBytes));
  const narrow = width < 520;
  const left = narrow ? 51 : 60, right = width - 18;
  const top = 150, bottom = narrow ? 314 : 346;
  const peak = estimate(maxB, s).rate;
  const unit = 10 ** Math.floor(Math.log10(peak / 4));
  const tick = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(n => n * unit * 4 >= peak) * unit;
  const x = i => left + (right - left) * i / maxB;
  const y = v => bottom - (bottom - top) * v / (4 * tick);
  const accent = "var(--accent, #1a4b9c)";
  const orange = "var(--warning-border, #b45309)";
  const teal = "var(--tip-border, #0f766e)";
  const muted = "var(--muted, #686e78)";
  const border = "var(--border, #e2ded5)";
  const fg = "var(--fg, #1b2028)";
  const label = (px, py, text, color = muted, anchor = "start", size = 12, weight = 450) =>
    `<text x="${px}" y="${py}" fill="${color}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}">${text}</text>`;
  const bar = width - 16;
  const split = bar * weights / total;
  const summary = `B = ${b}，S = ${fmt(s)}，每步读取权重 ${gb(weights)}、KV ${gb(kv)}，合计 ${gb(total)}。延迟下界 ${ms.toFixed(2)} ms，吞吐上限 ${fmt(rate)} tok/s。`;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${bottom+70}" role="img"
    aria-label="${summary}${b > limit ? "已超出单卡容量" : ""}" font-family="system-ui, sans-serif">
    ${label(8, 17, "权重 " + gb(weights), accent, "start", 13, 600)}
    ${label(width-8, 17, "KV " + gb(kv), orange, "end", 13, 600)}
    <rect x="8" y="28" width="${split}" height="9" fill="${accent}" />
    <rect x="${8+split}" y="28" width="${bar-split}" height="9" fill="${orange}" />`;
  const metrics = [
    ["每步读取", gb(total)],
    ["延迟下界", ms.toFixed(2) + " ms"],
    ["吞吐上限", fmt(rate) + " tok/s"],
  ];
  metrics.forEach(([name, value], i) => {
    const cx = width * (i + .5) / 3;
    svg += label(cx, 65, name, muted, "middle") +
      label(cx, 91, value, i === 2 ? teal : fg, "middle", narrow ? 14 : 20, 650);
  });

  svg += label(8, 129, "总吞吐上限（tok/s）", fg, "start", 13, 600);
  if (limit < maxB) {
    svg += `<rect x="${x(limit)}" y="${top}" width="${right-x(limit)}" height="${bottom-top}" fill="${muted}" opacity=".08"/>`;
    svg += label(width-8, 129, "虚线超出 80 GiB", muted, "end", 11);
  }
  for (let j = 0; j <= 4; j++) {
    const py = y(j*tick);
    svg += `<path d="M${left} ${py}H${right}" stroke="${border}"/>`;
    svg += label(left-7, py+4, fmt(j*tick), muted, "end", 11);
  }
  for (let i = 0; i <= maxB; i += narrow ? 32 : 16) {
    svg += label(x(i), bottom+20, i, muted, "middle", 11);
  }
  const points = Array.from({length:maxB+1}, (_, i) =>
    x(i).toFixed(2) + "," + y(estimate(i,s).rate).toFixed(2));
  svg += `<polyline points="${points.slice(0,limit+1).join(" ")}" fill="none" stroke="${teal}" stroke-width="2.5"/>`;
  if (limit < maxB) {
    svg += `<polyline points="${points.slice(limit).join(" ")}" fill="none" stroke="${muted}" stroke-width="2" stroke-dasharray="5 4"/>`;
  }
  const ink = b > limit ? orange : teal;
  svg += `<path d="M${x(b)} ${bottom}V${y(rate)}" stroke="${ink}" stroke-dasharray="3 3"/>
    <circle cx="${x(b)}" cy="${y(rate)}" r="5" fill="${ink}" stroke="var(--bg, white)" stroke-width="2"/>`;
  // Leave room above the rising curve even when the point is near the y axis or top edge.
  const onLeft = x(b) - left > 54;
  const below = (!onLeft && y(rate) < bottom - 24) || y(rate) < top + 20;
  const labelX = x(b) + (onLeft ? -8 : 8);
  svg += label(labelX, y(rate) + (below ? 17 : -11),
    "B = "+b, ink, onLeft ? "end" : "start", 12, 650);
  svg += label(width/2, bottom+42, "并发请求数 B  ·  S = " + fmt(s), muted, "middle");
  const status = b > limit ? "超出容量，仅作理论外推" : "仅计模型权重与有效 KV";
  svg += label(width/2, bottom+64,
    `${status} · ${((model+kv)/2**30).toFixed(1)} / 80 GiB`,
    b > limit ? orange : muted, "middle", 12);
  return svg + "</svg>";
}

function mount(root) {
  root.classList.add("decode-roofline");
  root.innerHTML = `
    <style>
      .decode-roofline { font-size:14px; font-variant-numeric:tabular-nums; }
      .decode-roofline .controls { display:flex; flex-wrap:wrap; gap:14px 36px; margin:0 8px 20px; }
      .decode-roofline label { display:grid; grid-template-columns:1fr auto; flex:1 1 220px; align-items:center; }
      .decode-roofline output { color:var(--accent); font-weight:650; }
      .decode-roofline input { grid-column:1/-1; width:100%; margin:0; height:28px; cursor:pointer; accent-color:var(--accent); }
      .decode-roofline .setting { display:flex; justify-content:space-between; align-items:center; margin:0 8px 12px; color:var(--muted); font-size:12px; }
    </style>
    <div class="setting"><span>Qwen3-8B · BF16 · 2 TB/s</span><button type="button" class="markc-widget-btn">重置</button></div>
    <div class="controls">
      <label>并发请求数 B<output></output><input type="range" min="1" max="${maxB}" value="${initialB}"></label>
      <label>上下文长度 S<output></output><input type="range" min="256" max="32768" step="256" value="${initialS}"></label>
    </div>
    <div class="plot"></div>`;
  const [batch, seq] = root.querySelectorAll("input");
  const [bText, sText] = root.querySelectorAll("output");
  const plot = root.querySelector(".plot");
  function render() {
    const b = batch.valueAsNumber, s = seq.valueAsNumber;
    bText.value = fmt(b);
    sText.value = fmt(s);
    plot.innerHTML = draw(b, s, Math.max(320, root.clientWidth));
  }
  root.addEventListener("input", render);
  root.querySelector("button").addEventListener("click", () => {
    batch.value = batch.defaultValue;
    seq.value = seq.defaultValue;
    render();
  });
  new ResizeObserver(render).observe(root);
  render();
}

if (typeof document === "undefined") {
  console.log(draw(initialB, initialS, 720));
} else {
  for (const root of document.querySelectorAll('[data-markc-widget="assets/decode-roofline.js"] .markc-widget-mount')) {
    mount(root);
  }
}

