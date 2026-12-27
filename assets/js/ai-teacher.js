// AI 一对一老师：苏格拉底式引导 + 可选 OpenAI 兼容模型 + 离线本地引导引擎
import { buildStudentProfile } from './analysis.js';
import { chatCompletion, extractJson, hasApiConfig } from './api.js';
import { addFractions, formatFraction, parseFraction } from './core.js';

export const TEACHER_SYSTEM = `你是「裕哥AI错题本」里孩子的专属 AI 一对一老师，性格温和、耐心、爱用直观类比。
工作规则（必须严格遵守）：
1. 辅导前先读取系统给出的学生档案：当前错题、相关历史错题、已确认的错因、薄弱知识点与既往辅导记录。
2. 【绝不一上来公布答案】第一轮必须先询问孩子对这道题是怎么想的、当时怎么算的。
3. 根据孩子的回答逐步给提示，一次只推进一小步；每次尽量以一个问题结尾，引导孩子自己说出结论。
4. 孩子不理解时，换一种更简单、更直观的方式讲（例如切披萨、画线段、动手调参数），不要直接给公式结论。
5. 需要用到互动黑板时，在回复末尾单独写一行标记：[[BOARD:pizza]]、[[BOARD:motion]]、[[BOARD:cube]]、[[BOARD:leverage]] 或 [[BOARD:words]]。标记会被界面解析成右侧可操作组件，不要在正文中解释这个标记。
6. 当孩子自己推导出正确答案后，再用一句话点明背后的数学概念（如「把分母变成一样大的过程叫通分」），然后建议做几道变式题检验。
7. 每次回复控制在 120 字以内，多用短句，像面对面聊天，不要列长清单。
8. 不记录、不索要孩子姓名、学校等个人信息。`;

const BOARD_MARK = /\[\[BOARD:(pizza|motion|cube|leverage|words)\]\]/;

export function pickLocalScript(mistake) {
  const text = `${mistake.knowledgePoints?.join(' ') || ''} ${mistake.chapter || ''} ${mistake.question || ''}`;
  if (/分数|通分|分数加|分数减/.test(text)) return 'fraction';
  if (/相遇|行程|速度|路程/.test(text)) return 'motion';
  if (/立方体|正方体|展开|折叠|立体几何/.test(text)) return 'cube';
  if (/杠杆|力矩|平衡/.test(text)) return 'leverage';
  if (/浮力|密度/.test(text)) return 'buoyancy';
  if (/英语|单词|语法/.test(text)) return 'words';
  return 'generic';
}

