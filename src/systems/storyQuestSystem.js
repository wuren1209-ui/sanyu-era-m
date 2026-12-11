// src/systems/storyQuestSystem.js
import { STORY_QUESTS } from "../data/storyQuestsData.js";

export function ensureStoryState(state) {
  state.storyProgress = state.storyProgress || {};
  for (const q of STORY_QUESTS) {
    if (!state.storyProgress[q.id]) {
      state.storyProgress[q.id] = { progress: 0, claimed: false };
    }
  }
  return state.storyProgress;
}

export function isStoryQuestUnlocked(state, quest) {
  const progMap = ensureStoryState(state);
  if ((state.level || 1) < (quest.reqLv || 1)) return false;
  if (!quest.prevId) return true;
  const prev = progMap[quest.prevId];
  const prevTpl = STORY_QUESTS.find(x => x.id === quest.prevId);
  if (!prev || !prevTpl) return false;
  return prev.claimed || prev.progress >= prevTpl.goal.count;
}

export function syncPassiveStoryGoals(state) {
  const progMap = ensureStoryState(state);
  for (const q of STORY_QUESTS) {
    if (!isStoryQuestUnlocked(state, q)) continue;
    const entry = progMap[q.id];
    if (q.goal.type === "reach_level") {
      entry.progress = Math.max(entry.progress, state.level || 1);
    }
  }
}

export function advanceStoryQuest(state, goalType, targetId = "ANY", amount = 1) {
  const progMap = ensureStoryState(state);
  syncPassiveStoryGoals(state);
  const newlyReady = [];

  for (const q of STORY_QUESTS) {
    if (!isStoryQuestUnlocked(state, q)) continue;
    const entry = progMap[q.id];
    if (entry.claimed) continue;
    if (q.goal.type !== goalType) continue;
    if (q.goal.targetId !== "ANY" && q.goal.targetId !== targetId) continue;

    const wasReady = entry.progress >= q.goal.count;
    entry.progress = Math.min(q.goal.count, entry.progress + amount);
    if (!wasReady && entry.progress >= q.goal.count) {
      newlyReady.push(q.title);
    }
  }

  return newlyReady;
}

export function claimStoryQuestReward(state, questId) {
  const progMap = ensureStoryState(state);
  syncPassiveStoryGoals(state);
  const quest = STORY_QUESTS.find(x => x.id === questId);
  if (!quest) return { ok: false, message: "找不到該劇情任務" };

  const entry = progMap[quest.id];
  if (!isStoryQuestUnlocked(state, quest)) {
    return { ok: false, message: `「${quest.title}」尚未解鎖（需 Lv.${quest.reqLv} 與前置任務）` };
  }
  if (entry.claimed) {
    return { ok: false, message: `「${quest.title}」獎勵已領取` };
  }
  if (entry.progress < quest.goal.count) {
    return { ok: false, message: `「${quest.title}」進度未滿（${entry.progress}/${quest.goal.count}）` };
  }

  entry.claimed = true;
  const r = quest.reward || {};
  state.gold = (state.gold || 0) + (r.gold || 0);
  state.diamond = (state.diamond || 0) + (r.diamond || 0);
  state.hpPot = (state.hpPot || 0) + (r.hpPot || 0);

  return {
    ok: true,
    expGain: r.exp || 0,
    message: `領取【${quest.title}】獎勵：+${r.exp || 0} EXP、+${r.gold || 0} 金幣、+${r.diamond || 0} 鑽石`
  };
}

export function claimAllAvailableStoryRewards(state) {
  const progMap = ensureStoryState(state);
  syncPassiveStoryGoals(state);

  const claimedTitles = [];
  let totalExp = 0;
  let totalGold = 0;
  let totalDiamond = 0;
  let totalHpPot = 0;

  for (const q of STORY_QUESTS) {
    const entry = progMap[q.id];
    const unlocked = isStoryQuestUnlocked(state, q);
    const completed = entry.progress >= q.goal.count;

    if (unlocked && completed && !entry.claimed) {
      entry.claimed = true;
      const r = q.reward || {};
      totalExp += r.exp || 0;
      totalGold += r.gold || 0;
      totalDiamond += r.diamond || 0;
      totalHpPot += r.hpPot || 0;
      claimedTitles.push(q.title);
    }
  }

  if (claimedTitles.length === 0) {
    return { ok: false, claimedCount: 0, claimedTitles: [], totalExp: 0, totalGold: 0, totalDiamond: 0, totalHpPot: 0, message: "目前沒有可領取的劇情任務獎勵" };
  }

  state.gold = (state.gold || 0) + totalGold;
  state.diamond = (state.diamond || 0) + totalDiamond;
  state.hpPot = (state.hpPot || 0) + totalHpPot;

  return {
    ok: true,
    claimedCount: claimedTitles.length,
    claimedTitles,
    totalExp,
    totalGold,
    totalDiamond,
    totalHpPot,
    message: `一鍵領取 ${claimedTitles.length} 項劇情獎勵：+${totalExp} EXP、+${totalGold} 金幣、+${totalDiamond} 鑽石、+${totalHpPot} 紅水（${claimedTitles.join("、")}）`
  };
}

export function getStoryQuestViewList(state) {
  const progMap = ensureStoryState(state);
  syncPassiveStoryGoals(state);

  return STORY_QUESTS.map(q => {
    const entry = progMap[q.id];
    const unlocked = isStoryQuestUnlocked(state, q);
    const completed = entry.progress >= q.goal.count;
    return {
      ...q,
      unlocked,
      progress: entry.progress,
      targetCount: q.goal.count,
      completed,
      claimed: !!entry.claimed,
      canClaim: unlocked && completed && !entry.claimed
    };
  });
}
