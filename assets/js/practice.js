// 举一反三：讲完不提示、不展示披萨，用三道梯度题检验是否真会
import { fractionEquals, formatFraction, parseFraction } from './core.js';
import { pickLocalScript } from './ai-teacher.js';

const FRACTION_SET = [
  { prompt: '1/3 + 1/6 = ?', answer: '1/2', level: '基础计算', hint: '先找 3 和 6 的最小公倍数' },
  { prompt: '3/5 + 1/4 = ?', answer: '17/20', level: '变换分母', hint: '5 和 4 互质，公分母是 20' },
  { prompt: '上午喝了 1/4 升水，下午又喝了 2/3 升水，一共喝了多少升？', answer: '11/12', unit: '升', level: '生活应用', hint: '把 1/4 和 2/3 都化成以 12 为分母的分数' },
];

const MOTION_SET = [
  { prompt: '甲乙两地相距 120 千米，两车相向而行，速度分别是 40 和 20 千米/时，几小时相遇？', answer: '2', unit: '小时', level: '基础计算', hint: '相遇时间 = 总距离 ÷ 速度和' },
  { prompt: '相距 180 千米，两车速度 50 和 40 千米/时，相遇时快车走了多少千米？', answer: '100', unit: '千米', level: '变换条件', hint: '先求相遇时间，再乘快车速度' },
  { prompt: '小明和小红相距 400 米同时相向出发，小明 60 米/分，小红 40 米/分，几分钟后相遇？相遇点离小明出发点多远？', answer: '4', unit: '分钟', level: '生活应用', hint: '速度和是 100 米/分' },
];

const LEVER_SET = [
  { prompt: '杠杆左边 3 kg 挂在第 2 格，右边 2 kg 应挂在第几格才能平衡？', answer: '3', unit: '格', level: '基础计算', hint: '3 × 2 = 2 × ?' },
  { prompt: '杠杆右边 6 kg 挂在第 1 格，左边 3 kg 应挂在第几格？', answer: '2', unit: '格', level: '变换条件', hint: '力 × 力臂两边相等' },
  { prompt: '左边 4 kg 挂在第 3 格，右边 6 kg 挂在第 2 格，杠杆平衡吗？填「平衡」或「不平衡」', answer: '平衡', level: '判断应用', hint: '分别算两边的力矩' },
];

const CUBE_SET = [
  { prompt: '立方体中，与「前面」相对的是哪个面？填「前/后/左/右/上/下」', answer: '后', level: '基础判断', hint: '相对的面永远不相邻' },
  { prompt: '与「上面」相对的是哪个面？', answer: '下', level: '空间转换', hint: '把它折起来想一想' },
  { prompt: '立方体展开图中，与某个面中间隔着一个面的面，和它是什么关系？填「相对」或「相邻」', answer: '相对', level: '规律总结', hint: '动手展开黑板上的立方体' },
];

const WORDS_SET = [
  { prompt: '填空：I ___ (be) a student. 填 be 动词的正确形式', answer: 'am', level: '基础语法', hint: 'I 搭配 be 动词的第一人称单数' },
  { prompt: '填空：She ___ (go) to school every day. 填第三人称单数形式', answer: 'goes', level: '变换形式', hint: 'go 以 o 结尾，三单加 -es' },
  { prompt: '用英文写出「苹果」的单数单词', answer: 'apple', level: '生活应用', hint: 'a-p-p-l-e' },
];

const GENERIC_SET = [
  { prompt: '把这道题的数字换成更小的数，重新算一遍，结果是多少？（使用黑板自查）', answer: '', level: '基础复算', hint: '先一步一步写出过程' },
  { prompt: '把题目条件改一个数字，结果会怎么变？说说你的推理', answer: '', level: '变式思考', hint: '看每一步依赖哪个条件' },
  { prompt: '自己编一道同知识点的生活应用题，并写出答案', answer: '', level: '迁移创造', hint: '用身边真实情境出题' },
];

export function generatePractice(mistake) {
  const key = pickLocalScript(mistake || {});
  const base = {
    fraction: FRACTION_SET,
    motion: MOTION_SET,
    leverage: LEVER_SET,
    cube: CUBE_SET,
    words: WORDS_SET,
    generic: GENERIC_SET,
  }[key] || GENERIC_SET;
  return base.map((q, i) => ({ ...q, id: `q${i + 1}` }));
}

/** 提取输入里的分数/小数/中文判断词，支持「11/12 升」「2 小时」 */
export function checkAnswer(question, rawInput) {
  const expected = String(question.answer ?? '').trim();
  const input = String(rawInput ?? '').trim();
  if (!expected) return { correct: true, feedback: '开放题：把你的推理过程讲给家长或 AI 老师听，一起核对吧。', correctAnswer: '' };
  if (!input) return { correct: false, feedback: '先写下你的答案再提交哦。', correctAnswer: expected };

  if (/^(平衡|不平衡|相对|相邻|前|后|左|右|上|下)$/.test(expected)) {
    const hit = input.replace(/[。，,.！!\s]/g, '').includes(expected);
    return { correct: hit, feedback: hit ? '答对了，判断得很准！' : `再想一想，正确答案是「${expected}」。`, correctAnswer: expected };
  }
  if (/^[a-zA-Z]+$/.test(expected)) {
    const hit = input.toLowerCase().replace(/[^a-z]/g, '') === expected.toLowerCase();
    return { correct: hit, feedback: hit ? '拼写正确！' : `再核对一下拼写：${expected}。`, correctAnswer: expected };
  }

  const candidates = input.match(/-?\d+\s+\d+\s*\/\s*\d+|-?\d+\s*\/\s*\d+|-?\d+(?:\.\d+)?/g) || [];
  const correct = candidates.some((cand) => {
    const f = parseFraction(cand);
    return f && fractionEquals(f, expected);
  });
  const expectedFrac = parseFraction(expected);
  const pretty = expectedFrac ? formatFraction(expectedFrac) : expected;
  return {
    correct,
    feedback: correct
      ? `答对了！${pretty}${question.unit || ''} ✅`
      : `还差一点，正确答案是 ${pretty}${question.unit || ''}。回过头看看刚才哪一步没弄明白？`,
    correctAnswer: pretty,
  };
}
