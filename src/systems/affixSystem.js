// src/systems/affixSystem.js
import {
  AFFIX_POOL,
  AFFIX_TRANSFER_CONFIG,
  LOCK_REROLL_SURCHARGE,
  MAXIMIZE_AFFIX_COST,
  PITY_REROLL_CONFIG,
  QUALITY_AFFIX_COUNT,
  REROLL_COST
} from "../data/affixData.js";
import { GEAR_DB } from "../data/itemsData.js";

function pickWeightedAffix() {
  const totalW = AFFIX_POOL.reduce((acc, a) => acc + (a.weight || 1), 0);
  let r = Math.random() * totalW;
  for (const a of AFFIX_POOL) {
    r -= (a.weight || 1);
    if (r <= 0) return a;
  }
  return AFFIX_POOL[0];
}

function rollAffixValue(def, ench = 0) {
  const enchBoost = 1 + Math.max(0, ench) * 0.08;
  const raw = (def.min + Math.random() * (def.max - def.min)) * enchBoost;
  if (def.step) {
    return Number((Math.round(raw / def.step) * def.step).toFixed(1));
  }
  return Math.max(1, Math.round(raw));
}

export function generateGearAffixes(gearId, ench = 0) {
  const tpl = GEAR_DB.find(g => g.id === gearId);
  const count = QUALITY_AFFIX_COUNT[tpl?.q] || 1;
  const usedKeys = new Set();
  const list = [];

  let guard = 0;
  while (list.length < count && guard++ < 40) {
    const def = pickWeightedAffix();
    if (usedKeys.has(def.key)) continue;
    usedKeys.add(def.key);
    list.push({
      key: def.key,
      label: def.label,
      unit: def.unit || "",
      value: rollAffixValue(def, ench)
    });
  }
  return list;
}

export function ensureGearAffixes(item) {
  if (!item || typeof item !== "object") return [];
  if (!Array.isArray(item.affixes) || item.affixes.length === 0) {
    item.affixes = generateGearAffixes(item.id, item.ench || 0);
  }
  return item.affixes;
}

export function getRerollCost(item) {
  const ench = item?.ench || 0;
  return {
    gold: REROLL_COST.goldBase + ench * REROLL_COST.goldPerEnch,
    stone: REROLL_COST.stoneCost
  };
}

export function rerollGearAffixes(state, targetItem, mode = "gold") {
  if (!targetItem || typeof targetItem !== "object") {
    return { ok: false, message: "找不到可洗鍊的裝備", affixes: [] };
  }

  const tpl = GEAR_DB.find(g => g.id === targetItem.id);
  const name = tpl?.name || targetItem.id;
  const cost = getRerollCost(targetItem);
  state.items = state.items && typeof state.items === "object" ? state.items : {};

  if (mode === "stone") {
    const curStone = state.items.rerollStone || 0;
    if (curStone < cost.stone) {
      return { ok: false, message: `洗鍊石不足（需要 ${cost.stone} 顆，目前 ${curStone} 顆）`, affixes: ensureGearAffixes(targetItem) };
    }
    state.items.rerollStone = curStone - cost.stone;
  } else {
    const curGold = state.gold || 0;
    if (curGold < cost.gold) {
      return { ok: false, message: `金幣不足（洗鍊需 ${cost.gold.toLocaleString()} 金幣，目前 ${curGold.toLocaleString()}）`, affixes: ensureGearAffixes(targetItem) };
    }
    state.gold = curGold - cost.gold;
  }

  targetItem.affixes = generateGearAffixes(targetItem.id, targetItem.ench || 0);
  const payText = mode === "stone" ? `洗鍊石 ×${cost.stone}` : `${cost.gold.toLocaleString()} 金幣`;

  return {
    ok: true,
    affixes: targetItem.affixes,
    message: `消耗 ${payText} 重骰「${name} +${targetItem.ench || 0}」詞條 → ${formatAffixList(targetItem.affixes)}`
  };
}

