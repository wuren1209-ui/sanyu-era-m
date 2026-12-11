// src/core/combatFormula.js
import { GEAR_DB } from "../data/itemsData.js";
import { sumAffixBonuses } from "../systems/affixSystem.js";

export function calcDerived(st) {
  const lv = st.level || 1;
  const stats = {
    STR: st.stats?.STR ?? 15,
    DEX: st.stats?.DEX ?? 15,
    INT: st.stats?.INT ?? 15,
    WIS: st.stats?.WIS ?? 15,
    CON: st.stats?.CON ?? 15,
    CHA: st.stats?.CHA ?? 15
  };

  const equippedItems = [];
  let gAtk = 0;
  let gDef = 0;
  let gHp = 0;
  let arthasCnt = 0;
  let frostOn = false;

  for (const slot of Object.keys(st.eq || {})) {
    const item = st.eq[slot];
    if (!item) continue;
    equippedItems.push(item);
    const tpl = GEAR_DB.find(g => g.id === item.id);
    if (!tpl) continue;
    gAtk += (tpl.atk || 0) + (item.ench || 0) * 6;
    gDef += (tpl.def || 0) + Math.floor((item.ench || 0) * 3);
    gHp += tpl.hp || 0;
    if (tpl.set === "arthas") arthasCnt++;
    if (tpl.frost) frostOn = true;
  }

  const afBonus = sumAffixBonuses(equippedItems);
  const setBonus = arthasCnt >= 3 ? 60 : 0;
  const frostBonus = frostOn ? 80 : 0;

  const maxHp = Math.round(280 + lv * 36 + stats.CON * 18 + gHp + afBonus.hpFlat);
  const maxMp = Math.round(120 + lv * 16 + stats.WIS * 14);
  const maxShield = Math.round(80 + lv * 10 + stats.WIS * 8 + afBonus.shieldFlat);
  const pAtk = Math.round(24 + lv * 5 + stats.STR * 3.2 + gAtk + setBonus + frostBonus + afBonus.atkFlat);
  const mAtk = Math.round(22 + lv * 5 + stats.INT * 3.4 + gAtk * 0.7 + afBonus.mAtkFlat);
  const pDef = Math.round(12 + lv * 3 + stats.CON * 2.4 + gDef + setBonus * 0.5 + afBonus.defFlat);
  const mDef = Math.round(12 + lv * 3 + stats.WIS * 2.5 + gDef * 0.6 + afBonus.mDefFlat);
  const crit = Math.min(85, Number((6 + stats.DEX * 0.45 + afBonus.critPct).toFixed(1)));

  return { stats, maxHp, maxMp, maxShield, pAtk, mAtk, pDef, mDef, crit };
}
