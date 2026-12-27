// 间隔复习：艾宾浩斯式 1 / 2 / 4 / 7 / 15 / 30 天排期
import { REVIEW_INTERVALS, todayISO } from './core.js';

export function dueMistakes(mistakes, today = todayISO()) {
  return mistakes
    .filter((m) => m.status !== 'mastered' && (m.review?.nextAt || today) <= today)
    .sort((a, b) => String(a.review?.nextAt || '').localeCompare(String(b.review?.nextAt || '')));
}

export function upcomingMistakes(mistakes, today = todayISO()) {
  return mistakes
    .filter((m) => (m.review?.nextAt || today) > today)
    .sort((a, b) => String(a.review?.nextAt).localeCompare(String(b.review?.nextAt)));
}

export function reviewStats(mistakes, today = todayISO()) {
  const due = dueMistakes(mistakes, today);
  const mastered = mistakes.filter((m) => m.status === 'mastered').length;
  return {
    total: mistakes.length,
    due: due.length,
    mastered,
    upcoming: mistakes.length - due.length - mastered,
    intervals: REVIEW_INTERVALS,
  };
}