function normalizeLockedSet(lockedKeys) {
  if (!lockedKeys) return new Set();
  if (lockedKeys instanceof Set) return new Set(lockedKeys);
  if (Array.isArray(lockedKeys)) return new Set(lockedKeys);
  return new Set();
}

export function getSelectiveRerollCost(item, lockedKeys = []) {
  const base = getRerollCost(item);
  const affixes = ensureGearAffixes(item);
  const lockedSet = normalizeLockedSet(lockedKeys);
  const lockedCount = affixes.filter(a => lockedSet.has(a.key)).length;
  const unlockedCount = Math.max(0, affixes.length - lockedCount);

  return {
    lockedCount,
    unlockedCount,
    gold: base.gold + lockedCount * LOCK_REROLL_SURCHARGE.goldPerLocked,
    stone: base.stone + lockedCount * LOCK_REROLL_SURCHARGE.stonePerLocked
  };
}

export function rerollUnlockedAffixes(state, targetItem, lockedKeys = [], mode = "gold") {
  if (!targetItem || typeof targetItem !== "object") {
    return { ok: false, message: "找不到可洗鍊的裝備", affixes: [] };
  }

  const currentAffixes = ensureGearAffixes(targetItem);
  const lockedSet = normalizeLockedSet(lockedKeys);
  const lockedList = currentAffixes.filter(a => lockedSet.has(a.key));
  const unlockedCount = currentAffixes.length - lockedList.length;

  if (unlockedCount <= 0) {
    return { ok: false, message: "所有詞條皆已鎖定，請至少解鎖 1 條詞條再重骰", affixes: currentAffixes };
  }

  const tpl = GEAR_DB.find(g => g.id === targetItem.id);
  const name = tpl?.name || targetItem.id;
  const cost = getSelectiveRerollCost(targetItem, lockedSet);
  state.items = state.items && typeof state.items === "object" ? state.items : {};

  if (mode === "stone") {
    const curStone = state.items.rerollStone || 0;
    if (curStone < cost.stone) {
      return { ok: false, message: `洗鍊石不足（鎖定 ${cost.lockedCount} 條需 ${cost.stone} 顆，目前 ${curStone} 顆）`, affixes: currentAffixes };
    }
    state.items.rerollStone = curStone - cost.stone;
  } else {
    const curGold = state.gold || 0;
    if (curGold < cost.gold) {
      return { ok: false, message: `金幣不足（鎖定 ${cost.lockedCount} 條需 ${cost.gold.toLocaleString()} 金幣，目前 ${curGold.toLocaleString()}）`, affixes: currentAffixes };
    }
    state.gold = curGold - cost.gold;
  }

  const usedKeys = new Set(lockedList.map(a => a.key));
  const rerolledList = [];
  let guard = 0;

  while (rerolledList.length < unlockedCount && guard++ < 60) {
    const def = pickWeightedAffix();
    if (usedKeys.has(def.key)) continue;
    usedKeys.add(def.key);
    rerolledList.push({
      key: def.key,
      label: def.label,
      unit: def.unit || "",
      value: rollAffixValue(def, targetItem.ench || 0)
    });
  }

  let nextIdx = 0;
  targetItem.affixes = currentAffixes.map(orig => {
    if (lockedSet.has(orig.key)) return orig;
    return rerolledList[nextIdx++] || orig;
  });

  const payText = mode === "stone" ? `洗鍊石 ×${cost.stone}` : `${cost.gold.toLocaleString()} 金幣`;

  return {
    ok: true,
    affixes: targetItem.affixes,
    message: `消耗 ${payText}（鎖定 ${cost.lockedCount} 條、重骰 ${unlockedCount} 條）更新「${name} +${targetItem.ench || 0}」→ ${formatAffixList(targetItem.affixes)}`
  };
}

