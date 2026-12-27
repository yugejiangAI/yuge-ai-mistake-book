// 行程实验：调节速度、距离与时间，观察两车相遇过程
import { clamp, meeting } from '../core.js';

export function mountMotion(container) {
  let distance = 240;
  let speedA = 60;
  let speedB = 40;
  let elapsed = 0;
  let playing = false;
  let raf = null;
  let lastTs = 0;

  function destroy() {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    container.innerHTML = '';
  }

  function dynamicHtml() {
    const m = meeting(distance, speedA, speedB);
    const meetTime = m?.time ?? 0;
    const posA = clamp(speedA * elapsed, 0, distance);
    const posB = clamp(distance - speedB * elapsed, 0, distance);
    const met = elapsed >= meetTime;
    const xA = 40 + (posA / distance) * 440;
    const xB = 40 + (posB / distance) * 440;
    const xMeet = 40 + ((m?.fromA || 0) / distance) * 440;
    return `
      <svg viewBox="0 0 520 145" class="motion-svg" role="img" aria-label="两车相向而行示意图">
        <line x1="40" y1="86" x2="480" y2="86" stroke="#9aa9c2" stroke-width="6" stroke-linecap="round"/>
        <line x1="40" y1="104" x2="480" y2="104" stroke="#d4dceb" stroke-width="2" stroke-dasharray="6 6"/>
        <text x="40" y="130" font-size="11" fill="#64748b">甲地 0 km</text>
        <text x="480" y="130" text-anchor="end" font-size="11" fill="#64748b">乙地 ${distance} km</text>
        ${met ? `<line x1="${xMeet}" y1="42" x2="${xMeet}" y2="112" stroke="#22b07d" stroke-width="2" stroke-dasharray="4 3"/><text x="${xMeet}" y="34" text-anchor="middle" font-size="11" font-weight="700" fill="#0ca678">相遇点 ${m.fromA.toFixed(1)} km</text>` : ''}
        <g transform="translate(${xA - 22}, 56)">
          <rect x="0" y="0" width="44" height="24" rx="6" fill="#24a89c"/>
          <text x="22" y="16" text-anchor="middle" font-size="11" fill="#fff" font-weight="700">甲</text>
          <circle cx="10" cy="26" r="5" fill="#1e293b"/><circle cx="34" cy="26" r="5" fill="#1e293b"/>
        </g>
        <g transform="translate(${xB - 22}, 56)">
          <rect x="0" y="0" width="44" height="24" rx="6" fill="#ffad6b"/>
          <text x="22" y="16" text-anchor="middle" font-size="11" fill="#fff" font-weight="700">乙</text>
          <circle cx="10" cy="26" r="5" fill="#1e293b"/><circle cx="34" cy="26" r="5" fill="#1e293b"/>
        </g>
      </svg>
      <div class="board-formula">
        <p class="formula-big">相遇时间 = ${distance} ÷ (${speedA} + ${speedB}) = <span>${meetTime.toFixed(2)} 小时</span></p>
        <p class="muted">相遇点距甲地 ${m.fromA.toFixed(1)} km，距乙地 ${m.fromB.toFixed(1)} km；两车速度相加，就是距离每小时缩短的量。</p>
      </div>
    `;
  }

  function update() {
    const m = meeting(distance, speedA, speedB);
    const meetTime = m ? m.time : 1;
    const maxT = (meetTime * 1.4).toFixed(1);
    container.querySelector('#m-dist-val').textContent = distance;
    container.querySelector('#m-va-val').textContent = speedA;
    container.querySelector('#m-vb-val').textContent = speedB;
    container.querySelector('#m-time-val').textContent = elapsed.toFixed(1);
    const timeSlider = container.querySelector('#m-time');
    timeSlider.max = maxT;
    if (Number(timeSlider.value) > Number(maxT)) timeSlider.value = maxT;
    else timeSlider.value = Math.min(elapsed, Number(maxT)).toFixed(1);
    container.querySelector('#m-badge').textContent = elapsed >= meetTime ? '已经相遇 ✅' : '相向而行中';
    container.querySelector('#m-badge').className = `badge ${elapsed >= meetTime ? 'ok' : ''}`;
    container.querySelector('#m-play').textContent = playing ? '⏸ 暂停' : '▶ 播放';
    container.querySelector('#m-dynamic').innerHTML = dynamicHtml();
  }

  function tick(ts) {
    if (!playing) return;
    if (!lastTs) lastTs = ts;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;
    const m = meeting(distance, speedA, speedB);
    const maxE = m.time * 1.4;
    elapsed = Math.min(elapsed + dt * 0.12, maxE);
    if (elapsed >= maxE) playing = false;
    update();
    if (playing) raf = requestAnimationFrame(tick);
  }

  container.innerHTML = `
    <div class="board-head"><h3>🚗 行程实验 · 让两辆车跑起来</h3><span class="badge" id="m-badge">相向而行中</span></div>
    <div class="motion-controls">
      <label>总距离 <b id="m-dist-val"></b> km <input type="range" id="m-dist" min="60" max="600" step="20" value="${distance}"></label>
      <label>甲车速度 <b id="m-va-val"></b> km/h <input type="range" id="m-va" min="20" max="120" step="10" value="${speedA}"></label>
      <label>乙车速度 <b id="m-vb-val"></b> km/h <input type="range" id="m-vb" min="20" max="120" step="10" value="${speedB}"></label>
      <label>已行驶 <b id="m-time-val"></b> h <input type="range" id="m-time" min="0" max="6" step="0.1" value="0"></label>
    </div>
    <div id="m-dynamic"></div>
    <div class="board-actions">
      <button class="btn primary" id="m-play">▶ 播放</button>
      <button class="btn ghost" id="m-reset">↺ 重置</button>
      <button class="btn ghost" id="m-meet">跳到相遇时刻</button>
    </div>
  `;

  container.querySelector('#m-dist').oninput = (e) => { distance = Number(e.target.value); elapsed = 0; playing = false; update(); };
  container.querySelector('#m-va').oninput = (e) => { speedA = Number(e.target.value); elapsed = 0; playing = false; update(); };
  container.querySelector('#m-vb').oninput = (e) => { speedB = Number(e.target.value); elapsed = 0; playing = false; update(); };
  container.querySelector('#m-time').oninput = (e) => { playing = false; elapsed = Number(e.target.value); update(); };
  container.querySelector('#m-play').onclick = () => {
    playing = !playing;
    lastTs = 0;
    if (playing) {
      if (elapsed >= meeting(distance, speedA, speedB).time * 1.4) elapsed = 0;
      raf = requestAnimationFrame(tick);
    }
    update();
  };
  container.querySelector('#m-reset').onclick = () => { playing = false; elapsed = 0; update(); };
  container.querySelector('#m-meet').onclick = () => { playing = false; elapsed = meeting(distance, speedA, speedB).time; update(); };

  update();
  return { destroy };
}
