// src/systems/inventorySystem.js
import { GEAR_DB, POTION_WEIGHT } from "../data/itemsData.js";
import { ensureGearAffixes } from "./affixSystem.js";

export const BAG_CAPACITY = 24;
export const STORAGE_CAPACITY = 40;

const QUALITY_BASE_GOLD = {
  一般: 40,
  優良: 80,
  稀有: 180,
  英雄: 420,
  傳說: 950,
  神話: 2200
};

export function calcMaxWeight(state, conStat = 15) {
  const lv = state.level || 1;
  const rebirth = state.rebirth || 0;
  return Math.round(120 + lv * 8 + conStat * 6 + rebirth * 50);
}

export function calcCurrentWeight(state) {
  let w = 0;
  for (const item of state.inv || []) {
    const tpl = GEAR_DB.find(g => g.id === item.id);
    w += tpl?.w ?? 5;
  }
  w += (state.hpPot || 0) * POTION_WEIGHT;
  w += (state.mpPot || 0) * POTION_WEIGHT;
  return w;
}

export function canLootGear(state, gearId, conStat = 15) {
  const inv = state.inv || [];
  if (inv.length >= BAG_CAPACITY) {
    return { ok: false, reason: `背包已滿（${inv.length}/${BAG_CAPACITY}），停止拾取` };
  }
  const tpl = GEAR_DB.find(g => g.id === gearId);
  const addW = tpl?.w ?? 5;
  const curW = calcCurrentWeight(state);
  const maxW = calcMaxWeight(state, conStat);
  if (curW + addW > maxW) {
    return { ok: false, reason: `負重超載（${curW + addW}/${maxW}），停止拾取` };
  }
  return { ok: true, addWeight: addW };
}

export function lootGearToBag(state, gearId, ench = 0, conStat = 15) {
  const check = canLootGear(state, gearId, conStat);
  if (!check.ok) return check;
  const item = { id: gearId, ench };
  ensureGearAffixes(item);
  state.inv.push(item);
  return { ok: true, reason: `拾取成功（+${check.addWeight} 負重）` };
}

function collectEquippedRefs(state) {
  const equippedSet = new Set();
  for (const slot of Object.keys(state.eq || {})) {
    const eqItem = state.eq[slot];
    if (eqItem && typeof eqItem === "object") equippedSet.add(eqItem);
  }
  return equippedSet;
}

export function depositToStorage(state, index) {
  state.storage = state.storage || [];
  if (state.storage.length >= STORAGE_CAPACITY) {
    return { ok: false, reason: `倉庫已滿（${state.storage.length}/${STORAGE_CAPACITY}）` };
  }
  const [moved] = state.inv.splice(index, 1);
  if (!moved) return { ok: false, reason: "找不到該裝備" };
  for (const slot of Object.keys(state.eq || {})) {
    if (state.eq[slot] === moved) delete state.eq[slot];
  }
  state.storage.push(moved);
  return { ok: true, reason: "已將裝備存入倉庫" };
}

export function depositUnequippedToStorage(state) {
  state.inv = Array.isArray(state.inv) ? state.inv : [];
  state.storage = Array.isArray(state.storage) ? state.storage : [];

  const equippedRefs = collectEquippedRefs(state);
  const keptBag = [];
  let movedCount = 0;
  let skippedStorageFull = 0;

  for (const item of state.inv) {
    if (equippedRefs.has(item)) {
      keptBag.push(item);
      continue;
    }
    if (state.storage.length < STORAGE_CAPACITY) {
      state.storage.push(item);
      movedCount++;
    } else {
      keptBag.push(item);
      skippedStorageFull++;
    }
  }

  state.inv = keptBag;

  if (movedCount === 0 && skippedStorageFull === 0) {
    return { ok: false, movedCount: 0, skippedStorageFull: 0, keptEquippedCount: equippedRefs.size, message: "背包中沒有可存入倉庫的非穿戴裝備" };
  }
  if (movedCount === 0 && skippedStorageFull > 0) {
    return { ok: false, movedCount: 0, skippedStorageFull, keptEquippedCount: equippedRefs.size, message: `倉庫已滿（${state.storage.length}/${STORAGE_CAPACITY}），無法存入其餘 ${skippedStorageFull} 件` };
  }

  const fullNote = skippedStorageFull > 0 ? `（倉庫已滿，另有 ${skippedStorageFull} 件留於背包）` : "";
  return {
    ok: true,
    movedCount,
    skippedStorageFull,
    keptEquippedCount: equippedRefs.size,
    message: `一鍵存入 ${movedCount} 件非穿戴裝備至倉庫（倉庫 ${state.storage.length}/${STORAGE_CAPACITY}）${fullNote}`
  };
}