export function getAffixMaxForItem(affixKey, ench = 0) {
  const def = AFFIX_POOL.find(a => a.key === affixKey);
  if (!def) return 0;
  const enchBoost = 1 + Math.max(0, ench) * 0.08;
  const rawMax = def.max * enchBoost;
  if (def.step) {
    return Number((Math.round(rawMax / def.step) * def.step).toFixed(1));
  }
  return Math.max(1, Math.round(rawMax));
}

export function getMaximizeAffixCost(item) {
  const ench = item?.ench || 0;
  return {
    gold: MAXIMIZE_AFFIX_COST.goldBase + ench * MAXIMIZE_AFFIX_COST.goldPerEnch,
    stone: MAXIMIZE_AFFIX_COST.stoneCost
  };
}

export function maximizeSingleAffix(state, targetItem, affixKey, mode = "gold") {
  if (!targetItem || typeof targetItem !== "object") {
    return { ok: false, message: "找不到可淬鍊的裝備" };
  }

  const affixes = ensureGearAffixes(targetItem);
  const targetAffix = affixes.find(a => a.key === affixKey);
  if (!targetAffix) {
    return { ok: false, message: "該裝備上找不到指定的詞條" };
  }

  const maxVal = getAffixMaxForItem(affixKey, targetItem.ench || 0);
  if ((Number(targetAffix.value) || 0) >= maxVal) {
    return { ok: false, message: `「${targetAffix.label}」已達當前強化上限（+${maxVal}${targetAffix.unit || ""}）` };
  }

  const tpl = GEAR_DB.find(g => g.id === targetItem.id);
  const name = tpl?.name || targetItem.id;
  const cost = getMaximizeAffixCost(targetItem);
  state.items = state.items && typeof state.items === "object" ? state.items : {};

  if (mode === "stone") {
    const curStone = state.items.rerollStone || 0;
    if (curStone < cost.stone) {
      return { ok: false, message: `洗鍊石不足（詞條升頂需 ${cost.stone} 顆，目前 ${curStone} 顆）` };
    }
    state.items.rerollStone = curStone - cost.stone;
  } else {
    const curGold = state.gold || 0;
    if (curGold < cost.gold) {
      return { ok: false, message: `金幣不足（詞條升頂需 ${cost.gold.toLocaleString()} 金幣，目前 ${curGold.toLocaleString()}）` };
    }
    state.gold = curGold - cost.gold;
  }

  const oldVal = targetAffix.value;
  targetAffix.value = maxVal;
  const payText = mode === "stone" ? `洗鍊石 ×${cost.stone}` : `${cost.gold.toLocaleString()} 金幣`;

  return {
    ok: true,
    affixes,
    message: `消耗 ${payText} 淬鍊「${name} +${targetItem.ench || 0}」的【${targetAffix.label}】：+${oldVal}${targetAffix.unit || ""} → 滿值 +${maxVal}${targetAffix.unit || ""}`
  };
}

