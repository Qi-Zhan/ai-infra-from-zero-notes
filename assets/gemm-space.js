// Project the same (m,n,k) domain onto each tensor's two indices.
const size = { M: 8, N: 12, K: 4 };
const tensors = { X: 'MK', W: 'KN', Y: 'MN', dX: 'MK', dW: 'KN', dY: 'MN' };
const steps = {
  Y:  ['X', 'W', 'Y'],
  dX: ['dY', 'W', 'dX'],
  dW: ['X', 'dY', 'dW'],
};

function slice(dim, cut, rank) {
  const length = size[dim] / (dim === cut ? 2 : 1);
  return [dim === cut ? rank * length : 0, length];
}

// Oblique projection: M down, N right, K toward the reader.
function prism(cut, rank) {
  const [m, h] = slice('M', cut, rank);
  const [n, w] = slice('N', cut, rank);
  const [k, d] = slice('K', cut, rank);
  const M = [0, 14], N = [14, 0], K = [12, 10];
  const dx = (rank - .5) * { M: 0, N: 32, K: 30 }[cut];
  const dy = (rank - .5) * { M: 28, N: 0, K: 25 }[cut];
  const x = 42 + 14*n + 12*k + dx, y = 46 + 14*m + 10*k + dy;

  function face(x, y, u, v, cols, rows, opacity) {
    const point = (i,j) => [x + i*u[0] + j*v[0], y + i*u[1] + j*v[1]];
    let lines = '';
    for (let i=1; i<cols; i++) lines += 'M'+point(i,0)+'L'+point(i,rows);
    for (let j=1; j<rows; j++) lines += 'M'+point(0,j)+'L'+point(cols,j);
    const outline = [point(0,0), point(cols,0), point(cols,rows), point(0,rows)].join(' ');
    return `<polygon points="${outline}" fill="var(--bg)"/>
      <polygon points="${outline}" fill="currentColor" fill-opacity="${opacity}" stroke="currentColor"/>
      <path d="${lines}" fill="none" stroke="currentColor" stroke-width=".8" opacity=".54"/>`;
  }

  return `<g class="rank${rank}">
    ${face(x,y,N,K,w,d,.14)}
    ${face(x,y,K,M,d,h,.44)}
    ${face(x+12*d,y+10*d,N,M,w,h,.27)}
  </g>`;
}

function space(cut) {
  const axes = [
    ['N', 'M26 21h249l-6 -4m6 4l-6 4', 151, 14],
    ['M', 'M15 33v136l-4 -6m4 6l4 -6', 7, 105],
    ['K', 'M229 32l59 49l-7 -1m7 1l-2 -7', 271, 49],
  ];
  // Paint the farther half first: low M and N are visible, high K faces us.
  const back = cut === 'K' ? 0 : 1;
  return prism(cut,back) + prism(cut,1-back) + axes.map(([dim,path,x,y]) =>
    `<g color="${dim === cut ? 'var(--accent)' : 'var(--muted)'}">
       <path d="${path}" fill="none" stroke="currentColor" stroke-width="${dim === cut ? 2 : 1}"/>
       <text x="${x}" y="${y}" fill="currentColor" font-weight="650">${dim}</text>
     </g>`).join('');
}

// Both rows use the original matrix coordinates. Only local entries are colored.
function matrix(name, cut, rank, cx, cy) {
  const [a,b] = tensors[name];
  const [i,h] = slice(a,cut,rank), [j,w] = slice(b,cut,rank);
  const unit = 8, width = size[b]*unit, height = size[a]*unit;
  function grid(cols, rows) {
    let path = '';
    for (let x=1; x<cols; x++) path += 'M'+x*unit+',0v'+rows*unit;
    for (let y=1; y<rows; y++) path += 'M0,'+y*unit+'h'+cols*unit;
    return path;
  }
  return `<g transform="translate(${cx-width/2} ${cy-height/2})">
    <rect width="${width}" height="${height}" fill="var(--surface)" stroke="var(--border-strong)"/>
    <path d="${grid(size[b],size[a])}" fill="none" stroke="var(--border-strong)" stroke-width=".65"/>
    <rect x="${j*unit}" y="${i*unit}" width="${w*unit}" height="${h*unit}"
          stroke="currentColor" fill="currentColor" fill-opacity=".28"/>
    <path d="${grid(w,h)}" transform="translate(${j*unit} ${i*unit})"
          fill="none" stroke="currentColor" stroke-width=".7" opacity=".65"/>
  </g>`;
}

