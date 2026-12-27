// 杠杆原理：调重量与力臂，观察 F1×L1 与 F2×L2 的平衡关系
import { clamp, lever } from '../core.js';

export function mountLeverage(container) {
  let fA = 3, lA = 2, fB = 2, lB = 3;

  function render() {
    const r = lever(fA, lA, fB, lB);
    const angle = clamp((r.right - r.left) * 2.4, -18, 18);
    const scale = 38;
    const xA = 175 - lA * scale;
    const xB = 175 + lB * scale;
    container.innerHTML = `
      <div class="board-head"><h3>⚖️ 杠杆原理 · 调重量和力臂</h3><span class="badge ${r.balanced ? 'ok' : ''}">${r.balanced ? '平衡了 ✅' : '还没平衡'}</span></div>
      <div class="motion-controls">
        <label>左重量 <b>${fA}</b> kg <input type="range" id="l-fa" min="1" max="10" value="${fA}"></label>
        <label>左力臂 <b>${lA}</b> 格 <input type="range" id="l-la" min="1" max="5" value="${lA}"></label>
        <label>右重量 <b>${fB}</b> kg <input type="range" id="l-fb" min="1" max="10" value="${fB}"></label>
        <label>右力臂 <b>${lB}</b> 格 <input type="range" id="l-lb" min="1" max="5" value="${lB}"></label>
      </div>
      <svg viewBox="0 0 350 205" class="motion-svg" role="img" aria-label="杠杆平衡实验">
        <path d="M175 165 L145 205 L205 205 Z" fill="#94a3b8" stroke="#475569" stroke-width="2"/>
        <g transform="rotate(${angle} 175 160)">
          <rect x="15" y="152" width="320" height="10" rx="5" fill="#3b6ef6"/>
          ${[-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].map((i) => `<line x1="${175 + i * scale}" y1="152" x2="${175 + i * scale}" y2="162" stroke="#dbeafe" stroke-width="1.5"/>`).join('')}
          <g transform="translate(${xA}, 110)">
            <rect x="-20" y="0" width="40" height="40" rx="7" fill="#ff922b"/>
            <text x="0" y="26" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">${fA}kg</text>
            <line x1="0" y1="40" x2="0" y2="52" stroke="#1e293b" stroke-width="2"/>
          </g>
          <g transform="translate(${xB}, 110)">
            <rect x="-20" y="0" width="40" height="40" rx="7" fill="#20c997"/>
            <text x="0" y="26" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">${fB}kg</text>
            <line x1="0" y1="40" x2="0" y2="52" stroke="#1e293b" stroke-width="2"/>
          </g>
        </g>
        <text x="175" y="192" text-anchor="middle" font-size="11" fill="#475569">支点</text>
      </svg>
      <div class="board-formula">
        <p class="formula-big">左：${fA} × ${lA} = <span>${r.left}</span> &nbsp; vs &nbsp; 右：${fB} × ${lB} = <span>${r.right}</span></p>
        <p class="muted">${r.balanced ? '两边力矩相等，杠杆保持水平！' : r.left > r.right ? '左边力矩更大，左端下沉。试试把左边的砝码往支点挪近一点。' : '右边力矩更大，右端下沉。试着自己配出相等的两组数。'}</p>
      </div>
    `;
    const bind = (id, fn) => { container.querySelector(id).oninput = (e) => { fn(Number(e.target.value)); render(); }; };
    bind('#l-fa', (v) => { fA = v; }); bind('#l-la', (v) => { lA = v; });
    bind('#l-fb', (v) => { fB = v; }); bind('#l-lb', (v) => { lB = v; });
  }

  render();
  return { destroy() { container.innerHTML = ''; } };
}
