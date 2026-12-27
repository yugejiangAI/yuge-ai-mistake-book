// 知识点归类、错因推断与历史错题关联（纯逻辑，可独立测试）

import { fractionEquals } from './core.js';

export const CAUSE_RULES = [
  {
    match: (m) => /通分|分数加|分数减/.test(m.knowledgePoints.join(' ') + m.chapter),
    test: (m) => {
      const q = m.question.match(/(\d+)\s*\/\s*(\d+)\s*\+\s*(\d+)\s*\/\s*(\d+)/);
      if (!q || !fractionEquals(m.studentAnswer, `${Number(q[1]) + Number(q[3])}/${Number(q[2]) + Number(q[4])}`)) return null;
      return {
        type: '分子分母分别相加（未通分）',
        evidence: `原答案 ${m.studentAnswer} 的分子 = ${q[1]}+${q[3]}，分母 = ${q[2]}+${q[4]}，说明孩子把两个不同分数单位的分数直接按整数相加`,
        question: '你当时是怎么算出这个答案的？是先把两个分数化成一样大的小块，还是直接分子加分子、分母加分母？',
      };
    },
    fallback: {
      type: '未先通分或通分计算出错',
      evidence: '题目涉及异分母分数运算，答案与正确结果不符，需确认孩子是否理解「分数单位必须先统一」',
      question: '做这道题时，你有没有先把两个分数变成分母相同的分数？卡在哪一步？',
    },
  },
  {
    match: (m) => /相遇|行程|速度/.test(m.knowledgePoints.join(' ') + m.chapter),
    test: () => null,
    fallback: {
      type: '混淆速度、时间、路程的关系',
      evidence: '行程问题常见错误是直接用单方速度乘时间，忽略相向而行的合速度',
      question: '两辆车同时出发时，它们之间的距离每分钟缩短了多少？是其中一辆车的速度，还是两辆车速度相加？',
    },
  },
  {
    match: (m) => /杠杆|平衡|力矩/.test(m.knowledgePoints.join(' ') + m.chapter),
    test: () => null,
    fallback: {
      type: '只比较重量，忽略力臂',
      evidence: '杠杆平衡由「力 × 力臂」决定，只看两边重量容易判断错误',
      question: '如果两边一样重，但离支点的距离不一样，杠杆还会平衡吗？',
    },
  },
  {
    match: () => true,
    test: () => null,
    fallback: {
      type: '待分析',
      evidence: '暂无自动匹配的错误模式，请结合孩子的口述思路确认错因',
      question: '你能说说当时是怎么想到这个答案的吗？',
    },
  },
];

/** 为一道错题推断候选错因与询问脚本 */
export function inferCause(mistake) {
  const rule = CAUSE_RULES.find((r) => r.match(mistake));
  const hit = rule?.test(mistake);
  return hit || rule?.fallback || CAUSE_RULES.at(-1).fallback;
}

/** 按知识点聚合，找出反复出现的错误 */
export function groupByKnowledge(mistakes, subject = '') {
  const list = subject ? mistakes.filter((m) => m.subject === subject) : mistakes;
  const map = new Map();
  for (const m of list) {
    const points = m.knowledgePoints?.length ? m.knowledgePoints : ['未分类'];
    for (const p of points) {
      if (!map.has(p)) map.set(p, []);
      map.get(p).push(m);
    }
  }
  return [...map.entries()]
    .map(([point, items]) => ({
      point,
      count: items.length,
      subjects: [...new Set(items.map((i) => i.subject))],
      chapters: [...new Set(items.map((i) => i.chapter))],
      confirmedCauses: [...new Set(items.map((i) => i.cause?.type).filter(Boolean))],
      mistakes: items,
    }))
    .sort((a, b) => b.count - a.count);
}

/** 薄弱知识点排行：反复错 + 未掌握权重更高 */
export function weakPoints(mistakes) {
  return groupByKnowledge(mistakes)
    .map((g) => ({
      ...g,
      score: g.mistakes.reduce((acc, m) => acc + (m.status === 'mastered' ? 0.4 : 1), 0),
    }))
    .sort((a, b) => b.score - a.score);
}

/** 与当前错题相关的历史错题（同知识点优先，其次同章节） */
export function relatedHistory(mistake, all, limit = 5) {
  const pts = new Set(mistake.knowledgePoints || []);
  return all
    .filter((m) => m.id !== mistake.id)
    .map((m) => {
      const shared = (m.knowledgePoints || []).filter((p) => pts.has(p)).length;
      const sameChapter = m.chapter === mistake.chapter ? 1 : 0;
      return { m, score: shared * 10 + sameChapter * 2 };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || String(b.m.createdAt).localeCompare(String(a.m.createdAt)))
    .slice(0, limit)
    .map((x) => x.m);
}

/** 生成学生档案摘要，供 AI 老师辅导前读取 */
export function buildStudentProfile(mistake, all, sessions = []) {
  const related = relatedHistory(mistake, all);
  const weak = weakPoints(all).slice(0, 5);
  const pastSessions = sessions.filter((s) => s.mistakeId === mistake.id).slice(-3);
  return {
    current: {
      question: mistake.question,
      studentAnswer: mistake.studentAnswer,
      knowledgePoints: mistake.knowledgePoints,
      confirmedCause: mistake.cause?.confirmed ? mistake.cause.type : '尚未确认',
    },
    relatedMistakes: related.map((m) => ({ question: m.question, studentAnswer: m.studentAnswer, knowledgePoints: m.knowledgePoints })),
    weakPoints: weak.map((w) => `${w.point}（${w.count} 次）`),
    pastSessions: pastSessions.map((s) => ({ summary: s.summary, mastered: s.mastered })),
  };
}
