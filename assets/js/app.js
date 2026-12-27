// 裕哥AI错题本 · 主入口
import { Store } from './store.js';
import { DEMO_SCAN } from './seed.js';
import { escapeHtml, todayISO } from './core.js';
import { buildStudentProfile, groupByKnowledge, inferCause, relatedHistory, weakPoints } from './analysis.js';
import { compressImage, recognizeImage } from './ocr.js';
import { createTeacher, testConnection } from './ai-teacher.js';
import { checkAnswer, generatePractice } from './practice.js';
import { dueMistakes, reviewStats, upcomingMistakes } from './review.js';
import { BOARD_META, mountBoard } from './boards/index.js';

const esc = escapeHtml;
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const store = new Store();

const state = {
  tab: 'mistakes',
  selectedMistakeId: store.mistakes[0]?.id || null,
  teacherMistakeId: store.mistakes[0]?.id || null,
  teacherSession: null,
  teacherBusy: false,
  board: 'pizza',
  practice: null,
  filter: { q: '', subject: '', point: '' },
  scan: null,
};

const teacher = createTeacher(store, {
  onBoard(key) {
    state.board = BOARD_META[key] ? key : 'pizza';
    if (state.tab === 'teacher') renderBoardOnly();
  },
  onPractice() {
    // 老师引导结束后不自动跳转，由学生点击「完成辅导，去做变式题」
  },
});

/* ---------- 通用 UI ---------- */
function toast(text, type = '') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = text;
  $('#toast-root').append(el);
  setTimeout(() => el.remove(), 4200);
}

