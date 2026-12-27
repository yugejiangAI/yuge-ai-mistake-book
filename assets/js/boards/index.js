// 互动黑板调度器：AI 老师按知识点调用对应可操作组件
import { mountPizza } from './pizza.js';
import { mountMotion } from './motion.js';
import { mountCube } from './cube.js';
import { mountLeverage } from './leverage.js';
import { mountWords } from './words.js';

export const BOARD_META = {
  pizza: { name: '分数披萨', icon: '🍕', desc: '切分披萨演示分数与通分' },
  motion: { name: '行程实验', icon: '🚗', desc: '调速看两车相遇过程' },
  cube: { name: '立体几何', icon: '🧊', desc: '旋转、展开与折叠立方体' },
  leverage: { name: '杠杆原理', icon: '⚖️', desc: '调重量与力臂看平衡' },
  words: { name: '英语单词卡', icon: '🃏', desc: '翻卡学词与例句练习' },
};

const MOUNTS = {
  pizza: mountPizza,
  motion: mountMotion,
  cube: mountCube,
  leverage: mountLeverage,
  words: mountWords,
};

export function mountBoard(key, container, options = {}) {
  if (!container) return null;
  const fn = MOUNTS[key] || MOUNTS.pizza;
  container.innerHTML = '';
  return fn(container, options);
}