function matrices(cut, step) {
  const names = steps[step];
  const centers = [104, 228, 352];
  const labels = names.map((name,i) => {
    const [a,b] = tensors[name];
    const layout = cut === a ? '按行切' : cut === b ? '按列切' : i === 2 ? '局部和' : '各一份';
    return `<text x="${centers[i]}" y="17" fill="var(--fg)" font-weight="600">${name}[${(a+b).toLowerCase().split('').join(',')}]</text>
      <text x="${centers[i]}" y="38" fill="var(--muted)" font-size="13">${layout}</text>`;
  });
  const rows = [0,1].map(rank => {
    const y = 87 + rank*90;
    return `<g class="rank${rank}">
      <circle cx="8" cy="${y}" r="4" fill="currentColor"/>
      <text x="35" y="${y+5}" fill="currentColor" font-size="14">GPU${rank}</text>
      ${names.map((name,i)=>matrix(name,cut,rank,centers[i],y)).join('')}
      <text x="166" y="${y+5}" fill="var(--muted)">·</text>
      <text x="290" y="${y+5}" fill="var(--muted)">→</text>
    </g>`;
  });
  return labels.join('') + rows.join('');
}

// A cut absent from the output indices produces partial sums. Otherwise
// output ownership follows that index. Compare it to the next reader's layout.
function transfer(cut, step, target) {
  const source = tensors[step].indexOf(cut);
  if (source < 0) return target === 'full' ? 'AllReduce' : 'ReduceScatter';
  if (target === 'full') return 'AllGather';
  return source === (target === 'rows' ? 0 : 1) ? '无需通信' : 'All-to-All';
}

