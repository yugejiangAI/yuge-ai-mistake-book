// 本地数据层：localStorage 持久化、导入导出、复习排期
import { createDemoData } from './seed.js';
import { nextReviewDate, todayISO, uid } from './core.js';

const STORAGE_KEY = 'yuge_ai_mistake_book_v1';

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class Store {
  constructor(storage = (typeof localStorage !== 'undefined' ? localStorage : null)) {
    this.storage = storage;
    this.listeners = new Set();
    this.data = this.load();
  }

  load() {
    try {
      const raw = this.storage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.mistakes)) {
          parsed.settings ||= { api: { baseUrl: '', model: '', key: '', visionModel: '' } };
          parsed.settings.api ||= { baseUrl: '', model: '', key: '', visionModel: '' };
          parsed.sessions ||= [];
          return parsed;
        }
      }
    } catch { /* 损坏则回退示例数据 */ }
    const demo = createDemoData();
    this.persist(demo);
    return demo;
  }

  persist(data = this.data) {
    try { this.storage?.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { /* 隐私模式或空间不足 */ }
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.persist();
    for (const fn of this.listeners) fn(this.data);
  }

  get settings() { return this.data.settings; }
  get mistakes() { return this.data.mistakes; }
  get sessions() { return this.data.sessions; }

  saveSettings(patch) {
    this.data.settings = { ...this.data.settings, ...patch, api: { ...this.data.settings.api, ...(patch.api || {}) } };
    this.emit();
  }

  getMistake(id) { return this.mistakes.find((m) => m.id === id) || null; }

  addMistake(input) {
    const now = new Date().toISOString();
    const item = {
      id: uid('m'),
      createdAt: now,
      updatedAt: now,
      subject: input.subject || '数学',
      grade: input.grade || this.data.student?.grade || '小学五年级',
      chapter: input.chapter || '未分类章节',
      knowledgePoints: Array.isArray(input.knowledgePoints) ? input.knowledgePoints : [],
      question: String(input.question || '').trim(),
      studentAnswer: String(input.studentAnswer || '').trim(),
      correctAnswer: String(input.correctAnswer || '').trim(),
      solution: String(input.solution || '').trim(),
      imageDataUrl: input.imageDataUrl || '',
      source: input.source || 'manual',
      status: 'pending',
      cause: input.cause || { type: '', evidence: '', confirmed: false, note: '' },
      review: { stage: 0, nextAt: nextReviewDate(0), lastAt: null, history: [] },
    };
    this.mistakes.unshift(item);
    this.emit();
    return item;
  }

  updateMistake(id, patch) {
    const m = this.getMistake(id);
    if (!m) return null;
    Object.assign(m, patch, { updatedAt: new Date().toISOString() });
    this.emit();
    return m;
  }

  deleteMistake(id) {
    const idx = this.mistakes.findIndex((m) => m.id === id);
    if (idx < 0) return false;
    this.mistakes.splice(idx, 1);
    this.emit();
    return true;
  }

  markReviewed(id, remembered) {
    const m = this.getMistake(id);
    if (!m) return null;
    const stage = remembered ? Math.min((m.review?.stage || 0) + 1, 5) : 0;
    const today = todayISO();
    m.review = {
      stage,
      nextAt: nextReviewDate(stage, today),
      lastAt: today,
      history: [...(m.review?.history || []), today],
    };
    if (remembered && stage >= 3) m.status = 'mastered';
    if (!remembered) m.status = 'pending';
    m.updatedAt = new Date().toISOString();
    this.emit();
    return m;
  }

  addSession(session) {
    const item = {
      id: uid('s'),
      startedAt: new Date().toISOString(),
      mistakeId: session.mistakeId || null,
      knowledgePoint: session.knowledgePoint || '',
      board: session.board || '',
      summary: session.summary || '',
      mastered: Boolean(session.mastered),
      messages: session.messages || [],
    };
    this.sessions.unshift(item);
    this.emit();
    return item;
  }

  /** 导出备份：剔除 API 密钥与图片体积过大的字段可选保留 */
  exportData() {
    const data = clone(this.data);
    if (data.settings?.api) data.settings.api.key = '';
    return JSON.stringify(data, null, 2);
  }

  importData(json, mode = 'merge') {
    const parsed = typeof json === 'string' ? JSON.parse(json) : json;
    if (!parsed || !Array.isArray(parsed.mistakes)) throw new Error('备份文件格式不正确：缺少 mistakes 数组。');
    if (mode === 'replace') {
      const key = this.data.settings?.api?.key || '';
      this.data = { ...parsed, settings: { ...(parsed.settings || {}), api: { ...(parsed.settings?.api || {}), key } } };
    } else {
      const ids = new Set(this.mistakes.map((m) => m.id));
      for (const m of parsed.mistakes) {
        if (!ids.has(m.id)) { this.mistakes.unshift(m); ids.add(m.id); }
      }
      this.data.sessions = [...(parsed.sessions || []), ...this.data.sessions];
    }
    this.emit();
    return this.mistakes.length;
  }

  resetDemo() {
    const key = this.data.settings?.api?.key || '';
    this.data = createDemoData();
    this.data.settings.api.key = key;
    this.emit();
  }
}