export function pityRerollGearAffixes(state, targetItem, mode = "gold") {
  if (!targetItem || typeof targetItem !== "object") {
    return { ok: false, message: "找不到可洗鍊的裝備", affixes: [] };
  }

  const tpl = GEAR_DB.find(g => g.id === targetItem.id);
  const name = tpl?.name || targetItem.id;
  const count = QUALITY_AFFIX_COUNT[tpl?.q] || 1;
  const baseCost = getRerollCost(targetItem);
  const goldFee = Math.round(baseCost.gold * PITY_REROLL_CONFIG.goldMultiplier);
  const stoneFee = PITY_REROLL_CONFIG.stoneCost;
  state.items = state.items && typeof state.items === "object" ? state.items : {};

  if (mode === "stone") {
    const curStone = state.items.rerollStone || 0;
    if (curStone < stoneFee) {
      return { ok: false, message: `洗鍊石不足（保底重骰需 ${stoneFee} 顆，目前 ${curStone} 顆）`, affixes: ensureGearAffixes(targetItem) };
    }
    state.items.rerollStone = curStone - stoneFee;
  } else {
    const curGold = state.gold || 0;
    if (curGold < goldFee) {
      return { ok: false, message: `金幣不足（保底重骰需 ${goldFee.toLocaleString()} 金幣，目前 ${curGold.toLocaleString()}）`, affixes: ensureGearAffixes(targetItem) };
    }
    state.gold = curGold - goldFee;
  }

  state.affixPityCount = (state.affixPityCount || 0) + 1;
  const hitFullPity = state.affixPityCount >= PITY_REROLL_CONFIG.pityThreshold;
  if (hitFullPity) state.affixPityCount = 0;

  const usedKeys = new Set();
  const nextAffixes = [];
  let guard = 0;

  while (nextAffixes.length < count && guard++ < 50) {
    const def = pickWeightedAffix();
    if (usedKeys.has(def.key)) continue;
    usedKeys.add(def.key);

    const maxVal = getAffixMaxForItem(def.key, targetItem.ench || 0);
    let val;
    if (hitFullPity && nextAffixes.length === 0) {
      val = maxVal;
    } else {
      const enchBoost = 1 + Math.max(0, targetItem.ench || 0) * 0.08;
      const highMin = (def.min + (def.max - def.min) * PITY_REROLL_CONFIG.minRatio) * enchBoost;
      const raw = highMin + Math.random() * Math.max(0, maxVal - highMin);
      val = def.step
        ? Number((Math.round(raw / def.step) * def.step).toFixed(1))
        : Math.max(1, Math.round(raw));
      val = Math.min(maxVal, val);
    }

    nextAffixes.push({ key: def.key, label: def.label, unit: def.unit || "", value: val });
  }

  targetItem.affixes = nextAffixes;
  const payText = mode === "stone" ? `洗鍊石 ×${stoneFee}` : `${goldFee.toLocaleString()} 金幣`;
  const pityNote = hitFullPity
    ? "【觸發大保底：首條頂值！】"
    : `（大保底進度 ${state.affixPityCount}/${PITY_REROLL_CONFIG.pityThreshold}）`;

  return {
    ok: true,
    hitFullPity,
    affixes: targetItem.affixes,
    message: `消耗 ${payText} 保底重骰「${name} +${targetItem.ench || 0}」${pityNote} → ${formatAffixList(targetItem.affixes)}`
  };
}

export function getAffixTransferPreview(state, sourceIdx, targetIdx, opts = {}) {
  const inv = Array.isArray(state.inv) ? state.inv : [];
  const consumeSource = Boolean(opts.consumeSource);

  if (sourceIdx === targetIdx) {
    return { ok: false, reason: "來源與目標不能是同一件裝備" };
  }

  const srcItem = inv[sourceIdx];
  const dstItem = inv[targetIdx];
  if (!srcItem || !dstItem) {
    return { ok: false, reason: "請先選擇有效的來源與目標裝備" };
  }

  const srcTpl = GEAR_DB.find(g => g.id === srcItem.id);
  const dstTpl = GEAR_DB.find(g => g.id === dstItem.id);
  if (!srcTpl || !dstTpl) {
    return { ok: false, reason: "找不到裝備模板資料" };
  }

  if (AFFIX_TRANSFER_CONFIG.requireSameCategory && srcTpl.cat !== dstTpl.cat) {
    return { ok: false, reason: `裝備類別不符（無法將「${srcTpl.cat}」詞條轉移至「${dstTpl.cat}」）` };
  }

  const srcAffixes = ensureGearAffixes(srcItem);
  if (srcAffixes.length === 0) {
    return { ok: false, reason: "來源裝備目前沒有可轉移的詞條" };
  }

  const maxSlots = QUALITY_AFFIX_COUNT[dstTpl.q] || 1;
  const inheritedAffixes = srcAffixes.slice(0, maxSlots).map(a => ({ ...a }));

  const discount = consumeSource ? AFFIX_TRANSFER_CONFIG.consumeDiscountRatio : 1;
  const rawGold = AFFIX_TRANSFER_CONFIG.goldBase + inheritedAffixes.length * AFFIX_TRANSFER_CONFIG.goldPerAffix;
  const goldFee = Math.max(100, Math.round(rawGold * discount));
  const stoneFee = Math.max(1, Math.round(AFFIX_TRANSFER_CONFIG.stoneCost * discount));

  return {
    ok: true,
    srcName: `${srcTpl.name} +${srcItem.ench || 0}`,
    dstName: `${dstTpl.name} +${dstItem.ench || 0}`,
    inheritedAffixes,
    truncatedCount: Math.max(0, srcAffixes.length - inheritedAffixes.length),
    goldFee,
    stoneFee,
    consumeSource
  };
}

