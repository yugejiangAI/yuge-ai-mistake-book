// 分数披萨：亲手切分两个一样大的披萨，演示通分 1/2 + 1/3 = 3/6 + 2/6 = 5/6
import { addFractions, formatFraction, gcd } from '../core.js';

const PRESETS = ['1/2 + 1/3', '1/3 + 1/6', '2/3 + 1/4', '3/5 + 1/4'];

function sector(cx, cy, r, startDeg, endDeg) {
  const s = ((startDeg - 90) * Math.PI) / 180;
  const e = ((endDeg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(s);
  const y1 = cy + r * Math.sin(s);
  const x2 = cx + r * Math.cos(e);
  const y2 = cy + r * Math.sin(e);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

function pizzaSvg(cx, cy, r, totalSlices, filledSlices, label) {
  let parts = `<circle cx="${cx}" cy="${cy}" r="${r + 7}" fill="#f4e2c8"/>`;
  const step = 360 / totalSlices;
  for (let i = 0; i < totalSlices; i++) {
    const fill = i < filledSlices ? (i % 2 ? '#ffc98a' : '#ffb877') : '#fff7ec';
    parts += `<path d="${sector(cx, cy, r, i * step, (i + 1) * step)}" fill="${fill}" stroke="#c97b2c" stroke-width="1.6"/>`;
  }
  parts += `<circle cx="${cx}" cy="${cy}" r="5" fill="#e6772e"/>`;
  parts += `<text x="${cx}" y="${cy + r + 30}" text-anchor="middle" font-size="13" font-weight="700" fill="#4a3b2c">${label}</text>`;
  return parts;
}

export function mountPizza(container, options = {}) {
  let expr = options.question?.match(/(\d+\/\d+)\s*\+\s*(\d+\/\d+)/)?.slice(1, 3).join(' + ') || PRESETS[0];
  let phase = 0; // 0 原始切分 / 1 通分成同大小 / 2 合并
  let extraCuts = 0;

  function render() {
    const parts = expr.split(' + ');
    const fa = parts[0] ? (() => { const [n, d] = parts[0].split('/').map(Number); return { n, d }; })() : { n: 1, d: 2 };
    const fb = parts[1] ? (() => { const [n, d] = parts[1].split('/').map(Number); return { n, d }; })() : { n: 1, d: 3 };
    const calc = addFractions(fa, fb);
    if (!calc) return;
    const common = calc.commonDenom;
    const showCommon = phase >= 1;
    const d1 = showCommon ? common : fa.d;
    const d2 = showCommon ? common : fb.d;
    const c1 = showCommon ? calc.partsA : fa.n;
    const c2 = showCommon ? calc.partsB : fb.n;
    const result = calc.result;
    const g = gcd(calc.n, common);

    container.innerHTML = `
      <div class="board-head">
        <h3>🍕 分数披萨 · 亲手切一切</h3>
        <select class="board-select" id="pizza-preset" aria-label="选择算式">
          ${PRESETS.map((p) => `<option value="${p}" ${p === expr ? 'selected' : ''}>${p}</option>`).join('')}
        </select>
      </div>
      <div class="board-steps">
        <button class="chip ${phase === 0 ? 'active' : ''}" data-phase="0">① 原始切分</button>
        <button class="chip ${phase === 1 ? 'active' : ''}" data-phase="1">② 切成同样大（通分）</button>
        <button class="chip ${phase === 2 ? 'active' : ''}" data-phase="2">③ 合并数小块</button>
      </div>
      <div class="pizza-stage">
        <svg viewBox="0 0 520 232" class="pizza-svg" role="img" aria-label="两个披萨的分数切分图">
          ${pizzaSvg(132, 102, 76, Math.min(d1 + extraCuts, 60), Math.min(c1, Math.min(d1 + extraCuts, 60)), `${fa.n}/${fa.d} = ${showCommon ? `${c1}/${common}` : `${fa.n} 块`}`)}
          <text x="260" y="108" text-anchor="middle" font-size="30" font-weight="800" fill="#24a89c">+</text>
          ${pizzaSvg(388, 102, 76, Math.min(d2 + extraCuts, 60), Math.min(c2, Math.min(d2 + extraCuts, 60)), `${fb.n}/${fb.d} = ${showCommon ? `${c2}/${common}` : `${fb.n} 块`}`)}
        </svg>
      </div>
      <div class="board-formula">
        ${phase === 0 ? `
          <p>一个披萨切成 <b>${fa.d}</b> 块，另一个切成 <b>${fb.d}</b> 块。<b>每一块的大小一样吗？</b></p>
          <p class="muted">${fa.d} 和 ${fb.d} 的最小公倍数是 <b>${common}</b>。点第 ② 步把两个披萨都切成 ${common} 块。</p>
        ` : ''}
        ${phase === 1 ? `
          <p>现在每个披萨都切成 <b>${common}</b> 块，每一小块都是 <b>1/${common}</b>！</p>
          <p>${fa.n}/${fa.d} 变成 <b>${c1}/${common}</b>（${c1} 小块），${fb.n}/${fb.d} 变成 <b>${c2}/${common}</b>（${c2} 小块）。</p>
          <p class="muted">把分母变成一样大的过程，就叫做 <b>通分</b>。</p>
        ` : ''}
        ${phase === 2 ? `
          <p class="formula-big">${c1}/${common} + ${c2}/${common} = <span>${calc.n}/${common}</span>${g > 1 ? ` = <span>${formatFraction(result)}</span>` : ''}</p>
          <p class="muted">${calc.n} 小块 × 每块 1/${common} = ${formatFraction(result)}。通分后再把分子相加，分母不变！</p>
        ` : ''}
      </div>
      <div class="board-actions">
        <button class="btn ghost" id="pizza-more-cut">再切细一点</button>
        <button class="btn primary" id="pizza-next">${phase < 2 ? '下一步 →' : '换一道题 ↻'}</button>
      </div>
    `;

    container.querySelector('#pizza-preset').onchange = (e) => { expr = e.target.value; phase = 0; extraCuts = 0; render(); };
    container.querySelectorAll('[data-phase]').forEach((b) => { b.onclick = () => { phase = Number(b.dataset.phase); render(); }; });
    container.querySelector('#pizza-next').onclick = () => {
      if (phase < 2) phase++;
      else { phase = 0; extraCuts = 0; const i = PRESETS.indexOf(expr); expr = PRESETS[(i + 1) % PRESETS.length]; }
      render();
    };
    container.querySelector('#pizza-more-cut').onclick = () => { extraCuts = Math.min(extraCuts + 2, 12); render(); };
  }

  render();
  return { destroy() { container.innerHTML = ''; } };
}