function mount(root) {
  const buttons = (labels,key) => Object.entries(labels).map(([value,label]) =>
    `<button type="button" data-${key}="${value}">${label}</button>`).join('');
  root.classList.add('gemm-space');
  root.innerHTML = `
    <style>
      .gemm-space {container-type:inline-size; --first:var(--accent); --second:var(--warning-border)}
      .gemm-space .toolbar, .gemm-space .views {display:flex; align-items:center; justify-content:space-between; gap:12px}
      .gemm-space .toolbar {flex-wrap:wrap; margin-bottom:20px}
      .gemm-space [role=group] {display:flex; gap:2px; padding:3px; background:var(--surface); border-radius:8px}
      .gemm-space button {font:500 13px/1.55 var(--font-sans); color:var(--muted); background:transparent; border:none; border-radius:6px; padding:5px 14px; cursor:pointer}
      .gemm-space button:hover {color:var(--fg)}
      .gemm-space button[aria-pressed=true] {background:var(--surface-elevated); color:var(--accent); box-shadow:var(--shadow-subtle); font-weight:650}
      .gemm-space .views svg {font:15px var(--font-mono); text-anchor:middle; overflow:visible}
      .gemm-space .views svg:first-child {width:41%}
      .gemm-space .views svg:last-child {width:57%}
      .gemm-space .rank0 {color:var(--first)}
      .gemm-space .rank1 {color:var(--second)}
      .gemm-space:has(.rank0:hover) .rank1, .gemm-space:has(.rank1:hover) .rank0 {opacity:.32}
      .gemm-space .reader {display:flex; align-items:center; justify-content:space-between; gap:12px; border-top:1px solid var(--border); margin-top:14px; padding-top:14px; font-size:14px}
      .gemm-space .choice {display:flex; align-items:center; flex-wrap:wrap; gap:12px}
      .gemm-space .reader svg {width:182px; flex:none; margin:0; font:14px var(--font-mono); text-anchor:middle}
      .gemm-space [role=status] {margin-top:9px; color:var(--fg-secondary); line-height:1.65}
      .gemm-space [role=status] b {color:var(--accent); margin-right:10px}
      @media(prefers-reduced-motion:no-preference) {
        .gemm-space .rank0,.gemm-space .rank1 {transition:opacity .18s}
      }
      @container(max-width:620px) {
        .gemm-space .views, .gemm-space .toolbar, .gemm-space .reader, .gemm-space .choice {flex-direction:column}
        .gemm-space .reader {text-align:center}
        .gemm-space .views svg:first-child {width:min(85%,265px)}
        .gemm-space .views svg:last-child {width:min(100%,414px)}
        .gemm-space button {padding:5px 11px}
      }
    </style>
    <div class="toolbar">
      <div role="group" aria-label="切分维度">${buttons({M:'切 M',N:'切 N',K:'切 K'},'cut')}</div>
      <div role="group" aria-label="计算阶段">${buttons({Y:'前向 Y',dX:'反向 dX',dW:'反向 dW'},'step')}</div>
    </div>
    <div class="views">
      <svg viewBox="0 0 300 222" role="img"></svg>
      <svg viewBox="0 0 410 222" role="img"></svg>
    </div>
    <div class="reader">
      <div>
        <div class="choice">
          <span></span>
          <div role="group" aria-label="下一步所需的输出布局">${buttons({full:'各一份',rows:'按行切',cols:'按列切'},'target')}</div>
        </div>
        <div role="status"><b></b><span></span></div>
      </div>
      <svg viewBox="0 0 224 92" role="img"></svg>
    </div>`;
  const [cube, projections, result] = root.querySelectorAll('svg');
  let cut = 'M', step = 'Y', target = 'rows';
  function render() {
    root.querySelectorAll('button').forEach(btn =>
      btn.setAttribute('aria-pressed', btn.dataset.cut === cut || btn.dataset.step === step || btn.dataset.target === target));
    if (cube.dataset.cut !== cut) {
      cube.dataset.cut = cut;
      cube.innerHTML = space(cut);
      cube.setAttribute('aria-label', `沿 ${cut} 轴切成两半，GPU 0 负责前半，GPU 1 负责后半`);
    }
    projections.innerHTML = matrices(cut,step);
    projections.setAttribute('aria-label', projections.textContent.trim().replace(/\s+/g,' '));
    const [row, col] = tensors[step];
    const split = {full:null, rows:row, cols:col}[target];
    const op = transfer(cut, step, target);
    const reason = {
      '无需通信': '本地分片正好就是下一步需要的部分。',
      'AllGather': '拼起两张卡的分片，每张卡都拿到完整结果。',
      'All-to-All': '交换部分数据，换一个方向分片。',
      'AllReduce': '合并局部和，两张卡都拿到完整结果。',
      'ReduceScatter': '合并局部和，每张卡只取自己负责的部分。',
    };
    root.querySelector('.choice span').textContent = `下一步需要的 ${step}`;
    root.querySelector('[role=status] b').textContent = op;
    root.querySelector('[role=status] span').textContent = reason[op];
    result.setAttribute('aria-label', `${step}：${split ? '沿 ' + split + ' 分片' : '每卡一份完整副本'}`);
    result.innerHTML = [0,1].map(rank => {
      const x = 56 + rank*112;
      return `<g class="rank${rank}">${matrix(step, split, rank, x, 34)}
        <text x="${x}" y="85" fill="currentColor">GPU${rank}</text></g>`;
    }).join('');
  }
  root.addEventListener('click',e => {
    const button = e.target.closest('button');
    if (!button) return;
    cut = button.dataset.cut || cut;
    step = button.dataset.step || step;
    target = button.dataset.target || target;
    render();
  });
  render();
}

document.querySelectorAll('[data-markc-widget="assets/gemm-space.js"] .markc-widget-mount').forEach(mount);
