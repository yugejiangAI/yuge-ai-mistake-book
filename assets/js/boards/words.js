// 英语单词卡：翻卡记词 + 结合句子练习
const CARDS = [
  { word: 'apple', phonetic: '/ˈæpl/', meaning: '苹果', sentence: 'I eat an ___ every morning.', answer: 'apple' },
  { word: 'because', phonetic: '/bɪˈkɒz/', meaning: '因为', sentence: 'I stayed home ___ it rained.', answer: 'because' },
  { word: 'goes', phonetic: '/ɡəʊz/', meaning: 'go 的第三人称单数', sentence: 'She ___ to school by bus.', answer: 'goes' },
];

export function mountWords(container) {
  let idx = 0;
  let flipped = false;
  let msg = '';

  function render() {
    const c = CARDS[idx];
    container.innerHTML = `
      <div class="board-head"><h3>🃏 英语单词卡 · 翻卡 + 例句</h3><span class="badge">${idx + 1} / ${CARDS.length}</span></div>
      <div class="word-card ${flipped ? 'flipped' : ''}" id="word-card" role="button" tabindex="0">
        ${flipped
          ? `<div class="word-meaning">${c.meaning}</div><div class="word-sub">${c.word} ${c.phonetic}</div><div class="word-sentence">${c.sentence.replace('___', `<b>${c.answer}</b>`)}</div>`
          : `<div class="word-big">${c.word}</div><div class="word-sub">${c.phonetic} · 点卡片翻面看释义</div>`}
      </div>
      <div class="board-formula">
        <p>例句填空：<b>${c.sentence}</b></p>
        <div class="inline-form">
          <input type="text" id="word-answer" placeholder="输入单词" autocomplete="off">
          <button class="btn primary" id="word-check">核对</button>
        </div>
        <p class="muted">${msg || '先自己想，再翻卡核对，记得更牢。'}</p>
      </div>
      <div class="board-actions">
        <button class="btn ghost" id="word-prev">← 上一个</button>
        <button class="btn ghost" id="word-flip">🔄 翻面</button>
        <button class="btn ghost" id="word-next">下一个 →</button>
      </div>
    `;
    const flip = () => { flipped = !flipped; render(); };
    container.querySelector('#word-card').onclick = flip;
    container.querySelector('#word-flip').onclick = flip;
    container.querySelector('#word-prev').onclick = () => { idx = (idx - 1 + CARDS.length) % CARDS.length; flipped = false; msg = ''; render(); };
    container.querySelector('#word-next').onclick = () => { idx = (idx + 1) % CARDS.length; flipped = false; msg = ''; render(); };
    container.querySelector('#word-check').onclick = () => {
      const val = container.querySelector('#word-answer').value.trim().toLowerCase();
      msg = val === c.answer ? `答对了！${c.answer} = ${c.meaning} ✅` : `再拼一次试试，正确答案是 ${c.answer}。`;
      render();
    };
  }

  render();
  return { destroy() { container.innerHTML = ''; } };
}