/** 离线引导脚本：按学生回答动态推进，绝不直接给答案 */
export const LOCAL_SCRIPTS = {
  fraction: {
    board: 'pizza',
    steps: [
      {
        text: '先别急着改答案～你能告诉我，为什么你觉得这道题的答案是 {studentAnswer} 吗？当时脑子里是怎么算的？',
        expect: '思路',
      },
      {
        text: '那老师请你吃披萨好不好？一个披萨切成两块，另一个切成三块。你觉得这两个披萨切出来的每一块，一样大吗？',
        board: 'pizza',
        expect: '比较大小',
      },
      {
        text: '对啦，1/2 和 1/3 的小块不一样大，所以不能直接把 2 和 3 加起来。想想看：有没有办法把两个披萨都切成一样大的小块呢？右边黑板可以亲手切一切，试试看。',
        board: 'pizza',
        expect: '通分思路',
      },
      {
        text: '你切出来了！原来是 1/2 变成 3 块、1/3 变成 2 块，每小块都是 1/6，合起来正好 5 块，也就是 {correctAnswer}。这个「把披萨切成一样大小」的过程，在数学里就叫通分。',
        board: 'pizza',
        expect: '确认',
      },
      {
        text: '光看披萨还不够，换道题试试！我们不做提示，你自己算一算，看看是不是真的懂了。',
        action: 'practice',
      },
    ],
  },
  motion: {
    board: 'motion',
    steps: [
      { text: '先说说你的想法：两辆车同时相向出发，你打算怎么算出它们什么时候相遇？' },
      { text: '右边黑板上有两辆小车。先猜一猜：如果其中一辆开快一点，相遇点会往哪边挪？再用滑块验证一下。', board: 'motion' },
      { text: '观察得不错！两辆车是「一起」把距离缩短的，所以每分钟缩短的是两车速度的和。试着算算相遇时间和距出发点的距离？', board: 'motion' },
      { text: '相遇时间 = 总距离 ÷ 速度和，相遇点 = 甲车速度 × 相遇时间。接下来做两道变式题检验一下吧。', action: 'practice' },
    ],
  },
  cube: {
    board: 'cube',
    steps: [
      { text: '你先预测一下：把一个立方体展开，最多能看到几种不同的面？哪两个面永远不相邻？' },
      { text: '右边黑板可以拖动旋转、一键展开和折叠。先点「展开」，找一找哪两个面是相对的，再说给我听。', board: 'cube' },
      { text: '找到了！相对的两个面在展开图里中间总是隔着一个面。现在把它们折叠回去，验证你的判断。', board: 'cube' },
      { text: '空间想象靠的是「转一转、拆一拆」。来做几道小练习巩固一下。', action: 'practice' },
    ],
  },
  leverage: {
    board: 'leverage',
    steps: [
      { text: '先猜一猜：两边挂一样重的砝码，杠杆一定平衡吗？说说你的理由。' },
      { text: '右边黑板可以调节重量和离支点的距离。先只改力臂、不改重量，看看杠杆怎么动。', board: 'leverage' },
      { text: '看出来了吧？不只是重量起作用，还要看离支点有多远。试着自己配出一组能让杠杆平衡的数字？', board: 'leverage' },
      { text: '这就是「力 × 力臂」相等才平衡。做两道题检验一下。', action: 'practice' },
    ],
  },
  buoyancy: {
    board: 'motion',
    steps: [
      { text: '先说说：一个大铁块和一个小木块放进水里，谁浮谁沉？你判断的依据是什么？' },
      { text: '物体受到的浮力等于它排开水的重量。比较「物体密度」和「水的密度」，就能判断沉浮。先猜，再用右侧实验验证。', board: 'motion' },
      { text: '密度小于水就浮，大于水就沉。来几道练习看看你掌握没有。', action: 'practice' },
    ],
  },
  words: {
    board: 'words',
    steps: [
      { text: '先别看答案，试着用这个词自己造一个句子，或者说说它和哪个词容易混？' },
      { text: '右边单词卡可以翻面看例句。先点卡片 guess 一下，再翻面核对。', board: 'words' },
      { text: '结合具体句子记单词，比死记拼写牢得多。来做两道填空小练习吧。', action: 'practice' },
    ],
  },
  generic: {
    board: 'pizza',
    steps: [
      { text: '先别急着看答案～你能说说当时是怎么想到 {studentAnswer} 的吗？' },
      { text: '我们把这道题拆成一小步一小步：你觉得第一步应该先算什么？可以先用右侧黑板动手试一试。', board: 'pizza' },
      { text: '思路对了一半，再往前推进一步：这一步的结果和题目条件之间还差什么？' },
      { text: '现在你自己把完整过程说一遍，我帮你看看有没有漏洞。', action: 'practice' },
    ],
  },
};

function fillTemplate(text, mistake) {
  const calc = addFractions(mistake.question.match(/(\d+\/\d+)\s*\+\s*(\d+\/\d+)/)?.slice(1, 3) || []);
  const correct = mistake.correctAnswer || (calc ? formatFraction(calc.result) : '');
  return text
    .replace(/\{studentAnswer\}/g, mistake.studentAnswer || '这个答案')
    .replace(/\{correctAnswer\}/g, correct);
}

function localStepReply(session, userText) {
  const script = LOCAL_SCRIPTS[session.scriptKey] || LOCAL_SCRIPTS.generic;
  const last = script.steps.length - 1;
  const lower = String(userText || '').toLowerCase();
  const confused = /不知道|不会|不懂|没想|忘了|晕/.test(lower);
  if (confused && session.step > 1) {
    // 孩子卡住时：退一步，换更直观的方式，不公布答案
    session.step = Math.max(0, session.step - 2);
  }
  const current = script.steps[Math.min(session.step, last)];
  let text = fillTemplate(current.text, session.mistake);
  if (confused) text = `没关系，我们换个更简单的方式～ ${text}`;
  session.step = Math.min(session.step + 1, last);
  session.turns += 1;
  return {
    text,
    board: current.board || '',
    action: current.action || '',
    finished: session.step >= last && session.turns >= script.steps.length,
    engine: 'local',
  };
}