export function withdrawFromStorage(state, index, conStat = 15) {
  state.storage = state.storage || [];
  const item = state.storage[index];
  if (!item) return { ok: false, reason: "倉庫該格無裝備" };
  const check = canLootGear(state, item.id, conStat);
  if (!check.ok) return check;
  state.storage.splice(index, 1);
  state.inv.push(item);
  return { ok: true, reason: "已從倉庫取出至背包" };
}

export function withdrawAllFromStorage(state, conStat = 15) {
  state.inv = Array.isArray(state.inv) ? state.inv : [];
  state.storage = Array.isArray(state.storage) ? state.storage : [];

  if (state.storage.length === 0) {
    return { ok: false, movedCount: 0, stoppedReason: "倉庫目前沒有裝備", remainingCount: 0, message: "倉庫目前沒有可取出的裝備" };
  }

  let movedCount = 0;
  let stoppedReason = null;
  const remainingStorage = [];

  for (const item of state.storage) {
    if (stoppedReason) {
      remainingStorage.push(item);
      continue;
    }
    const check = canLootGear(state, item.id, conStat);
    if (!check.ok) {
      stoppedReason = check.reason;
      remainingStorage.push(item);
      continue;
    }
    state.inv.push(item);
    movedCount++;
  }

  state.storage = remainingStorage;

  if (movedCount === 0) {
    return { ok: false, movedCount: 0, stoppedReason: stoppedReason || "無法取出裝備", remainingCount: state.storage.length, message: `無法取出倉庫裝備：${stoppedReason || "背包或負重已達上限"}` };
  }

  const stopNote = stoppedReason ? `（${stoppedReason}，剩餘 ${state.storage.length} 件保留於倉庫）` : "（倉庫裝備已全數取出）";
  return {
    ok: true,
    movedCount,
    stoppedReason,
    remainingCount: state.storage.length,
    message: `一鍵取出 ${movedCount} 件裝備至背包（背包 ${state.inv.length}/${BAG_CAPACITY}）${stopNote}`
  };
}

export function calcGearSalvageGold(item) {
  if (!item) return 0;
  const tpl = GEAR_DB.find(g => g.id === item.id);
  const base = QUALITY_BASE_GOLD[tpl?.q] ?? 60;
  const enchBonus = (item.ench || 0) * Math.round(base * 0.25 + 25);
  return base + enchBonus;
}

export function previewUnequippedSalvage(state) {
  state.inv = Array.isArray(state.inv) ? state.inv : [];
  const equippedRefs = collectEquippedRefs(state);
  let count = 0;
  let totalGold = 0;
  for (const item of state.inv) {
    if (equippedRefs.has(item)) continue;
    count++;
    totalGold += calcGearSalvageGold(item);
  }
  return { count, totalGold };
}

export function salvageUnequippedGearForGold(state) {
  state.inv = Array.isArray(state.inv) ? state.inv : [];
  const equippedRefs = collectEquippedRefs(state);

  const keptBag = [];
  let salvagedCount = 0;
  let goldEarned = 0;

  for (const item of state.inv) {
    if (equippedRefs.has(item)) {
      keptBag.push(item);
      continue;
    }
    salvagedCount++;
    goldEarned += calcGearSalvageGold(item);
  }

  if (salvagedCount === 0) {
    return { ok: false, salvagedCount: 0, goldEarned: 0, message: "背包中沒有可回收的非穿戴裝備" };
  }

  state.inv = keptBag;
  state.gold = (state.gold || 0) + goldEarned;

  return {
    ok: true,
    salvagedCount,
    goldEarned,
    message: `一鍵回收 ${salvagedCount} 件非穿戴裝備，獲得 +${goldEarned.toLocaleString()} 金幣（已釋放背包空間與負重）`
  };
}

export function scoreGearItem(item) {
  if (!item) return -1;
  const tpl = GEAR_DB.find(g => g.id === item.id);
  if (!tpl) return -1;

  const ench = item.ench || 0;
  const atk = (tpl.atk || 0) + ench * 6;
  const def = (tpl.def || 0) + Math.floor(ench * 3);
  const hp = tpl.hp || 0;
  const setBonus = tpl.set === "arthas" ? 120 : 0;
  const frostBonus = tpl.frost ? 260 : 0;

  return atk * 3.0 + def * 2.5 + hp * 0.35 + setBonus + frostBonus;
}

function isGearUsable(tpl, allowedWeapons = null) {
  if (!tpl || !tpl.sub) return false;
  if (tpl.cat === "武器" && Array.isArray(allowedWeapons) && allowedWeapons.length > 0) {
    return allowedWeapons.includes(tpl.sub);
  }
  return true;
}

