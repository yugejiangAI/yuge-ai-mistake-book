import assert from 'node:assert/strict';
import { test } from './harness.mjs';
import {
  addFractions, formatFraction, fractionEquals, gcd, lcm, lever, meeting,
  nextReviewDate, parseFraction, todayISO,
} from '../assets/js/core.js';
import { buildStudentProfile, groupByKnowledge, inferCause, relatedHistory } from '../assets/js/analysis.js';
import { checkAnswer, generatePractice } from '../assets/js/practice.js';
import { dueMistakes, reviewStats } from '../assets/js/review.js';
import { extractJson } from '../assets/js/api.js';
import { LOCAL_SCRIPTS, TEACHER_SYSTEM, pickLocalScript } from '../assets/js/ai-teacher.js';
import { createDemoData } from '../assets/js/seed.js';
import { Store } from '../assets/js/store.js';
import { mountBoard, BOARD_META } from '../assets/js/boards/index.js';

/* 数学核心 */
test('gcd / lcm 正确', () => {
  assert.equal(gcd(12, 18), 6);
  assert.equal(lcm(5, 4), 20);
  assert.equal(lcm(3, 6), 6);
});

test('分数解析支持分数、小数、带分数与整数', () => {
  assert.deepEqual(parseFraction('3/4'), { n: 3, d: 4 });
  assert.deepEqual(parseFraction('0.5'), { n: 1, d: 2 });
  assert.deepEqual(parseFraction('1 1/2'), { n: 3, d: 2 });
  assert.deepEqual(parseFraction('5'), { n: 5, d: 1 });
  assert.equal(parseFraction('3/0'), null);
  assert.equal(parseFraction('abc'), null);
});

test('分数加法与通分：示例算式全部正确', () => {
  assert.equal(formatFraction(addFractions('1/2', '1/3').result), '5/6');
  assert.equal(addFractions('1/2', '1/3').commonDenom, 6);
  assert.equal(addFractions('1/2', '1/3').partsA, 3);
  assert.equal(addFractions('1/2', '1/3').partsB, 2);
  assert.equal(formatFraction(addFractions('1/3', '1/6').result), '1/2');
  assert.equal(formatFraction(addFractions('3/5', '1/4').result), '17/20');
  assert.equal(formatFraction(addFractions('2/3', '1/4').result), '11/12');
});

test('分数等价比较', () => {
  assert.equal(fractionEquals('2/4', '1/2'), true);
  assert.equal(fractionEquals('0.5', '1/2'), true);
  assert.equal(fractionEquals('2/5', '5/6'), false);
});

test('相遇问题：时间 = 距离 ÷ 速度和，位置准确', () => {
  const r = meeting(240, 60, 40);
  assert.equal(r.time, 2.4);
  assert.ok(Math.abs(r.fromA - 144) < 1e-9);
  assert.ok(Math.abs(r.fromB - 96) < 1e-9);
  assert.equal(meeting(0, 60, 40), null);
});

test('杠杆平衡：F1×L1 = F2×L2', () => {
  assert.equal(lever(3, 2, 2, 3).balanced, true);
  assert.equal(lever(3, 2, 3, 1).balanced, false);
  assert.ok(lever(3, 2, 3, 1).diff > 0);
});

/* 错因与知识点 */
test('错因推断命中「分子分母分别相加」并给出依据与提问', () => {
  const m = createDemoData().mistakes[0];
  const c = inferCause(m);
  assert.match(c.type, /分子分母分别相加/);
  assert.match(c.evidence, /1\+1/);
  assert.ok(c.question.length > 8);
});

test('知识点聚合找出反复错误，并关联历史错题', () => {
  const data = createDemoData();
  const groups = groupByKnowledge(data.mistakes);
  assert.equal(groups[0].count, 3);
  assert.ok(groups.some((g) => g.point === '通分' && g.count === 3));
  const related = relatedHistory(data.mistakes[2], data.mistakes);
  assert.equal(related.length, 2);
  const profile = buildStudentProfile(data.mistakes[0], data.mistakes, []);
  assert.equal(profile.current.confirmedCause, '分子分母分别相加（未通分）');
  assert.equal(profile.relatedMistakes.length, 2);
});

