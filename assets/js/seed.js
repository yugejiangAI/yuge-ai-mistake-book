// 示例错题库：一张试卷 4 道题，3 道做错、1 道正确的测试场景

export const DEMO_SCAN = [
  {
    id: 'demo_1',
    subject: '数学', grade: '小学五年级', chapter: '分数的加减法',
    knowledgePoints: ['分数加法', '通分'],
    question: '1/2 + 1/3 = ?',
    studentAnswer: '2/5',
    correctAnswer: '5/6',
    solution: '1/2 和 1/3 的分母不同，分数单位不一样，不能直接相加。先通分：1/2 = 3/6，1/3 = 2/6，所以 3/6 + 2/6 = 5/6。',
    isCorrect: false,
  },
  {
    id: 'demo_2',
    subject: '数学', grade: '小学五年级', chapter: '分数的加减法',
    knowledgePoints: ['分数加法', '通分'],
    question: '2/3 + 1/4 = ?',
    studentAnswer: '3/7',
    correctAnswer: '11/12',
    solution: '2/3 和 1/4 的分母不同，最小公倍数是 12。2/3 = 8/12，1/4 = 3/12，所以 8/12 + 3/12 = 11/12。',
    isCorrect: false,
  },
  {
    id: 'demo_3',
    subject: '数学', grade: '小学五年级', chapter: '分数的加减法',
    knowledgePoints: ['分数加法', '通分'],
    question: '3/5 + 1/4 = ?',
    studentAnswer: '4/9',
    correctAnswer: '17/20',
    solution: '5 和 4 的最小公倍数是 20。3/5 = 12/20，1/4 = 5/20，所以 12/20 + 5/20 = 17/20。',
    isCorrect: false,
  },
  {
    id: 'demo_4',
    subject: '数学', grade: '小学五年级', chapter: '分数的加减法',
    knowledgePoints: ['同分母分数加法'],
    question: '1/4 + 1/4 = ?',
    studentAnswer: '1/2',
    correctAnswer: '1/2',
    solution: '分母相同，分子直接相加：1/4 + 1/4 = 2/4 = 1/2。做对了！',
    isCorrect: true,
  },
];

export function createDemoData() {
  const base = new Date();
  const iso = (offsetDays) => {
    const d = new Date(base);
    d.setDate(d.getDate() + offsetDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const make = (item, offsetDays, overrides = {}) => ({
    id: `seed_${item.id}`,
    createdAt: `${iso(offsetDays)}T10:20:00`,
    updatedAt: `${iso(offsetDays)}T10:20:00`,
    subject: item.subject,
    grade: item.grade,
    chapter: item.chapter,
    knowledgePoints: item.knowledgePoints,
    question: item.question,
    studentAnswer: item.studentAnswer,
    correctAnswer: item.correctAnswer,
    solution: item.solution,
    imageDataUrl: '',
    source: 'demo',
    status: 'pending',
    cause: { type: '', evidence: '', confirmed: false, note: '' },
    review: { stage: 0, nextAt: iso(offsetDays + 1), lastAt: null, history: [] },
    ...overrides,
  });
  return {
    version: 1,
    student: { name: '同学', grade: '小学五年级' },
    settings: {
      api: { baseUrl: '', model: '', key: '', visionModel: '' },
      theme: 'light',
    },
    mistakes: [
      make(DEMO_SCAN[0], -6, {
        cause: { type: '分子分母分别相加（未通分）', evidence: '原答案 2/5 的分子 = 1+1，分母 = 2+3，符合「分子加分子、分母加分母」的典型特征', confirmed: true, note: '孩子自己确认：当时以为直接上下相加就行' },
        review: { stage: 1, nextAt: iso(0), lastAt: iso(-4), history: [iso(-4)] },
      }),
      make(DEMO_SCAN[1], -2, {
        cause: { type: '分子分母分别相加', evidence: '原答案 3/7 的分子 = 2+1，分母 = 3+4，与 1/2+1/3 的错误模式一致', confirmed: false, note: '' },
        review: { stage: 0, nextAt: iso(0), lastAt: null, history: [] },
      }),
      make(DEMO_SCAN[2], 0, {
        cause: { type: '分子分母分别相加', evidence: '原答案 4/9 的分子 = 3+1，分母 = 5+4，同一类错误第三次出现', confirmed: false, note: '' },
        review: { stage: 0, nextAt: iso(1), lastAt: null, history: [] },
      }),
    ],
    sessions: [],
  };
}

export const DEMO_PRACTICE_IMAGE_NOTE = '示例试卷：4 道题中 3 道做错（1/2+1/3、2/3+1/4、3/5+1/4），1 道正确（1/4+1/4）。';