function openModal(html) {
  $('#modal-root').innerHTML = `<div class="modal-backdrop" id="modal-backdrop"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
  $('#modal-backdrop').onclick = (e) => { if (e.target.id === 'modal-backdrop') closeModal(); };
  $$('[data-close-modal]').forEach((b) => { b.onclick = closeModal; });
}

function closeModal() { $('#modal-root').innerHTML = ''; }

function navigate(tab) {
  state.tab = tab;
  if (location.hash !== `#${tab}`) location.hash = tab;
  $$('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  render();
}

function render() {
  const views = {
    mistakes: renderMistakes,
    teacher: renderTeacher,
    practice: renderPractice,
    review: renderReview,
    knowledge: renderKnowledge,
  };
  (views[state.tab] || renderMistakes)();
}

/* ---------- 01/02 错题本 ---------- */
function renderMistakes() {
  const subjects = [...new Set(store.mistakes.map((m) => m.subject))];
  const points = [...new Set(store.mistakes.flatMap((m) => m.knowledgePoints || []))];
  const q = state.filter.q.trim().toLowerCase();
  const list = store.mistakes.filter((m) => {
    if (state.filter.subject && m.subject !== state.filter.subject) return false;
    if (state.filter.point && !(m.knowledgePoints || []).includes(state.filter.point)) return false;
    if (!q) return true;
    return [m.question, m.studentAnswer, m.correctAnswer, m.chapter, m.solution, (m.knowledgePoints || []).join(' ')]
      .join(' ').toLowerCase().includes(q);
  });

  $('#view').innerHTML = `
    <div class="page-head">
      <div><h1>📚 智能错题本</h1><p>拍照录题、自动核对、按知识点归类，孩子自己的学习空间</p></div>
      <span class="badge info">共 ${store.mistakes.length} 道错题</span>
    </div>
    <div class="upload-row">
      <div class="upload-zone" id="upload-zone" role="button" tabindex="0">
        <div class="icon">📷</div>
        <strong>把错题照片或试卷截图拖进来</strong>
        <div class="muted">支持 JPG / PNG / WebP · 配置视觉模型后自动识别题目、原答案、判对错与解题过程</div>
        <input type="file" id="photo-input" accept="image/*" hidden>
      </div>
      <div class="card upload-actions">
        <button class="btn primary" id="btn-demo-scan">✨ 载入示例试卷（4 题，3 错 1 对）</button>
        <button class="btn ghost" id="btn-manual">✍️ 手动录入一道错题</button>
        <div class="muted">提示：拍照自动识别需在「设置 · AI 老师」中填写支持图片的视觉模型；未配置时可手动核对录入，所有数据只存在本机浏览器。</div>
      </div>
    </div>
    <div id="scan-slot">${state.scan ? scanPanelHtml(state.scan) : ''}</div>
    <div class="filter-bar">
      <input type="text" id="f-q" placeholder="搜索题目、答案、章节或知识点…" value="${esc(state.filter.q)}">
      <select id="f-subject"><option value="">全部学科</option>${subjects.map((s) => `<option ${s === state.filter.subject ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
      <select id="f-point"><option value="">全部知识点</option>${points.map((p) => `<option ${p === state.filter.point ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
      <button class="btn ghost sm" id="f-clear">清除筛选</button>
    </div>
    <div class="mistake-grid" id="mistake-grid">
      ${list.length ? list.map(mistakeCardHtml).join('') : '<div class="card empty">没有匹配的错题，换一个筛选条件，或拍张照片录一道吧～</div>'}
    </div>
  `;

  const zone = $('#upload-zone');
  const input = $('#photo-input');
  zone.onclick = () => input.click();
  input.onchange = () => input.files?.[0] && handlePhoto(input.files[0]);
  zone.ondragover = (e) => { e.preventDefault(); zone.classList.add('drop-active'); };
  zone.ondragleave = () => zone.classList.remove('drop-active');
  zone.ondrop = (e) => { e.preventDefault(); zone.classList.remove('drop-active'); e.dataTransfer.files?.[0] && handlePhoto(e.dataTransfer.files[0]); };
  $('#btn-demo-scan').onclick = () => {
    state.scan = { imageDataUrl: '', items: DEMO_SCAN.map((x) => ({ ...x, selected: !x.isCorrect })), reason: '' };
    renderMistakes();
    toast('已载入示例试卷：3 道错题默认勾选，1 道做对的已自动排除');
  };
  $('#btn-manual').onclick = () => openManualModal();
  $('#f-q').oninput = (e) => { state.filter.q = e.target.value; renderMistakes(); $('#f-q').focus(); };
  $('#f-subject').onchange = (e) => { state.filter.subject = e.target.value; renderMistakes(); };
  $('#f-point').onchange = (e) => { state.filter.point = e.target.value; renderMistakes(); };
  $('#f-clear').onclick = () => { state.filter = { q: '', subject: '', point: '' }; renderMistakes(); };
  bindScanEvents();
  bindMistakeCardEvents();
}

function mistakeCardHtml(m) {
  const cause = m.cause?.confirmed ? `<span class="badge info">已确认：${esc(m.cause.type)}</span>` : (m.cause?.type ? `<span class="badge">待确认错因</span>` : '<span class="badge">待分析</span>');
  const status = m.status === 'mastered' ? '<span class="badge ok">已掌握</span>' : '';
  return `
    <div class="card mistake-card" data-id="${esc(m.id)}">
      <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">${cause}${status}</div>
      <div class="mistake-q">${esc(m.question)}</div>
      <div class="answer-line">
        <span>孩子答案：<span class="answer-wrong">${esc(m.studentAnswer || '—')}</span></span>
        <span>正确答案：<span class="answer-right">${esc(m.correctAnswer || '—')}</span></span>
      </div>
      <div>${(m.knowledgePoints || []).map((p) => `<span class="tag">${esc(p)}</span>`).join('')}<span class="tag soft">${esc(m.subject)} · ${esc(m.chapter)}</span></div>
      <div class="card-actions">
        <button class="btn primary sm" data-act="detail">查看详情 / 确认错因</button>
        <button class="btn ghost sm" data-act="teach">请 AI 老师讲解</button>
        <button class="btn ghost sm" data-act="edit">编辑</button>
        <button class="btn danger sm" data-act="del">删除</button>
      </div>
    </div>
  `;
}

function bindMistakeCardEvents() {
  $$('#mistake-grid .mistake-card').forEach((card) => {
    const id = card.dataset.id;
    $$('[data-act]', card).forEach((btn) => {
      btn.onclick = () => {
        const act = btn.dataset.act;
        if (act === 'detail') openMistakeModal(id);
        if (act === 'edit') openManualModal(id);
        if (act === 'del') {
          if (confirm('确定删除这道错题吗？删除后无法恢复。')) { store.deleteMistake(id); render(); toast('已删除'); }
        }
        if (act === 'teach') {
          state.teacherMistakeId = id;
          state.teacherSession = null;
          navigate('teacher');
        }
      };
    });
  });
}

async function handlePhoto(file) {
  toast('正在压缩图片并识别题目…');
  try {
    const dataUrl = await compressImage(file);
    const result = await recognizeImage(dataUrl, store.settings);
    const items = result.ok ? result.items.map((x) => ({ ...x, selected: !x.isCorrect })) : [blankScanItem()];
    state.scan = { imageDataUrl: dataUrl, items, reason: result.ok ? '' : result.reason };
    renderMistakes();
    toast(result.ok ? `识别出 ${items.length} 道题，请核对后入库` : '请手动核对录入，或配置视觉模型自动识别');
  } catch (err) {
    toast(err.message, 'error');
  }
}

function blankScanItem() {
  return {
    question: '', studentAnswer: '', isCorrect: false, correctAnswer: '', solution: '',
    subject: '数学', grade: store.data.student?.grade || '小学五年级', chapter: '', knowledgePoints: '', selected: true,
  };
}

function scanPanelHtml(scan) {
  return `
    <div class="card scan-panel">
      <div class="modal-head"><h2>🔍 识别结果 · 核对后入库</h2><button class="btn ghost sm" data-close-modal>关闭</button></div>
      ${scan.reason ? `<p class="muted" style="color:var(--warn)">${esc(scan.reason)}</p>` : '<p class="muted">逐项核对题目、原答案、正确答案与分类，勾选要保存的错题。</p>'}
      ${scan.imageDataUrl ? `<img class="scan-thumb" src="${scan.imageDataUrl}" alt="上传的错题照片">` : ''}
      <div id="scan-items">
        ${scan.items.map((it, i) => `
          <div class="scan-item" data-i="${i}">
            <label style="display:flex;align-items:center;gap:8px;cursor:pointer">
              <input type="checkbox" class="scan-sel" style="width:auto" ${it.selected ? 'checked' : ''}>
              <b>第 ${i + 1} 题</b> ${it.isCorrect ? '<span class="badge ok">已做对（默认不入库）</span>' : '<span class="badge">错题</span>'}
              <button class="btn danger sm" style="margin-left:auto" data-scan-del="${i}">移除</button>
            </label>
            <label>题目原文<input type="text" class="scan-q" value="${esc(it.question)}" placeholder="如 1/2 + 1/3 = ?"></label>
            <div class="grid2">
              <label>孩子原答案<input type="text" class="scan-sa" value="${esc(it.studentAnswer)}"></label>
              <label>正确答案<input type="text" class="scan-ca" value="${esc(it.correctAnswer)}"></label>
            </div>
            <label>解题过程<textarea class="scan-sol" placeholder="简明步骤，孩子能看懂">${esc(it.solution)}</textarea></label>
            <div class="grid2">
              <label>学科<input type="text" class="scan-sub" value="${esc(it.subject || '数学')}"></label>
              <label>年级<input type="text" class="scan-grade" value="${esc(it.grade || '')}"></label>
            </div>
            <div class="grid2">
              <label>章节<input type="text" class="scan-chap" value="${esc(it.chapter || '')}"></label>
              <label>知识点（逗号分隔）<input type="text" class="scan-kp" value="${esc(Array.isArray(it.knowledgePoints) ? it.knowledgePoints.join('，') : it.knowledgePoints || '')}"></label>
            </div>
          </div>
        `).join('')}
      </div>
      <div class="board-actions">
        <button class="btn ghost" id="scan-add">+ 再加一题</button>
        <button class="btn primary" id="scan-save">保存勾选的错题到错题库</button>
      </div>
    </div>
  `;
}

function readScanItems() {
  return $$('#scan-items .scan-item').map((el, i) => ({
    ...(state.scan.items[i] || {}),
    selected: $('.scan-sel', el).checked,
    question: $('.scan-q', el).value.trim(),
    studentAnswer: $('.scan-sa', el).value.trim(),
    correctAnswer: $('.scan-ca', el).value.trim(),
    solution: $('.scan-sol', el).value.trim(),
    subject: $('.scan-sub', el).value.trim() || '数学',
    grade: $('.scan-grade', el).value.trim(),
    chapter: $('.scan-chap', el).value.trim() || '未分类章节',
    knowledgePoints: $('.scan-kp', el).value.split(/[,，、]/).map((s) => s.trim()).filter(Boolean),
    imageDataUrl: state.scan.imageDataUrl || '',
  }));
}

function bindScanEvents() {
  const root = $('#scan-slot');
  if (!root || !state.scan) return;
  $('[data-close-modal]', root).onclick = () => { state.scan = null; renderMistakes(); };
  $$('[data-scan-del]', root).forEach((b) => {
    b.onclick = () => { state.scan.items = readScanItems(); state.scan.items.splice(Number(b.dataset.scanDel), 1); renderMistakes(); };
  });
  $('#scan-add', root).onclick = () => { state.scan.items = [...readScanItems(), blankScanItem()]; renderMistakes(); };
  $('#scan-save', root).onclick = () => {
    const items = readScanItems().filter((x) => x.selected && x.question);
    if (!items.length) return toast('请至少勾选一道填写了题目的错题', 'error');
    for (const it of items) {
      const saved = store.addMistake({ ...it, source: 'photo' });
      const cause = inferCause(saved);
      store.updateMistake(saved.id, { cause: { type: cause.type, evidence: cause.evidence, confirmed: false, note: '' } });
    }
    state.scan = null;
    render();
    toast(`已保存 ${items.length} 道错题，并生成候选错因 ✅`, 'ok');
  };
}

function openManualModal(id = null) {
  const m = id ? store.getMistake(id) : null;
  openModal(`
    <div class="modal-head"><h2>${m ? '✏️ 编辑错题' : '✍️ 手动录入错题'}</h2><button class="btn ghost sm" data-close-modal>关闭</button></div>
    <form id="manual-form">
      <div class="field"><label>题目原文 *</label><input type="text" name="question" required value="${esc(m?.question || '')}" placeholder="如 1/2 + 1/3 = ?"></div>
      <div class="grid2">
        <div class="field"><label>孩子原答案</label><input type="text" name="studentAnswer" value="${esc(m?.studentAnswer || '')}"></div>
        <div class="field"><label>正确答案</label><input type="text" name="correctAnswer" value="${esc(m?.correctAnswer || '')}"></div>
      </div>
      <div class="field"><label>详细解题过程</label><textarea name="solution">${esc(m?.solution || '')}</textarea></div>
      <div class="grid2">
        <div class="field"><label>学科</label><input type="text" name="subject" value="${esc(m?.subject || '数学')}"></div>
        <div class="field"><label>年级</label><input type="text" name="grade" value="${esc(m?.grade || '小学五年级')}"></div>
      </div>
      <div class="grid2">
        <div class="field"><label>章节</label><input type="text" name="chapter" value="${esc(m?.chapter || '')}" placeholder="如 分数的加减法"></div>
        <div class="field"><label>知识点（逗号分隔）</label><input type="text" name="knowledgePoints" value="${esc((m?.knowledgePoints || []).join('，'))}" placeholder="分数加法，通分"></div>
      </div>
      <div class="board-actions"><button type="submit" class="btn primary">保存</button><button type="button" class="btn ghost" data-close-modal>取消</button></div>
    </form>
  `);
  $('#manual-form').onsubmit = (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target).entries());
    const payload = {
      ...f,
      knowledgePoints: String(f.knowledgePoints || '').split(/[,，、]/).map((s) => s.trim()).filter(Boolean),
    };
    if (m) {
      const updated = store.updateMistake(m.id, payload);
      const cause = inferCause(updated);
      if (!updated.cause?.type) store.updateMistake(m.id, { cause: { type: cause.type, evidence: cause.evidence, confirmed: false, note: '' } });
    } else {
      const created = store.addMistake({ ...payload, source: 'manual' });
      const cause = inferCause(created);
      store.updateMistake(created.id, { cause: { type: cause.type, evidence: cause.evidence, confirmed: false, note: '' } });
    }
    closeModal(); render(); toast('已保存 ✅', 'ok');
  };
}

function openMistakeModal(id) {
  const m = store.getMistake(id);
  if (!m) return;
  const cause = inferCause(m);
  const history = relatedHistory(m, store.mistakes);
  openModal(`
    <div class="modal-head"><h2>📖 错题详情</h2><button class="btn ghost sm" data-close-modal>关闭</button></div>
    <p class="muted">${esc(m.subject)} · ${esc(m.grade)} · ${esc(m.chapter)} &nbsp;|&nbsp; 创建于 ${esc(String(m.createdAt).slice(0, 10))}</p>
    <div class="card" style="margin-bottom:12px">
      <div class="mistake-q">${esc(m.question)}</div>
      <div class="answer-line"><span>孩子答案：<span class="answer-wrong">${esc(m.studentAnswer || '—')}</span></span><span>正确答案：<span class="answer-right">${esc(m.correctAnswer || '—')}</span></span></div>
      <p style="margin:8px 0 0"><b>解题过程：</b>${esc(m.solution || '暂无')}</p>
      <div>${(m.knowledgePoints || []).map((p) => `<span class="tag">${esc(p)}</span>`).join('')}</div>
      ${m.imageDataUrl ? `<img class="scan-thumb" src="${m.imageDataUrl}" alt="错题原图">` : ''}
    </div>
    <div class="card" style="margin-bottom:12px;background:var(--warn-soft);border-color:#ffe8ba">
      <b>🔎 错因分析 · ${esc(m.cause?.type || cause.type)}</b>
      <p class="muted" style="color:#7c5c1f">判断依据：${esc(m.cause?.evidence || cause.evidence)}</p>
      <p><b>问问孩子当时的思路：</b>${esc(cause.question)}</p>
      <div class="board-actions">
        <button class="btn primary sm" id="cause-confirm">✓ 确认此错因</button>
        <button class="btn ghost sm" id="cause-uncertain">？不确定，标记待确认</button>
        ${m.cause?.confirmed ? '<span class="badge ok">已确认</span>' : ''}
      </div>
    </div>
    <div class="card" style="margin-bottom:12px">
      <b>📚 相关历史错题（${history.length}）</b>
      ${history.length ? history.map((h) => `<div class="review-row"><span>${esc(h.question)} <span class="answer-wrong">${esc(h.studentAnswer)}</span> <span class="muted">${esc(String(h.createdAt).slice(0, 10))}</span></span><span class="tag">${esc((h.knowledgePoints || []).join('、'))}</span></div>`).join('') : '<p class="muted">暂无同知识点的历史错题。</p>'}
    </div>
    <div class="board-actions">
      <button class="btn primary" id="detail-teach">👩‍🏫 请 AI 老师讲解</button>
      <button class="btn ghost" id="detail-practice">✏️ 举一反三</button>
      <button class="btn ghost" data-close-modal>关闭</button>
    </div>
  `);
  $('#cause-confirm').onclick = () => {
    store.updateMistake(id, { cause: { ...(m.cause || {}), type: m.cause?.type || cause.type, evidence: m.cause?.evidence || cause.evidence, confirmed: true } });
    closeModal(); render(); toast('已确认错因，AI 老师辅导时会参考它 ✅', 'ok');
  };
  $('#cause-uncertain').onclick = () => {
    store.updateMistake(id, { cause: { ...(m.cause || {}), type: m.cause?.type || cause.type, evidence: m.cause?.evidence || cause.evidence, confirmed: false } });
    closeModal(); render(); toast('已标记为「待确认」');
  };
  $('#detail-teach').onclick = () => { closeModal(); state.teacherMistakeId = id; state.teacherSession = null; navigate('teacher'); };
  $('#detail-practice').onclick = () => { closeModal(); state.practice = { mistakeId: id, answers: {}, submitted: {} }; navigate('practice'); };
}

/* ---------- 03/04 AI 老师 + 互动黑板 ---------- */
function renderTeacher() {
  if (!state.teacherMistakeId || !store.getMistake(state.teacherMistakeId)) {
    state.teacherMistakeId = store.mistakes[0]?.id || null;
  }
  const m = store.getMistake(state.teacherMistakeId);
  const profile = m ? buildStudentProfile(m, store.mistakes, store.sessions) : null;
  $('#view').innerHTML = `
    <div class="page-head">
      <div><h1>👩‍🏫 AI 一对一老师</h1><p>先问思路、再一步步引导，不直接公布答案；遇到讲不明白的，就用右侧互动黑板动手试</p></div>
      <span class="badge ${store.settings.api?.model ? 'ok' : 'info'}">${store.settings.api?.model ? `已接入模型：${esc(store.settings.api.model)}` : '本地引导模式（可配置大模型）'}</span>
    </div>
    <div class="teacher-layout">
      <div class="card">
        <div class="field"><label>选择要辅导的错题</label>
          <select id="teacher-select">${store.mistakes.map((x) => `<option value="${esc(x.id)}" ${x.id === state.teacherMistakeId ? 'selected' : ''}>${esc(x.question)}</option>`).join('')}</select>
        </div>
        <button class="btn primary" style="width:100%" id="teacher-start">开始本次辅导</button>
        <div class="profile-box" id="teacher-profile">
          ${profile ? `
            <b>📋 学生档案（辅导前读取）</b>
            <div>当前错题：<b>${esc(profile.current.question)}</b> → 原答案 ${esc(profile.current.studentAnswer)}</div>
            <div>知识点：${(profile.current.knowledgePoints || []).map((p) => `<span class="tag">${esc(p)}</span>`).join('') || '—'}</div>
            <div>已确认错因：<b>${esc(profile.current.confirmedCause)}</b></div>
            <div>相关历史错题：<b>${profile.relatedMistakes.length} 道</b></div>
            <div>薄弱知识点：${esc(profile.weakPoints.join('、') || '暂无')}</div>
            <div>既往辅导记录：<b>${profile.pastSessions.length} 次</b></div>
          ` : '<div class="muted">先收录错题，再开始辅导。</div>'}
        </div>
      </div>
      <div class="card chat-box">
        <div class="board-head"><h3>💬 苏格拉底式对话</h3><span class="muted">不直接给答案</span></div>
        <div class="chat-scroll" id="chat-scroll"></div>
        <div class="chat-input-row">
          <input type="text" id="chat-input" placeholder="写下孩子的回答，如：1+1=2，2+3=5…" ${state.teacherSession ? '' : 'disabled'}>
          <button class="btn primary" id="chat-send" ${state.teacherSession ? '' : 'disabled'}>发送</button>
        </div>
        <div class="board-actions" style="margin-top:6px">
          <button class="btn ghost sm" id="teacher-finish" ${state.teacherSession ? '' : 'disabled'}>✅ 完成辅导并记录</button>
          <button class="btn ghost sm" id="teacher-practice">✏️ 去做举一反三</button>
        </div>
      </div>
      <div class="card board-panel">
        <div class="board-head"><h3>🎨 互动黑板</h3><span class="muted">老师按知识点调用</span></div>
        <div class="board-tabs" id="board-tabs">
          ${Object.entries(BOARD_META).map(([k, v]) => `<button class="chip ${state.board === k ? 'active' : ''}" data-board="${k}" title="${esc(v.desc)}">${v.icon} ${v.name}</button>`).join('')}
        </div>
        <div class="board-mount" id="board-mount"></div>
      </div>
    </div>
  `;

  $('#teacher-select').onchange = (e) => { state.teacherMistakeId = e.target.value; state.teacherSession = null; renderTeacher(); };
  $('#teacher-start').onclick = () => {
    if (!state.teacherMistakeId) return toast('请先收录至少一道错题', 'error');
    const res = teacher.start(state.teacherMistakeId);
    state.teacherSession = res.session;
    renderChat();
    renderBoardOnly();
    toast(res.engine === 'api' ? 'AI 老师已就位（模型模式）' : '本地引导老师已就位，先问问孩子的思路吧');
  };
  $('#chat-send').onclick = sendChat;
  $('#chat-input').onkeydown = (e) => { if (e.key === 'Enter') sendChat(); };
  $('#teacher-finish').onclick = () => {
    if (!state.teacherSession) return;
    teacher.finish(state.teacherSession, true);
    state.teacherSession = null;
    renderTeacher();
    toast('已记录本次辅导情况，作为下次辅导参考 ✅', 'ok');
  };
  $('#teacher-practice').onclick = () => {
    if (state.teacherSession) teacher.finish(state.teacherSession, false);
    state.practice = { mistakeId: state.teacherMistakeId, answers: {}, submitted: {} };
    navigate('practice');
  };
  $$('#board-tabs [data-board]').forEach((b) => { b.onclick = () => { state.board = b.dataset.board; renderBoardOnly(); }; });
  renderChat();
  renderBoardOnly();
}

function renderChat() {
  const box = $('#chat-scroll');
  if (!box) return;
  const s = state.teacherSession;
  $('#chat-input').disabled = !s;
  $('#chat-send').disabled = !s || state.teacherBusy;
  $('#teacher-finish').disabled = !s;
  if (!s) {
    box.innerHTML = `<div class="empty">点击左侧「开始本次辅导」，老师会先读档案、再问孩子的解题思路。<br><span class="muted">示例对话：老师问「为什么觉得 1/2+1/3=2/5？」→ 孩子答「1+1=2，2+3=5」→ 老师端出披萨…</span></div>`;
    return;
  }
  box.innerHTML = s.history.filter((m) => !m.text.startsWith('[[')).map((m) => `
    <div class="chat-msg ${m.role === 'user' ? 'user' : 'assistant'}">${esc(m.text)}</div>
  `).join('');
  box.scrollTop = box.scrollHeight;
}

function renderBoardOnly() {
  const mount = $('#board-mount');
  if (!mount) return;
  $$('#board-tabs [data-board]').forEach((b) => b.classList.toggle('active', b.dataset.board === state.board));
  const mistake = store.getMistake(state.teacherMistakeId);
  mountBoard(state.board, mount, { question: mistake?.question || '' });
}

async function sendChat() {
  const input = $('#chat-input');
  const text = input.value.trim();
  if (!text || !state.teacherSession || state.teacherBusy) return;
  input.value = '';
  state.teacherBusy = true;
  $('#chat-send').disabled = true;
  const box = $('#chat-scroll');
  box.insertAdjacentHTML('beforeend', `<div class="chat-msg user">${esc(text)}</div>`);
  if (state.teacherSession.history.at(-1)?.role !== 'user') {
    state.teacherSession.history.push({ role: 'user', text });
  }
  try {
    const res = await teacher.reply(state.teacherSession, text);
    if (res.notice) {
      box.insertAdjacentHTML('beforeend', `<div class="chat-msg notice">${esc(res.notice)}</div>`);
    }
    box.insertAdjacentHTML('beforeend', `<div class="chat-msg assistant">${esc(res.text)}</div>`);
    box.scrollTop = box.scrollHeight;
    if (res.board && state.board !== res.board) { state.board = res.board; renderBoardOnly(); }
  } catch (err) {
    box.insertAdjacentHTML('beforeend', `<div class="chat-msg notice">${esc(err.message)}</div>`);
  } finally {
    state.teacherBusy = false;
    const btn = $('#chat-send');
    if (btn) btn.disabled = false;
  }
}

/* ---------- 05 举一反三 ---------- */
function renderPractice() {
  if (!state.practice || !store.getMistake(state.practice.mistakeId)) {
    $('#view').innerHTML = `
      <div class="page-head"><div><h1>✏️ 举一反三</h1><p>讲完先不给提示、不给披萨，用三道梯度题检验是不是真的会了</p></div></div>
      <div class="card" style="max-width:820px">
        <div class="field"><label>选择刚辅导过的错题</label>
          <select id="practice-select">${store.mistakes.map((m) => `<option value="${esc(m.id)}">${esc(m.question)}</option>`).join('')}</select>
        </div>
        <button class="btn primary" id="practice-start">开始举一反三（3 题）</button>
      </div>
    `;
    $('#practice-start').onclick = () => {
      state.practice = { mistakeId: $('#practice-select').value, answers: {}, submitted: {} };
      renderPractice();
    };
    return;
  }
  const m = store.getMistake(state.practice.mistakeId);
  const qs = generatePractice(m);
  const done = qs.filter((q) => state.practice.submitted[q.id]).length;
  const right = qs.filter((q) => state.practice.submitted[q.id]?.correct).length;
  $('#view').innerHTML = `
    <div class="page-head">
      <div><h1>✏️ 举一反三</h1><p>围绕「${esc((m.knowledgePoints || []).join('、') || m.question)}」：从基础计算 → 变换条件 → 生活应用</p></div>
      <button class="btn ghost" id="practice-reset">换一道错题</button>
    </div>
    <div class="practice-list">
      ${qs.map((q, i) => {
        const sub = state.practice.submitted[q.id];
        return `<div class="card">
          <div class="practice-q"><span class="level-tag">第 ${i + 1} 题 · ${esc(q.level)}</span>${esc(q.prompt)}</div>
          <div class="inline-form">
            <input type="text" id="ans-${q.id}" placeholder="输入你的答案${q.unit ? `（${esc(q.unit)}）` : ''}" value="${esc(state.practice.answers[q.id] || '')}" ${sub ? 'readonly' : ''}>
            <button class="btn primary" data-submit="${q.id}" ${sub ? 'disabled' : ''}>提交</button>
          </div>
          ${sub ? `<p style="margin:8px 0 0;color:${sub.correct ? 'var(--ok)' : 'var(--danger)'}">${esc(sub.feedback)}</p>
            ${!sub.correct ? `<p class="muted">${esc(q.hint)} · 可以回 AI 老师黑板再看一遍，或在错题本里手动收录这道题。</p>` : ''}` : ''}
        </div>`;
      }).join('')}
    </div>
    ${done === qs.length ? `<div class="card" style="margin-top:14px;max-width:820px">
      <b>本轮结果：答对 ${right} / ${qs.length} 题</b>
      <p class="muted">${right === qs.length ? '真会了！把这道题加入复习计划，过几天再巩固一次。' : '还有没弄明白的地方，回到 AI 老师那里换个讲法，再试一次。'}</p>
      <div class="board-actions">
        <button class="btn primary" id="practice-teach">回 AI 老师重讲</button>
        <button class="btn ghost" id="practice-review">查看复习计划</button>
      </div>
    </div>` : ''}
  `;
  $('#practice-reset').onclick = () => { state.practice = null; renderPractice(); };
  $$('[data-submit]').forEach((b) => {
    b.onclick = () => {
      const q = qs.find((x) => x.id === b.dataset.submit);
      state.practice.answers[q.id] = $(`#ans-${q.id}`).value;
      state.practice.submitted[q.id] = checkAnswer(q, state.practice.answers[q.id]);
      renderPractice();
    };
  });
  $('#practice-teach')?.addEventListener('click', () => { state.teacherMistakeId = m.id; state.teacherSession = null; navigate('teacher'); });
  $('#practice-review')?.addEventListener('click', () => navigate('review'));
}

/* ---------- 06 复习计划 ---------- */
function renderReview() {
  const stats = reviewStats(store.mistakes);
  const due = dueMistakes(store.mistakes);
  const upcoming = upcomingMistakes(store.mistakes);
  $('#view').innerHTML = `
    <div class="page-head"><div><h1>🗓️ 间隔复习计划</h1><p>按 1 / 2 / 4 / 7 / 15 / 30 天安排复习，答对推进、答错回退，防止「当时懂了、过几天又忘」</p></div></div>
    <div class="stats-row">
      <div class="card stat"><b>${stats.total}</b><span class="muted">错题总数</span></div>
      <div class="card stat"><b style="color:var(--warn)">${stats.due}</b><span class="muted">今日待复习</span></div>
      <div class="card stat"><b style="color:var(--ok)">${stats.mastered}</b><span class="muted">已掌握</span></div>
      <div class="card stat"><b>${stats.upcoming}</b><span class="muted">排期学习中</span></div>
    </div>
    <div class="card" style="margin-bottom:14px">
      <h2 style="font-size:16px;margin:0 0 10px">📌 今日待复习（${due.length}）</h2>
      ${due.length ? due.map((m) => `
        <div class="review-row">
          <div><div style="font-weight:700">${esc(m.question)}</div>
            <div class="muted">孩子答案 ${esc(m.studentAnswer)} → 正确答案 <b style="color:var(--ok)">${esc(m.correctAnswer)}</b> · ${esc((m.knowledgePoints || []).join('、'))}</div></div>
          <div style="display:flex;gap:6px">
            <button class="btn primary sm" data-rev="yes" data-id="${esc(m.id)}">✓ 记住了</button>
            <button class="btn ghost sm" data-rev="no" data-id="${esc(m.id)}">↻ 又错了</button>
            <button class="btn ghost sm" data-rev="teach" data-id="${esc(m.id)}">请老师讲</button>
          </div>
        </div>`).join('') : '<div class="empty">今天没有待复习的错题，去休息一下吧 🎉</div>'}
    </div>
    <div class="card">
      <h2 style="font-size:16px;margin:0 0 10px">🗓️ 后续排期</h2>
      ${upcoming.length ? upcoming.slice(0, 12).map((m) => `
        <div class="review-row"><span>${esc(m.question)}</span><span class="badge info">${esc(m.review?.nextAt)} · 第 ${(m.review?.stage || 0) + 1} 阶段</span></div>
      `).join('') : '<p class="muted">暂无排期。</p>'}
    </div>
  `;
  $$('[data-rev]').forEach((b) => {
    b.onclick = () => {
      const id = b.dataset.id;
      if (b.dataset.rev === 'teach') { state.teacherMistakeId = id; state.teacherSession = null; return navigate('teacher'); }
      const remembered = b.dataset.rev === 'yes';
      const m = store.markReviewed(id, remembered);
      renderReview();
      toast(remembered ? `掌握得不错，下次复习：${m.review.nextAt}` : '没关系，回到第 1 阶段，明天再练一次', remembered ? 'ok' : '');
    };
  });
}

/* ---------- 06 知识点地图 ---------- */
function renderKnowledge() {
  const groups = weakPoints(store.mistakes);
  $('#view').innerHTML = `
    <div class="page-head"><div><h1>🗺️ 知识点地图</h1><p>把错题按学科、章节、知识点聚合，找出反复出错的薄弱环节</p></div></div>
    ${groups.length ? `<div class="knowledge-grid">${groups.map((g, i) => `
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <h3 style="margin:0;font-size:16px">${i === 0 && g.count >= 2 ? '🔥 ' : ''}${esc(g.point)}</h3>
          <span class="badge ${g.count >= 2 ? '' : 'info'}">错 ${g.count} 次</span>
        </div>
        <p class="muted" style="margin:6px 0">${esc(g.subjects.join('、'))} · ${esc(g.chapters.join('、'))}</p>
        <div>${g.confirmedCauses.map((c) => `<span class="tag soft">已确认：${esc(c)}</span>`).join('')}</div>
        <div class="board-actions"><button class="btn ghost sm" data-kp="${esc(g.point)}">查看相关错题 →</button></div>
      </div>`).join('')}</div>` : '<div class="card empty">还没有错题数据。</div>'}
  `;
  $$('[data-kp]').forEach((b) => {
    b.onclick = () => { state.filter = { q: '', subject: '', point: b.dataset.kp }; navigate('mistakes'); };
  });
}

/* ---------- 设置弹窗 ---------- */
function openSettings() {
  const api = store.settings.api || {};
  openModal(`
    <div class="modal-head"><h2>⚙️ 设置 · AI 老师与数据</h2><button class="btn ghost sm" data-close-modal>关闭</button></div>
    <p class="muted">支持任意 OpenAI 兼容服务。密钥只保存在当前浏览器 localStorage，不会写入代码或随备份导出；浏览器直连模型，请确认服务商支持 CORS。</p>
    <div class="settings-section">
      <div class="field"><label>Base URL（接口地址，末尾可不带 /v1）</label><input type="url" id="api-base" placeholder="https://api.deepseek.com/v1" value="${esc(api.baseUrl || '')}"></div>
      <div class="grid2">
        <div class="field"><label>对话模型名</label><input type="text" id="api-model" placeholder="如 gpt-4o-mini / deepseek-chat" value="${esc(api.model || '')}"></div>
        <div class="field"><label>拍照识别模型名（需视觉能力，可选）</label><input type="text" id="api-vision" placeholder="如 qwen-vl-max / gpt-4o-mini" value="${esc(api.visionModel || '')}"></div>
      </div>
      <div class="field"><label>API Key</label><input type="password" id="api-key" placeholder="sk-..." value="${esc(api.key || '')}" autocomplete="off"></div>
      <div class="board-actions">
        <button class="btn primary" id="api-save">保存设置</button>
        <button class="btn ghost" id="api-test">测试连接</button>
        <span class="muted" id="api-test-result"></span>
      </div>
    </div>
    <div class="settings-section">
      <b>💾 数据管理（孩子的错题只保存在本机）</b>
      <div class="board-actions">
        <button class="btn ghost sm" id="data-export">导出备份 JSON</button>
        <button class="btn ghost sm" id="data-import">导入备份</button>
        <button class="btn ghost sm" id="data-demo">恢复示例数据</button>
        <input type="file" id="import-file" accept="application/json,.json" hidden>
      </div>
      <p class="muted">导出内容已自动剔除 API Key；导入支持合并或覆盖。</p>
    </div>
  `);

  const collect = () => ({
    baseUrl: $('#api-base').value.trim(),
    model: $('#api-model').value.trim(),
    visionModel: $('#api-vision').value.trim(),
    key: $('#api-key').value.trim(),
  });
  $('#api-save').onclick = () => { store.saveSettings({ api: collect() }); toast('设置已保存到本机 ✅', 'ok'); render(); };
  $('#api-test').onclick = async () => {
    const result = $('#api-test-result');
    result.textContent = '测试中…';
    try {
      const reply = await testConnection({ api: collect() });
      result.textContent = `✅ 连通成功：${reply}`;
      result.style.color = 'var(--ok)';
    } catch (err) {
      result.textContent = `❌ ${err.message}`;
      result.style.color = 'var(--danger)';
    }
  };
  $('#data-export').onclick = () => {
    const blob = new Blob([store.exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `yuge-mistakes-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast('已导出备份（不含 API Key）');
  };
  $('#data-import').onclick = () => $('#import-file').click();
  $('#import-file').onchange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const mode = confirm('点「确定」覆盖现有数据，点「取消」与现有数据合并？') ? 'replace' : 'merge';
      const count = store.importData(await file.text(), mode);
      closeModal(); render(); toast(`导入完成，当前共 ${count} 道错题 ✅`, 'ok');
    } catch (err) { toast(err.message, 'error'); }
  };
  $('#data-demo').onclick = () => {
    if (confirm('恢复示例数据会替换当前错题库（保留 API Key），确定吗？')) {
      store.resetDemo(); closeModal(); render(); toast('已恢复示例数据');
    }
  };
}

/* ---------- 启动 ---------- */
$('#main-nav').onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) navigate(b.dataset.tab); };
$('#brand-home').onclick = () => navigate('mistakes');
$('#open-settings').onclick = openSettings;
window.addEventListener('hashchange', () => {
  const tab = location.hash.replace('#', '');
  if (['mistakes', 'teacher', 'practice', 'review', 'knowledge'].includes(tab) && tab !== state.tab) {
    state.tab = tab;
    $$('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    render();
  }
});
const initialTab = location.hash.replace('#', '');
if (['mistakes', 'teacher', 'practice', 'review', 'knowledge'].includes(initialTab)) state.tab = initialTab;
$$('.nav-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
render();