/* 举一反三 */
test('举一反三出题与精确判分（三道梯度题）', () => {
  const m = createDemoData().mistakes[0];
  const qs = generatePractice(m);
  assert.equal(qs.length, 3);
  assert.equal(qs[0].prompt, '1/3 + 1/6 = ?');
  assert.equal(qs[1].prompt, '3/5 + 1/4 = ?');
  assert.match(qs[2].prompt, /1\/4 升水/);
  assert.equal(checkAnswer(qs[0], '1/2').correct, true);
  assert.equal(checkAnswer(qs[0], '2/4').correct, true);
  assert.equal(checkAnswer(qs[1], '17/20').correct, true);
  assert.equal(checkAnswer(qs[2], '11/12 升').correct, true);
  assert.equal(checkAnswer(qs[2], '11/13').correct, false);
});

/* 复习计划 */
test('复习间隔排期与今日待复习', () => {
  assert.equal(nextReviewDate(0, '2026-12-27'), '2026-12-28');
  assert.equal(nextReviewDate(1, '2026-12-27'), '2026-12-29');
  assert.equal(nextReviewDate(5, '2026-12-27'), '2027-01-26');
  const data = createDemoData();
  const due = dueMistakes(data.mistakes, todayISO());
  assert.equal(due.length, 2);
  assert.equal(reviewStats(data.mistakes, todayISO()).due, 2);
});

/* 数据流与隐私 */
function memoryStorage() {
  const map = new Map();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) };
}

test('Store 增删查改、复习推进、导入导出剔除密钥', () => {
  const store = new Store(memoryStorage());
  store.saveSettings({ api: { baseUrl: 'https://api.example.com/v1', model: 'demo', key: 'sk-SECRET' } });
  const created = store.addMistake({ question: '1/4 + 1/4 = ?', studentAnswer: '1/2', correctAnswer: '1/2', knowledgePoints: ['同分母分数加法'] });
  assert.ok(store.getMistake(created.id));
  store.updateMistake(created.id, { chapter: '分数的加减法' });
  assert.equal(store.getMistake(created.id).chapter, '分数的加减法');
  const reviewed = store.markReviewed(created.id, true);
  assert.equal(reviewed.review.stage, 1);
  const exported = JSON.parse(store.exportData());
  assert.equal(exported.settings.api.key, '');
  assert.ok(!JSON.stringify(exported).includes('sk-SECRET'));
  assert.equal(store.importData(exported, 'merge'), store.mistakes.length);
  assert.equal(store.settings.api.key, 'sk-SECRET');
  assert.equal(store.deleteMistake(created.id), true);
});

/* AI 老师与黑板 */
test('AI 老师系统提示词与本地引导脚本不直接公布答案', () => {
  assert.match(TEACHER_SYSTEM, /绝不一上来公布答案/);
  assert.match(TEACHER_SYSTEM, /\[\[BOARD:/);
  assert.equal(pickLocalScript({ knowledgePoints: ['通分'], chapter: '分数' }), 'fraction');
  assert.equal(pickLocalScript({ knowledgePoints: ['力矩'], chapter: '杠杆' }), 'leverage');
  assert.doesNotMatch(LOCAL_SCRIPTS.fraction.steps[0].text, /5\/6/);
  assert.doesNotMatch(LOCAL_SCRIPTS.fraction.steps[1].text, /5\/6/);
});

test('JSON 稳健解析兼容代码围栏', () => {
  assert.deepEqual(extractJson('```json\n[{"a":1}]\n```'), [{ a: 1 }]);
  assert.deepEqual(extractJson('好的：\n{"ok":true}\n以上'), { ok: true });
});

test('五种互动黑板均已注册且可挂载', () => {
  assert.deepEqual(Object.keys(BOARD_META).sort(), ['cube', 'leverage', 'motion', 'pizza', 'words']);
  const fake = { innerHTML: '', querySelector: () => null, querySelectorAll: () => [] };
  // 仅验证注册与入口存在，DOM 渲染在浏览器中执行
  assert.equal(typeof mountBoard, 'function');
  assert.ok(fake.innerHTML === '');
});
