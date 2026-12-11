// src/systems/dailyQuestSystem.js
import { getTaipeiResetInfo, taipeiDay } from "../core/timeService.js";

const DAILY_QUEST_TITLES = [
  "擊殺指定怪物", "收集指定道具", "完成地圖探索", "強化裝備1次", "擊敗BOSS 1次",
  "施放技能1次", "完成指定副本", "取得經驗值", "完成指定狩獵", "完成特殊活動"
];

export function createDefaultDailyQuests() {
  return DAILY_QUEST_TITLES.map((title, idx) => ({
    id: idx + 1,
    title,
    done: false,
    claimed: false,
    dia: 10
  }));
}

export function syncDailyQuestsWithReminder(state, nowMs = Date.now()) {
  const today = taipeiDay(nowMs);
  state.quests = Array.isArray(state.quests) && state.quests.length === 10
    ? state.quests
    : createDefaultDailyQuests();

  if (state.qDay && state.qDay !== today) {
    const unclaimedCount = state.quests.filter(q => q.done && !q.claimed).length;
    state.qDay = today;
    state.quests = createDefaultDailyQuests();
    state.bonusClaimed = false;

    const note = unclaimedCount > 0
      ? `已跨越台北 00:00，每日 10 項任務已重置（昨日有 ${unclaimedCount} 項已完成未領獎）`
      : "已跨越台北 00:00，每日 10 項任務與每日 50 抽已重置";
    return { resetOccurred: true, message: note };
  }

  if (!state.qDay) state.qDay = today;
  return { resetOccurred: false, message: null };
}

export function claimAllCompletedDailyQuests(state) {
  syncDailyQuestsWithReminder(state);

  let claimedTasks = 0;
  let taskDiamond = 0;

  for (const q of state.quests) {
    if (q.done && !q.claimed) {
      q.claimed = true;
      claimedTasks++;
      taskDiamond += q.dia || 10;
    }
  }

  const allDone = state.quests.every(q => q.done);
  let bonusDiamond = 0;
  if (allDone && !state.bonusClaimed) {
    state.bonusClaimed = true;
    bonusDiamond = 100;
  }

  const totalGain = taskDiamond + bonusDiamond;
  if (totalGain <= 0) {
    return { ok: false, claimedTasks: 0, bonusDiamond: 0, totalDiamond: 0, message: "目前沒有可領取的已完成每日任務獎勵" };
  }

  state.diamond = (state.diamond || 0) + totalGain;
  const bonusText = bonusDiamond > 0 ? `＋全解額外 ${bonusDiamond} 鑽` : "";

  return {
    ok: true,
    claimedTasks,
    bonusDiamond,
    totalDiamond: totalGain,
    message: `一鍵領取 ${claimedTasks} 項每日任務（+${taskDiamond} 鑽${bonusText}），共獲得 +${totalGain} 鑽石！`
  };
}

export function getDailyQuestBannerInfo(state, nowMs = Date.now()) {
  syncDailyQuestsWithReminder(state, nowMs);
  const resetInfo = getTaipeiResetInfo(nowMs);
  const doneCount = state.quests.filter(q => q.done).length;
  const unclaimedDoneCount = state.quests.filter(q => q.done && !q.claimed).length;
  const canClaimBonus = doneCount === 10 && !state.bonusClaimed;
  const canClaimAny = unclaimedDoneCount > 0 || canClaimBonus;

  const urgentPrefix = resetInfo.isNearReset && canClaimAny
    ? "【即將重置提醒】距離台北 00:00 不足 10 分鐘，請盡快領取獎勵！｜"
    : "每日任務於台北 00:00 自動重置｜";

  return {
    doneCount,
    unclaimedDoneCount,
    canClaimBonus,
    canClaimAny,
    countdownText: resetInfo.countdownText,
    reminderText: `${urgentPrefix}重置倒數 ${resetInfo.countdownText}（完成 ${doneCount}/10）`
  };
}
