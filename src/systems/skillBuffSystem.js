// src/systems/skillBuffSystem.js
export function ensureSkillBuffState(state) {
  state.skillCooldowns = state.skillCooldowns || {};
  state.activeBuffs = state.activeBuffs || [];
}

export function getSkillCooldown(state, skillId) {
  ensureSkillBuffState(state);
  return Math.max(0, Number((state.skillCooldowns[skillId] || 0).toFixed(1)));
}

export function canCastSkill(state, skill) {
  if (!skill) return { ok: false, reason: "無效技能" };
  if ((state.level || 1) < (skill.lv || 1)) {
    return { ok: false, reason: `需達 Lv.${skill.lv} 才能使用「${skill.name}」` };
  }
  const cd = getSkillCooldown(state, skill.id);
  if (cd > 0) {
    return { ok: false, reason: `「${skill.name}」冷卻中（剩餘 ${cd} 秒）` };
  }
  if ((state.mp || 0) < (skill.mp || 0)) {
    return { ok: false, reason: `MP 不足，無法施放「${skill.name}」` };
  }
  return { ok: true };
}

export function triggerSkillCooldownAndBuff(state, skill) {
  ensureSkillBuffState(state);
  if (skill.cd && skill.cd > 0) {
    state.skillCooldowns[skill.id] = skill.cd;
  }
  if (skill.buffSec && skill.buffSec > 0) {
    const existing = state.activeBuffs.find(b => b.id === skill.id);
    if (existing) {
      existing.remainingSec = Math.max(existing.remainingSec, skill.buffSec);
      existing.dr = skill.dr || existing.dr || 0;
    } else {
      state.activeBuffs.push({
        id: skill.id,
        name: skill.name,
        remainingSec: skill.buffSec,
        dr: skill.dr || 0
      });
    }
  }
}

export function tickCooldownsAndBuffs(state, deltaSec = 1) {
  ensureSkillBuffState(state);
  const expired = [];

  for (const key of Object.keys(state.skillCooldowns)) {
    const next = (state.skillCooldowns[key] || 0) - deltaSec;
    if (next <= 0.05) {
      delete state.skillCooldowns[key];
    } else {
      state.skillCooldowns[key] = Number(next.toFixed(1));
    }
  }

  const nextBuffs = [];
  for (const buff of state.activeBuffs) {
    const nextSec = (buff.remainingSec || 0) - deltaSec;
    if (nextSec <= 0.05) {
      expired.push(buff.name);
    } else {
      nextBuffs.push({ ...buff, remainingSec: Number(nextSec.toFixed(1)) });
    }
  }
  state.activeBuffs = nextBuffs;

  return expired;
}

export function getActiveDamageReduction(state) {
  ensureSkillBuffState(state);
  let totalDr = 0;
  for (const b of state.activeBuffs) {
    totalDr += b.dr || 0;
  }
  return Math.min(0.65, totalDr);
}
