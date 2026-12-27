// 纯函数工具集：数学计算、分数解析、日期与通用辅助（浏览器与 Node 共用）

export function gcd(a, b) {
  a = Math.abs(Math.trunc(a));
  b = Math.abs(Math.trunc(b));
  while (b) { [a, b] = [b, a % b]; }
  return a || 1;
}

export function lcm(a, b) {
  return Math.abs(Math.trunc(a) * Math.trunc(b)) / gcd(a, b);
}

/** 解析分数字符串，支持 "3/4"、"1 1/2"、"0.5"、整数 */
export function parseFraction(input) {
  if (typeof input === 'number') {
    if (!Number.isFinite(input)) return null;
    const s = String(input);
    if (!s.includes('.')) return { n: Math.trunc(input), d: 1 };
    const decimals = s.split('.')[1].length;
    const scale = 10 ** decimals;
    const n = Math.round(input * scale);
    return reduce(n, scale);
  }
  const s = String(input ?? '').trim().replace(/\s+/g, ' ');
  if (!s) return null;
  const mixed = s.match(/^(-?\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (mixed) {
    const [, whole, n, d] = mixed;
    if (Number(d) === 0) return null;
    const sign = whole.startsWith('-') ? -1 : 1;
    return reduce(sign * (Math.abs(Number(whole)) * Number(d) + Number(n)), Number(d));
  }
  const frac = s.match(/^(-?\d+)\s*\/\s*(-?\d+)$/);
  if (frac) {
    const n = Number(frac[1]);
    const d = Number(frac[2]);
    if (d === 0) return null;
    return reduce(n, d);
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return parseFraction(Number(s));
  return null;
}

export function reduce(n, d) {
  if (d === 0) return null;
  if (d < 0) { n = -n; d = -d; }
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}

export function addFractions(a, b) {
  const fa = typeof a === 'string' || typeof a === 'number' ? parseFraction(a) : a;
  const fb = typeof b === 'string' || typeof b === 'number' ? parseFraction(b) : b;
  if (!fa || !fb) return null;
  const denom = lcm(fa.d, fb.d);
  return {
    n: fa.n * (denom / fa.d) + fb.n * (denom / fb.d),
    d: denom,
    result: reduce(fa.n * (denom / fa.d) + fb.n * (denom / fb.d), denom),
    commonDenom: denom,
    partsA: fa.n * (denom / fa.d),
    partsB: fb.n * (denom / fb.d),
  };
}

export function formatFraction(frac) {
  if (!frac) return '';
  if (frac.d === 1) return String(frac.n);
  const abs = Math.abs(frac.n);
  if (abs > frac.d) {
    const whole = Math.trunc(abs / frac.d);
    const rem = abs % frac.d;
    const sign = frac.n < 0 ? '-' : '';
    return rem ? `${sign}${whole} ${rem}/${frac.d}` : `${sign}${whole}`;
  }
  return `${frac.n}/${frac.d}`;
}

export function fractionEquals(a, b) {
  const fa = (a && typeof a === 'object') ? reduce(a.n, a.d) : parseFraction(a);
  const fb = (b && typeof b === 'object') ? reduce(b.n, b.d) : parseFraction(b);
  if (!fa || !fb) return false;
  return fa.n * fb.d === fb.n * fa.d;
}

/** 相向而行相遇问题：返回相遇时间、相遇点距 A 地距离 */
export function meeting(distance, speedA, speedB) {
  if (distance <= 0 || speedA <= 0 || speedB <= 0) return null;
  const time = distance / (speedA + speedB);
  return { time, fromA: speedA * time, fromB: speedB * time };
}

/** 杠杆平衡：F1 * L1 === F2 * L2 */
export function lever(forceA, armA, forceB, armB) {
  const left = forceA * armA;
  const right = forceB * armB;
  return { left, right, balanced: Math.abs(left - right) < 1e-9, diff: left - right };
}

export const REVIEW_INTERVALS = [1, 2, 4, 7, 15, 30];

export function addDays(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function todayISO(now = new Date()) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  // 使用本地日期，避免 UTC 偏移导致跨日
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function nextReviewDate(stage, baseDate = todayISO()) {
  const idx = Math.min(Math.max(Number(stage) || 0, 0), REVIEW_INTERVALS.length - 1);
  return addDays(baseDate, REVIEW_INTERVALS[idx]);
}

export function uid(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[ch]));
}

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}