export function findBetterBagUpgrades(state, allowedWeapons = null) {
  state.inv = Array.isArray(state.inv) ? state.inv : [];
  state.eq = state.eq && typeof state.eq === "object" ? state.eq : {};

  const bestBySlot = new Map();

  for (const item of state.inv) {
    const tpl = GEAR_DB.find(g => g.id === item.id);
    if (!isGearUsable(tpl, allowedWeapons)) continue;

    const slot = tpl.sub;
    const candidateScore = scoreGearItem(item);
    const currentEq = state.eq[slot];
    const currentScore = currentEq ? scoreGearItem(currentEq) : 0;

    if (candidateScore > currentScore) {
      const existing = bestBySlot.get(slot);
      if (!existing || candidateScore > existing.score) {
        bestBySlot.set(slot, { slot, item, score: candidateScore, prevScore: currentScore });
      }
    }
  }

  return Array.from(bestBySlot.values());
}

export function equipBestFromBag(state, allowedWeapons = null) {
  const upgrades = findBetterBagUpgrades(state, allowedWeapons);
  if (upgrades.length === 0) {
    return { ok: false, equippedCount: 0, equippedNames: [], message: "背包中沒有戰力高於目前穿戴中的可替換裝備" };
  }

  const equippedNames = [];
  for (const up of upgrades) {
    const tpl = GEAR_DB.find(g => g.id === up.item.id);
    state.eq[up.slot] = up.item;
    equippedNames.push(`${tpl?.name || up.item.id} +${up.item.ench || 0}`);
  }

  return {
    ok: true,
    equippedCount: upgrades.length,
    equippedNames,
    message: `一鍵穿戴 ${upgrades.length} 件較強裝備：${equippedNames.join("、")}`
  };
}

export function batchEnhanceGearItem(state, bagIndex, opts = {}) {
  state.inv = Array.isArray(state.inv) ? state.inv : [];
  state.items = state.items && typeof state.items === "object" ? state.items : {};

  const item = state.inv[bagIndex];
  if (!item) {
    return { ok: false, attempts: 0, successCount: 0, failCount: 0, guardUsed: 0, destroyed: false, reachedTarget: false, finalEnch: 0, message: "找不到指定的背包裝備" };
  }

  const tpl = GEAR_DB.find(g => g.id === item.id);
  const itemName = tpl?.name || item.id;
  const targetLevel = Math.max(1, Math.min(20, Math.floor(Number(opts.targetLevel) || 5)));
  const scrollType = opts.scrollType === "blessed" ? "blessed" : "normal";
  const useGuardStone = Boolean(opts.useGuardStone);
  const maxSteps = Math.max(1, Math.min(100, Math.floor(Number(opts.maxSteps) || 50)));

  if ((item.ench || 0) >= targetLevel) {
    return { ok: false, attempts: 0, successCount: 0, failCount: 0, guardUsed: 0, destroyed: false, reachedTarget: true, finalEnch: item.ench || 0, message: `「${itemName} +${item.ench || 0}」已達目標強化 +${targetLevel}` };
  }

  let attempts = 0;
  let successCount = 0;
  let failCount = 0;
  let guardUsed = 0;
  let destroyed = false;
  let stopReason = "";

  while ((item.ench || 0) < targetLevel && attempts < maxSteps) {
    attempts++;
    const curEnch = item.ench || 0;
    const baseRate = scrollType === "blessed" ? 0.85 : 0.72;
    const lvPenalty = Math.max(0, curEnch - 3) * 0.04;
    const successRate = Math.max(0.25, Math.min(0.95, baseRate - lvPenalty));

    if (Math.random() < successRate) {
      const stepUp = scrollType === "blessed" && Math.random() < 0.3 ? 2 : 1;
      item.ench = Math.min(targetLevel, curEnch + stepUp);
      successCount++;
    } else {
      failCount++;
      const availableGuards = state.items.guardStone || 0;
      if (useGuardStone && availableGuards > 0) {
        state.items.guardStone = availableGuards - 1;
        guardUsed++;
      } else {
        for (const slot of Object.keys(state.eq || {})) {
          if (state.eq[slot] === item) delete state.eq[slot];
        }
        state.inv.splice(bagIndex, 1);
        destroyed = true;
        stopReason = "強化失敗且無防爆保護石，裝備已損壞";
        break;
      }
    }
  }

  const reachedTarget = !destroyed && (item.ench || 0) >= targetLevel;
  if (!stopReason) {
    stopReason = reachedTarget ? `已達成目標 +${targetLevel}` : `已達單次上限 ${maxSteps} 次嘗試`;
  }

  const finalText = destroyed ? "已損壞" : `+${item.ench || 0}`;
  const guardText = guardUsed > 0 ? `，消耗防爆石 ×${guardUsed}` : "";

  return {
    ok: !destroyed && (successCount > 0 || reachedTarget),
    attempts,
    successCount,
    failCount,
    guardUsed,
    destroyed,
    reachedTarget,
    finalEnch: destroyed ? 0 : (item.ench || 0),
    message: `連續強化「${itemName}」${attempts} 次（成 ${successCount}／敗 ${failCount}${guardText}）→ ${finalText}（${stopReason}）`
  };
}
