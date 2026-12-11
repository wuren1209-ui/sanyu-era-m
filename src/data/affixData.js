// src/data/affixData.js
export const AFFIX_POOL = [
  { key: "atkFlat", label: "物理攻擊", unit: "", min: 4, max: 28, weight: 20 },
  { key: "mAtkFlat", label: "魔法攻擊", unit: "", min: 4, max: 26, weight: 16 },
  { key: "defFlat", label: "物理防禦", unit: "", min: 3, max: 22, weight: 20 },
  { key: "mDefFlat", label: "魔法防禦", unit: "", min: 3, max: 18, weight: 15 },
  { key: "hpFlat", label: "最大生命", unit: "", min: 30, max: 260, weight: 18 },
  { key: "critPct", label: "爆擊率", unit: "%", min: 1.0, max: 6.5, step: 0.5, weight: 6 },
  { key: "shieldFlat", label: "聖盾上限", unit: "", min: 15, max: 140, weight: 5 }
];

export const QUALITY_AFFIX_COUNT = {
  一般: 1,
  優良: 1,
  稀有: 2,
  英雄: 2,
  傳說: 3,
  神話: 3
};

export const REROLL_COST = {
  goldBase: 350,
  goldPerEnch: 80,
  stoneCost: 1
};

export const LOCK_REROLL_SURCHARGE = {
  goldPerLocked: 220,
  stonePerLocked: 1
};

export const MAXIMIZE_AFFIX_COST = {
  goldBase: 1200,
  goldPerEnch: 250,
  stoneCost: 3
};

export const PITY_REROLL_CONFIG = {
  minRatio: 0.75,
  pityThreshold: 5,
  goldMultiplier: 2.2,
  stoneCost: 2
};

export const AFFIX_TRANSFER_CONFIG = {
  goldBase: 900,
  goldPerAffix: 400,
  stoneCost: 2,
  consumeDiscountRatio: 0.5,
  requireSameCategory: true
};