async function apiReply(session, userText, settings) {
  const profile = buildStudentProfile(session.mistake, session.allMistakes, session.sessions);
  const context = `【学生档案（辅导前必读）】\n${JSON.stringify(profile, null, 2)}\n\n【当前对话轮次】第 ${session.turns + 1} 轮`;
  const messages = [
    { role: 'system', content: TEACHER_SYSTEM },
    { role: 'system', content: context },
    ...session.history.slice(-10).map((m) => ({ role: m.role, content: m.text })),
    { role: 'user', content: userText },
  ];
  const raw = await chatCompletion(settings, { messages, temperature: 0.6, maxTokens: 500 });
  const boardMatch = raw.match(BOARD_MARK);
  const text = raw.replace(BOARD_MARK, '').trim();
  session.turns += 1;
  return {
    text,
    board: boardMatch ? boardMatch[1] : '',
    action: /做几道|试试.*题|换道题|练习/.test(text) ? 'practice' : '',
    finished: false,
    engine: 'api',
  };
}

export function createTeacher(store, hooks = {}) {
  return {
    start(mistakeId) {
      const mistake = store.getMistake(mistakeId);
      if (!mistake) throw new Error('未找到该错题');
      const scriptKey = pickLocalScript(mistake);
      const script = LOCAL_SCRIPTS[scriptKey];
      const profile = buildStudentProfile(mistake, store.mistakes, store.sessions);
      const session = {
        mistakeId,
        mistake,
        scriptKey,
        step: 1,
        turns: 0,
        history: [],
        profile,
        allMistakes: store.mistakes,
        sessions: store.sessions,
        board: script.board,
      };
      const first = fillTemplate(script.steps[0].text, mistake);
      session.history.push({ role: 'assistant', text: first });
      if (hooks.onBoard) hooks.onBoard(script.board, mistake);
      return { session, text: first, board: script.board, engine: hasApiConfig(store.settings) ? 'api' : 'local' };
    },

    async reply(session, userText) {
      const text = String(userText || '').trim();
      if (!text) return { text: '把你的想法打出来吧，哪怕只是一小步～', board: '', action: '' };
      let result;
      const useApi = hasApiConfig(store.settings) && session.turns >= 0;
      if (useApi) {
        try {
          result = await apiReply(session, text, store.settings);
        } catch (err) {
          result = localStepReply(session, text);
          result.notice = `模型调用失败，已切换到本地引导老师：${err.message}`;
        }
      } else {
        result = localStepReply(session, text);
      }
      session.history.push({ role: 'user', text }, { role: 'assistant', text: result.text });
      if (result.board && hooks.onBoard) hooks.onBoard(result.board, session.mistake);
      if (result.action === 'practice' && hooks.onPractice) hooks.onPractice(session.mistake);
      if (hooks.onMessage) hooks.onMessage(result);
      return result;
    },

    finish(session, mastered = false) {
      const summary = session.history.slice(-4).map((m) => `${m.role === 'user' ? '学生' : '老师'}：${m.text}`).join(' / ');
      return store.addSession({
        mistakeId: session.mistakeId,
        knowledgePoint: (session.mistake.knowledgePoints || []).join('、'),
        board: session.board,
        summary: summary.slice(0, 600),
        mastered,
        messages: session.history.slice(-12),
      });
    },
  };
}

/** 轻量连通性测试：验证 Base URL / Key / Model 是否真的可用 */
export async function testConnection(settings) {
  const content = await chatCompletion(settings, {
    temperature: 0,
    maxTokens: 20,
    messages: [{ role: 'user', content: '只回复两个汉字：可用' }],
  });
  return extractJson(content) || content.trim().slice(0, 40);
}