export function transferGearAffixes(state, sourceIdx, targetIdx, opts = {}) {
  const mode = opts.mode === "stone" ? "stone" : "gold";
  const consumeSource = Boolean(opts.consumeSource);
  const preview = getAffixTransferPreview(state, sourceIdx, targetIdx, { consumeSource });

  if (!preview.ok) return { ok: false, message: preview.reason };

  state.items = state.items && typeof state.items === "object" ? state.items : {};

  if (mode === "stone") {
    const curStone = state.items.rerollStone || 0;
    if (curStone < preview.stoneFee) {
      return { ok: false, message: `洗鍊石不足（詞條轉移需 ${preview.stoneFee} 顆，目前 ${curStone} 顆）` };
    }
    state.items.rerollStone = curStone - preview.stoneFee;
  } else {
    const curGold = state.gold || 0;
    if (curGold < preview.goldFee) {
      return { ok: false, message: `金幣不足（詞條轉移需 ${preview.goldFee.toLocaleString()} 金幣，目前 ${curGold.toLocaleString()}）` };
    }
    state.gold = curGold - preview.goldFee;
  }

  const dstItem = state.inv[targetIdx];
  const srcItem = state.inv[sourceIdx];
  dstItem.affixes = preview.inheritedAffixes;

  let sourceOutcomeText = "";
  if (consumeSource) {
    for (const slot of Object.keys(state.eq || {})) {
      if (state.eq[slot] === srcItem) delete state.eq[slot];
    }
    state.inv.splice(sourceIdx, 1);
    sourceOutcomeText = "（來源裝備已作為材料消耗）";
  } else {
    srcItem.affixes = generateGearAffixes(srcItem.id, srcItem.ench || 0);
    sourceOutcomeText = "（來源裝備已保留並重置為初始詞條）";
  }

  const payText = mode === "stone" ? `洗鍊石 ×${preview.stoneFee}` : `${preview.goldFee.toLocaleString()} 金幣`;
  const truncNote = preview.truncatedCount > 0 ? `（因目標品質上限，截取前 ${preview.inheritedAffixes.length} 條）` : "";

  return {
    ok: true,
    affixes: dstItem.affixes,
    message: `消耗 ${payText} 將「${preview.srcName}」詞條繼承至「${preview.dstName}」${truncNote}${sourceOutcomeText} → ${formatAffixList(dstItem.affixes)}`
  };
}

export function sumAffixBonuses(items = []) {
  const bonus = { atkFlat: 0, mAtkFlat: 0, defFlat: 0, mDefFlat: 0, hpFlat: 0, critPct: 0, shieldFlat: 0 };
  for (const item of items) {
    if (!item || !Array.isArray(item.affixes)) continue;
    for (const af of item.affixes) {
      if (Object.prototype.hasOwnProperty.call(bonus, af.key)) {
        bonus[af.key] += Number(af.value) || 0;
      }
    }
  }
  return bonus;
}

export function formatAffixList(affixes = []) {
  if (!Array.isArray(affixes) || affixes.length === 0) return "無附加詞條";
  return affixes.map(a => `${a.label} +${a.value}${a.unit || ""}`).join("、");
}
