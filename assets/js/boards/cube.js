// 立体几何：可旋转、展开、折叠的立方体，理解相邻面与相对面

const VERTICES = [
  [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
  [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
];

const FACES = [
  { name: '前', idx: [4, 5, 6, 7], color: '#4d7cff' },
  { name: '后', idx: [1, 0, 3, 2], color: '#8267eb' },
  { name: '左', idx: [0, 4, 7, 3], color: '#ff9f43' },
  { name: '右', idx: [5, 1, 2, 6], color: '#ff6b8b' },
  { name: '上', idx: [7, 6, 2, 3], color: '#20c997' },
  { name: '下', idx: [0, 1, 5, 4], color: '#f7b731' },
];

const OPPOSITE = { 前: '后', 后: '前', 左: '右', 右: '左', 上: '下', 下: '上' };

const NET_LAYOUT = [
  { name: '上', x: 90, y: 20 },
  { name: '左', x: 20, y: 90 },
  { name: '前', x: 90, y: 90 },
  { name: '右', x: 160, y: 90 },
  { name: '后', x: 230, y: 90 },
  { name: '下', x: 90, y: 160 },
];

function rotate([x, y, z], ax, ay) {
  const cy = Math.cos(ay), sy = Math.sin(ay);
  let x1 = x * cy + z * sy;
  let z1 = -x * sy + z * cy;
  const cx = Math.cos(ax), sx = Math.sin(ax);
  let y1 = y * cx - z1 * sx;
  let z2 = y * sx + z1 * cx;
  return [x1, y1, z2];
}

function project([x, y, z]) {
  const s = 4.6 / (4.6 - z);
  return [175 + x * 58 * s, 118 - y * 58 * s, z];
}

function cubeSvg(ax, ay, highlight) {
  const pts = VERTICES.map((v) => project(rotate(v, ax, ay)));
  const faces = FACES.map((f) => {
    const poly = f.idx.map((i) => pts[i]);
    const avgZ = poly.reduce((acc, p) => acc + p[2], 0) / 4;
    const cx = poly.reduce((acc, p) => acc + p[0], 0) / 4;
    const cy = poly.reduce((acc, p) => acc + p[1], 0) / 4;
    return { ...f, poly, avgZ, cx, cy };
  }).sort((a, b) => a.avgZ - b.avgZ);
  return `<svg viewBox="0 0 350 236" class="cube-svg" role="img" aria-label="可旋转的立方体">
    ${faces.map((f) => `
      <polygon points="${f.poly.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')}"
        fill="${f.color}" fill-opacity="${highlight && (highlight === f.name || highlight === OPPOSITE[f.name]) ? 0.95 : 0.78}"
        stroke="${highlight && highlight === f.name ? '#ffffff' : '#1e293b'}" stroke-width="${highlight && highlight === f.name ? 3 : 1.6}"
        data-face="${f.name}" class="cube-face"/>
      <text x="${f.cx.toFixed(1)}" y="${(f.cy + 5).toFixed(1)}" text-anchor="middle" font-size="14" font-weight="800" fill="#fff" pointer-events="none">${f.name}</text>
    `).join('')}
  </svg>`;
}

function netSvg(highlight) {
  return `<svg viewBox="0 0 320 246" class="cube-svg" role="img" aria-label="立方体展开图">
    ${NET_LAYOUT.map((n) => {
      const isPair = highlight && (n.name === highlight || n.name === OPPOSITE[highlight]);
      const face = FACES.find((f) => f.name === n.name);
      return `<g data-face="${n.name}" class="cube-face" style="cursor:pointer">
        <rect x="${n.x}" y="${n.y}" width="62" height="62" rx="8" fill="${face.color}" fill-opacity="${isPair ? 1 : 0.72}"
          stroke="${isPair ? '#1e293b' : '#ffffff'}" stroke-width="${isPair ? 3 : 2}"/>
        <text x="${n.x + 31}" y="${n.y + 36}" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">${n.name}</text>
      </g>`;
    }).join('')}
    <text x="160" y="238" text-anchor="middle" font-size="11" fill="#64748b">展开图中，相对的两个面中间总隔着一个面</text>
  </svg>`;
}

export function mountCube(container) {
  let ax = 0.42;
  let ay = 0.65;
  let mode = 'solid'; // solid | net
  let dragging = false;
  let lastX = 0, lastY = 0;
  let quizFace = '前';
  let feedback = '';

  function render() {
    const faceColor = FACES.find((f) => f.name === quizFace).color;
    container.innerHTML = `
      <div class="board-head">
        <h3>🧊 立体几何 · 转一转、拆一拆</h3>
        <div class="segmented">
          <button class="${mode === 'solid' ? 'active' : ''}" id="cube-solid">立体</button>
          <button class="${mode === 'net' ? 'active' : ''}" id="cube-net">展开图</button>
        </div>
      </div>
      <div class="cube-stage ${mode === 'net' ? 'folding' : ''}" id="cube-stage">
        ${mode === 'solid' ? cubeSvg(ax, ay, quizFace) : netSvg(quizFace)}
      </div>
      <div class="board-formula">
        <p>小测验：与「<b style="color:${faceColor}">${quizFace}面</b>」相对的是哪个面？<span class="muted">（点选上面的面作答）</span></p>
        <p class="${feedback.includes('答对') ? 'ok-text' : 'muted'}">${feedback || '拖动立体可旋转；点「展开图」看清六个面的位置关系。'}</p>
      </div>
      <div class="board-actions">
        <button class="btn ghost" id="cube-rot-l">↶ 左转</button>
        <button class="btn ghost" id="cube-rot-r">↷ 右转</button>
        <button class="btn ghost" id="cube-toggle">${mode === 'solid' ? '📐 展开立方体' : '📦 折叠回立体'}</button>
        <button class="btn primary" id="cube-quiz">换一题</button>
      </div>
    `;

    container.querySelectorAll('.cube-face').forEach((el) => {
      el.onclick = () => {
        const picked = el.dataset.face;
        if (OPPOSITE[quizFace] === picked) {
          feedback = `答对啦！「${quizFace}」与「${picked}」是相对的面，永远不会相邻。`;
        } else {
          feedback = `「${picked}」和「${quizFace}」是相邻面哦，再找找中间隔着一个面的那个面。`;
        }
        render();
      };
    });
    container.querySelector('#cube-solid').onclick = () => { mode = 'solid'; feedback = ''; render(); };
    container.querySelector('#cube-net').onclick = () => { mode = 'net'; feedback = ''; render(); };
    container.querySelector('#cube-toggle').onclick = () => { mode = mode === 'solid' ? 'net' : 'solid'; feedback = ''; render(); };
    container.querySelector('#cube-rot-l').onclick = () => { ay -= 0.4; render(); };
    container.querySelector('#cube-rot-r').onclick = () => { ay += 0.4; render(); };
    container.querySelector('#cube-quiz').onclick = () => {
      const names = Object.keys(OPPOSITE).filter((n) => n !== quizFace);
      quizFace = names[Math.floor(Math.random() * names.length)];
      feedback = '';
      render();
    };

    const stage = container.querySelector('#cube-stage');
    if (mode === 'solid') {
      stage.style.cursor = 'grab';
      stage.onpointerdown = (e) => { dragging = true; lastX = e.clientX; lastY = e.clientY; stage.setPointerCapture(e.pointerId); };
      stage.onpointermove = (e) => {
        if (!dragging) return;
        ay += (e.clientX - lastX) * 0.012;
        ax = Math.max(-1.2, Math.min(1.2, ax + (e.clientY - lastY) * 0.012));
        lastX = e.clientX; lastY = e.clientY;
        stage.innerHTML = cubeSvg(ax, ay, quizFace);
        stage.querySelectorAll('.cube-face').forEach((el) => {
          el.onclick = () => {
            const picked = el.dataset.face;
            feedback = OPPOSITE[quizFace] === picked
              ? `答对啦！「${quizFace}」与「${picked}」是相对的面。`
              : `「${picked}」和「${quizFace}」是相邻面哦。`;
            render();
          };
        });
      };
      stage.onpointerup = () => { dragging = false; };
    }
  }

  render();
  return { destroy() { container.innerHTML = ''; } };
}
