// 错题照片识别：压缩图片 → 视觉模型结构化识别 → 人工核对入库
import { chatCompletion, extractJson, hasApiConfig } from './api.js';

const OCR_SYSTEM = `你是「裕哥AI错题本」的错题录入助手。请仔细识别照片中的每一道题，严格只输出 JSON 数组，不要输出任何解释文字。
每个元素包含字段：
- question: 题目原文（保留分数、单位与图表关键信息）
- studentAnswer: 孩子手写的原答案；看不清填 ""
- isCorrect: 布尔值，孩子答案是否正确
- correctAnswer: 正确答案；若无法判断填 ""
- solution: 简明详细的解题过程，用孩子能懂的话
- subject: 学科（数学/语文/英语/物理/化学…）
- grade: 年级，如「小学五年级」，不确定填 ""
- chapter: 章节，如「分数的加减法」
- knowledgePoints: 知识点字符串数组，如 ["分数加法","通分"]
如果图中只有部分题目可辨认，只输出可辨认的题。JSON 必须是合法数组。`;

/** 将上传图片压缩为 data URL，避免 localStorage 爆仓 */
export function compressImage(file, maxSide = 1000, quality = 0.72) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type?.startsWith('image/')) return reject(new Error('请选择图片文件（JPG / PNG / WebP）。'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片解码失败'));
      img.onload = () => {
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

/** 调用视觉模型识别；未配置时明确返回 needsManual，不伪造识别结果 */
export async function recognizeImage(imageDataUrl, settings) {
  if (!hasApiConfig(settings, true)) {
    return {
      ok: false,
      needsManual: true,
      reason: '未配置视觉模型。请填写支持图片输入的模型（如 qwen-vl-max / gpt-4o-mini）以自动识别；也可以直接手动核对下方表单，或点击「载入示例试卷」体验完整流程。',
      items: [],
    };
  }
  try {
    const content = await chatCompletion(settings, {
      vision: true,
      temperature: 0,
      maxTokens: 2400,
      messages: [
        { role: 'system', content: OCR_SYSTEM },
        {
          role: 'user',
          content: [
            { type: 'text', text: '请识别这张错题照片中的全部题目，并按系统要求输出 JSON 数组。' },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        },
      ],
    });
    const parsed = extractJson(content);
    const items = Array.isArray(parsed) ? parsed : (parsed?.items || parsed?.questions || []);
    const valid = items
      .filter((x) => x && typeof x === 'object' && x.question)
      .map((x) => ({
        question: String(x.question).trim(),
        studentAnswer: String(x.studentAnswer || '').trim(),
        isCorrect: x.isCorrect === true || x.isCorrect === 'true',
        correctAnswer: String(x.correctAnswer || '').trim(),
        solution: String(x.solution || '').trim(),
        subject: String(x.subject || '数学').trim(),
        grade: String(x.grade || '').trim(),
        chapter: String(x.chapter || '未分类章节').trim(),
        knowledgePoints: Array.isArray(x.knowledgePoints) ? x.knowledgePoints.map(String) : [],
      }));
    if (!valid.length) throw new Error('模型未返回可识别的题目，请换一张更清晰的照片或手动录入。');
    return { ok: true, needsManual: false, items: valid };
  } catch (err) {
    return { ok: false, needsManual: true, reason: err.message, items: [] };
  }
}
