// src/main.js
import { calcDerived } from "./core/combatFormula.js";
import { CLASSES } from "./data/classes.js";
import { GEAR_DB } from "./data/itemsData.js";
import { PITY_REROLL_CONFIG } from "./data/affixData.js";
import {
  canCastSkill,
  getActiveDamageReduction,
  getSkillCooldown,
  tickCooldownsAndBuffs,
  triggerSkillCooldownAndBuff
} from "./systems/skillBuffSystem.js";
import {
  claimAllCompletedDailyQuests,
  getDailyQuestBannerInfo,
  syncDailyQuestsWithReminder
} from "./systems/dailyQuestSystem.js";
import {
  advanceStoryQuest,
  claimAllAvailableStoryRewards,
  claimStoryQuestReward,
  getStoryQuestViewList
} from "./systems/storyQuestSystem.js";
import {
  ensureGearAffixes,
  formatAffixList,
  getAffixMaxForItem,
  getAffixTransferPreview,
  getMaximizeAffixCost,
  getSelectiveRerollCost,
  maximizeSingleAffix,
  pityRerollGearAffixes,
  rerollGearAffixes,
  rerollUnlockedAffixes,
  transferGearAffixes
} from "./systems/affixSystem.js";
import {
  BAG_CAPACITY,
  STORAGE_CAPACITY,
  batchEnhanceGearItem,
  calcCurrentWeight,
  calcMaxWeight,
  depositUnequippedToStorage,
  equipBestFromBag,
  findBetterBagUpgrades,
  lootGearToBag,
  previewUnequippedSalvage,
  salvageUnequippedGearForGold,
  withdrawAllFromStorage
} from "./systems/inventorySystem.js";

const SAVE_KEY = "sanyu_era_m_save_v1";

function createInitialState() {
  const starterSword = { id: "g_1hsword", ench: 1 };
  const starterArmor = { id: "g_armor", ench: 0 };
  ensureGearAffixes(starterSword);
  ensureGearAffixes(starterArmor);

  return {
    classId: "paladin",
    level: 5,
    exp: 0,
    hp: 450,
    mp: 180,
    shield: 120,
    gold: 15000,
    diamond: 300,
    hpPot: 20,
    mpPot: 15,
    rebirth: 0,
    stats: { STR: 18, DEX: 14, INT: 14, WIS: 16, CON: 18, CHA: 12 },
    items: { guardStone: 8, rerollStone: 10 },
    inv: [starterSword, starterArmor],
    eq: { 單手劍: starterSword },
    storage: [],
    quests: [],
    qDay: "",
    bonusClaimed: false,
    storyProgress: {},
    skillCooldowns: {},
    activeBuffs: [],
    affixPityCount: 0
  };
}

let state = loadState();
let selectedBagIndex = 0;
const lockedAffixKeys = new Set();

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createInitialState();
    return { ...createInitialState(), ...JSON.parse(raw) };
  } catch {
    return createInitialState();
  }
}

function saveState() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {}
}

function logLine(text) {
  const box = document.getElementById("battleLog");
  if (!box) return;
  const div = document.createElement("div");
  div.textContent = `[${new Date().toLocaleTimeString("zh-TW", { hour12: false })}] ${text}`;
  box.prepend(div);
}

function completeDailyQuest(id) {
  const q = (state.quests || []).find(x => x.id === id);
  if (q && !q.done) {
    q.done = true;
    logLine(`每日任務完成：【${q.title}】`);
  }
}

function grantExp(amount) {
  state.exp = (state.exp || 0) + amount;
  let need = state.level * 120;
  while (state.exp >= need) {
    state.exp -= need;
    state.level++;
    const der = calcDerived(state);
    state.hp = der.maxHp;
    state.mp = der.maxMp;
    logLine(`恭喜升級！目前 Lv.${state.level}`);
    need = state.level * 120;
  }
}

function castSkillOrAttack(skillObj = null) {
  const der = calcDerived(state);
  let mult = 1;
  let label = "普通攻擊";

  if (skillObj) {
    const chk = canCastSkill(state, skillObj);
    if (!chk.ok) {
      logLine(chk.reason);
      return;
    }
    state.mp -= skillObj.mp;
    mult = skillObj.mult || 1;
    state.shield = Math.min(der.maxShield, state.shield + (skillObj.shAdd || 0));
    state.hp = Math.min(der.maxHp, state.hp + (skillObj.heal || 0));
    label = skillObj.name;
    triggerSkillCooldownAndBuff(state, skillObj);
    completeDailyQuest(6);
  }

  const dmg = Math.max(5, Math.round(der.pAtk * mult));
  const dr = getActiveDamageReduction(state);
  const rawMobHit = Math.max(4, Math.round(35 * (1 - der.pDef / (der.pDef + 85))));
  const mobHit = Math.max(1, Math.round(rawMobHit * (1 - dr)));
  const abs = Math.min(state.shield, mobHit);
  state.shield -= abs;
  state.hp = Math.max(1, state.hp - (mobHit - abs));

  grantExp(45);
  state.gold += 60;
  completeDailyQuest(1);
  completeDailyQuest(8);
  advanceStoryQuest(state, "kill_mob", "ANY", 1).forEach(t => logLine(`劇情達成可領獎：【${t}】`));
  logLine(`施展「${label}」造成 ${dmg} 傷害｜受擊 ${mobHit}（減傷 ${Math.round(dr * 100)}%）`);
  render();
}

function bindEvents() {
  document.getElementById("btnHunt").onclick = () => castSkillOrAttack(null);
  document.getElementById("btnBoss").onclick = () => {
    completeDailyQuest(5);
    advanceStoryQuest(state, "kill_boss", "pharaoh", 1).forEach(t => logLine(`劇情達成可領獎：【${t}】`));
    logLine("擊敗區域 BOSS「荒漠暴君法老」！獲得 +300 EXP 與 +500 金幣");
    grantExp(300);
    state.gold += 500;
    render();
  };
  document.getElementById("btnExplore").onclick = () => {
    completeDailyQuest(3);
    advanceStoryQuest(state, "explore_map", "ANY", 1).forEach(t => logLine(`劇情達成可領獎：【${t}】`));
    logLine("完成地圖探索！");
    render();
  };
  document.getElementById("btnDropTest").onclick = () => {
    const der = calcDerived(state);
    const pool = ["g_1hsword", "g_2hsword", "g_mace", "g_armor", "g_ar_helm"];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    const res = lootGearToBag(state, pick, 0, der.stats.CON);
    logLine(res.ok ? `獲得戰利品：${GEAR_DB.find(g => g.id === pick)?.name}（${res.reason}）` : res.reason);
    render();
  };

  document.getElementById("btnClaimAllDaily").onclick = () => {
    logLine(claimAllCompletedDailyQuests(state).message);
    render();
  };
  document.getElementById("btnClaimAllStory").onclick = () => {
    const res = claimAllAvailableStoryRewards(state);
    if (res.ok && res.totalExp > 0) grantExp(res.totalExp);
    logLine(res.message);
    render();
  };

  document.getElementById("btnEquipBest").onclick = () => {
    const cls = CLASSES[state.classId] || CLASSES.paladin;
    logLine(equipBestFromBag(state, cls.weapons).message);
    render();
  };
  document.getElementById("btnDepositUnequipped").onclick = () => {
    logLine(depositUnequippedToStorage(state).message);
    render();
  };
  document.getElementById("btnWithdrawAll").onclick = () => {
    const der = calcDerived(state);
    logLine(withdrawAllFromStorage(state, der.stats.CON).message);
    render();
  };
  document.getElementById("btnSalvageUnequipped").onclick = () => {
    logLine(salvageUnequippedGearForGold(state).message);
    render();
  };

  document.getElementById("btnBatchEnhance").onclick = () => {
    const targetLevel = Number(document.getElementById("inpTargetEnch")?.value) || 5;
    const scrollType = document.getElementById("selScroll")?.value || "normal";
    const useGuardStone = Boolean(document.getElementById("chkProtect")?.checked);
    const res = batchEnhanceGearItem(state, selectedBagIndex, { targetLevel, scrollType, useGuardStone });
    if (res.attempts > 0) completeDailyQuest(4);
    if (res.successCount > 0) advanceStoryQuest(state, "enhance_gear", "ANY", res.successCount);
    if (res.destroyed) selectedBagIndex = 0;
    logLine(res.message);
    render();
  };

  document.getElementById("btnRerollSelected").onclick = () => {
    const item = state.inv[selectedBagIndex];
    const mode = document.getElementById("selRerollMode")?.value || "gold";
    logLine(rerollGearAffixes(state, item, mode).message);
    render();
  };
  document.getElementById("btnRerollUnlocked").onclick = () => {
    const item = state.inv[selectedBagIndex];
    const mode = document.getElementById("selRerollMode")?.value || "gold";
    logLine(rerollUnlockedAffixes(state, item, lockedAffixKeys, mode).message);
    render();
  };
  document.getElementById("btnPityReroll").onclick = () => {
    const item = state.inv[selectedBagIndex];
    const mode = document.getElementById("selRerollMode")?.value || "gold";
    logLine(pityRerollGearAffixes(state, item, mode).message);
    render();
  };
  document.getElementById("btnTransferAffix").onclick = () => {
    const srcIdx = Number(document.getElementById("selTransferSrc")?.value ?? -1);
    const dstIdx = Number(document.getElementById("selTransferDst")?.value ?? -1);
    const mode = document.getElementById("selRerollMode")?.value || "gold";
    const consumeSource = Boolean(document.getElementById("chkConsumeSource")?.checked);
    logLine(transferGearAffixes(state, srcIdx, dstIdx, { mode, consumeSource }).message);
    render();
  };

  ["selTransferSrc", "selTransferDst", "chkConsumeSource", "selRerollMode"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.onchange = render;
  });
}

function render() {
  const der = calcDerived(state);
  const cls = CLASSES[state.classId] || CLASSES.paladin;

  document.getElementById("statusBar").innerHTML = `
    <span class="badge">${cls.name} Lv.${state.level}</span>
    <span class="badge">HP ${state.hp}/${der.maxHp}</span>
    <span class="badge">MP ${state.mp}/${der.maxMp}</span>
    <span class="badge">聖盾 ${state.shield}/${der.maxShield}</span>
    <span class="badge">物攻 ${der.pAtk}｜魔攻 ${der.mAtk}｜物防 ${der.pDef}｜爆擊 ${der.crit}%</span>
    <span class="badge">金幣 ${state.gold.toLocaleString()}｜鑽石 ${state.diamond}｜洗鍊石 ${state.items?.rerollStone || 0}｜防爆石 ${state.items?.guardStone || 0}</span>
  `;

  const drPct = Math.round(getActiveDamageReduction(state) * 100);
  document.getElementById("buffStatus").textContent = (state.activeBuffs || []).length > 0
    ? `生效 BUFF（總減傷 ${drPct}%）：` + state.activeBuffs.map(b => `${b.name} ${b.remainingSec}s`).join("、")
    : "目前無生效 BUFF";

  const curW = calcCurrentWeight(state);
  const maxW = calcMaxWeight(state, der.stats.CON);
  document.getElementById("bagWeightStatus").textContent =
    `背包：${state.inv.length}/${BAG_CAPACITY} 格｜負重：${curW}/${maxW}｜倉庫：${state.storage.length}/${STORAGE_CAPACITY}`;

  const skillBar = document.getElementById("skillBar");
  skillBar.innerHTML = cls.skills.map(sk => {
    const cd = getSkillCooldown(state, sk.id);
    const locked = state.level < sk.lv;
    const label = locked ? `${sk.name}(Lv.${sk.lv})` : (cd > 0 ? `${sk.name} (${cd}s)` : `${sk.name} (${sk.mp}MP)`);
    return `<button class="btn" data-skill="${sk.id}" ${locked || cd > 0 ? "disabled" : ""}>${label}</button>`;
  }).join("");
  skillBar.querySelectorAll("[data-skill]").forEach(btn => {
    btn.onclick = () => castSkillOrAttack(cls.skills.find(s => s.id === btn.dataset.skill));
  });

  // 每日任務橫幅與按鈕
  const dailyInfo = getDailyQuestBannerInfo(state);
  document.getElementById("dailyResetReminder").textContent = dailyInfo.reminderText;
  const btnDaily = document.getElementById("btnClaimAllDaily");
  btnDaily.disabled = !dailyInfo.canClaimAny;
  btnDaily.textContent = dailyInfo.canClaimAny
    ? `一鍵領取已完成獎勵 (${dailyInfo.unclaimedDoneCount}項${dailyInfo.canClaimBonus ? "+100鑽" : ""})`
    : "目前無可領取每日獎勵";

  // 劇情任務
  const storyList = getStoryQuestViewList(state);
  const btnStoryAll = document.getElementById("btnClaimAllStory");
  btnStoryAll.disabled = !storyList.some(q => q.canClaim);

  const storyContainer = document.getElementById("storyQuestList");
  storyContainer.innerHTML = storyList.map(q => {
    const stText = q.claimed ? "已領取" : (!q.unlocked ? `未解鎖 (Lv.${q.reqLv})` : `${q.progress}/${q.targetCount}`);
    return `<div class="card">
      <span class="sub">[${q.trackLabel}] ${stText}</span>
      <span class="val">${q.title}</span>
      <span class="sub">${q.desc}</span>
      <button class="btn gold" data-sq="${q.id}" ${q.canClaim ? "" : "disabled"}>${q.claimed ? "已領獎" : (q.canClaim ? "領取獎勵" : "未完成")}</button>
    </div>`;
  }).join("");
  storyContainer.querySelectorAll("[data-sq]").forEach(b => {
    b.onclick = () => {
      const res = claimStoryQuestReward(state, b.dataset.sq);
      if (res.ok && res.expGain > 0) grantExp(res.expGain);
      logLine(res.message);
      render();
    };
  });

  // 裝備批次按鈕與轉移預覽
  const upgrades = findBetterBagUpgrades(state, cls.weapons);
  const btnBest = document.getElementById("btnEquipBest");
  btnBest.disabled = upgrades.length === 0;
  btnBest.textContent = upgrades.length > 0 ? `一鍵穿戴較強裝備 (${upgrades.length}件)` : "無更強可穿戴裝備";

  const salvagePrev = previewUnequippedSalvage(state);
  const btnSalvage = document.getElementById("btnSalvageUnequipped");
  btnSalvage.disabled = salvagePrev.count === 0;
  btnSalvage.textContent = salvagePrev.count > 0 ? `一鍵回收 (${salvagePrev.count}件/+${salvagePrev.totalGold}金)` : "無非穿戴裝備可回收";

  const btnPity = document.getElementById("btnPityReroll");
  btnPity.disabled = state.inv.length === 0;
  btnPity.textContent = `保底高數值重骰 (${state.affixPityCount || 0}/${PITY_REROLL_CONFIG.pityThreshold})`;

  const selSrc = document.getElementById("selTransferSrc");
  const selDst = document.getElementById("selTransferDst");
  const prevSrc = selSrc.value;
  const prevDst = selDst.value;
  const optsHtml = state.inv.map((it, i) => {
    const tpl = GEAR_DB.find(g => g.id === it.id) || GEAR_DB[0];
    return `<option value="${i}">#${i + 1} [${tpl.cat}] ${tpl.name} +${it.ench || 0}</option>`;
  }).join("");
  selSrc.innerHTML = optsHtml;
  selDst.innerHTML = optsHtml;
  if (state.inv.length > 0) {
    selSrc.value = state.inv[Number(prevSrc)] ? prevSrc : "0";
    selDst.value = state.inv[Number(prevDst)] ? prevDst : (state.inv.length > 1 ? "1" : "0");
  }
  const mode = document.getElementById("selRerollMode")?.value || "gold";
  const consumeSource = Boolean(document.getElementById("chkConsumeSource")?.checked);
  const tPrev = getAffixTransferPreview(state, Number(selSrc.value ?? -1), Number(selDst.value ?? -1), { consumeSource });
  document.getElementById("btnTransferAffix").disabled = !tPrev.ok;
  document.getElementById("transferPreviewHint").textContent = tPrev.ok
    ? `預覽繼承（${mode === "stone" ? `${tPrev.stoneFee}洗鍊石` : `${tPrev.goldFee}金幣`}）：${formatAffixList(tPrev.inheritedAffixes)}`
    : tPrev.reason;

  // 背包裝備卡片
  const equippedSet = new Set(Object.values(state.eq || {}));
  const bagEl = document.getElementById("bagList");
  bagEl.innerHTML = state.inv.map((it, idx) => {
    const tpl = GEAR_DB.find(g => g.id === it.id) || GEAR_DB[0];
    const affixes = ensureGearAffixes(it);
    const maxCost = getMaximizeAffixCost(it);
    const feeText = mode === "stone" ? `${maxCost.stone}石` : `${maxCost.gold}金`;
    const isEq = equippedSet.has(it) ? "｜穿戴中" : "";
    const isSel = idx === selectedBagIndex ? " ★已選" : "";

    const affixRows = affixes.map(af => {
      const maxVal = getAffixMaxForItem(af.key, it.ench || 0);
      const isLocked = lockedAffixKeys.has(af.key);
      const isMaxed = Number(af.value) >= maxVal;
      return `<div class="row" style="justify-content:space-between;margin-top:2px;">
        <button class="btn ${isLocked ? "toggle-on" : ""}" style="padding:2px 5px;font-size:11px;" data-lock="${af.key}">
          ${isLocked ? "鎖" : "鎖定"} ${af.label} +${af.value}${af.unit || ""}/${maxVal}
        </button>
        <button class="btn gold" style="padding:2px 5px;font-size:11px;" data-max-idx="${idx}" data-max-key="${af.key}" ${isMaxed ? "disabled" : ""}>
          ${isMaxed ? "滿" : `升頂(${feeText})`}
        </button>
      </div>`;
    }).join("");

    return `<div class="card">
      <span class="sub">${tpl.q}｜${tpl.sub}${isEq}${isSel}</span>
      <span class="val">${tpl.name} +${it.ench || 0}</span>
      ${affixRows}
      <div class="row" style="margin-top:4px;">
        <button class="btn" data-pick="${idx}">選取目標</button>
        <button class="btn" data-wear="${idx}">穿戴</button>
      </div>
    </div>`;
  }).join("");

  bagEl.querySelectorAll("[data-pick]").forEach(b => {
    b.onclick = () => { selectedBagIndex = Number(b.dataset.pick); render(); };
  });
  bagEl.querySelectorAll("[data-wear]").forEach(b => {
    b.onclick = () => {
      const it = state.inv[Number(b.dataset.wear)];
      const tpl = GEAR_DB.find(g => g.id === it?.id);
      if (it && tpl) {
        state.eq[tpl.sub] = it;
        logLine(`已穿戴「${tpl.name} +${it.ench || 0}」`);
        render();
      }
    };
  });
  bagEl.querySelectorAll("[data-lock]").forEach(b => {
    b.onclick = () => {
      const k = b.dataset.lock;
      if (lockedAffixKeys.has(k)) lockedAffixKeys.delete(k);
      else lockedAffixKeys.add(k);
      render();
    };
  });
  bagEl.querySelectorAll("[data-max-idx]").forEach(b => {
    b.onclick = () => {
      const it = state.inv[Number(b.dataset.maxIdx)];
      logLine(maximizeSingleAffix(state, it, b.dataset.maxKey, mode).message);
      render();
    };
  });

  saveState();
}

// 啟動遊戲與每秒主迴圈
syncDailyQuestsWithReminder(state);
bindEvents();
render();

setInterval(() => {
  const dailySync = syncDailyQuestsWithReminder(state);
  if (dailySync.resetOccurred && dailySync.message) logLine(dailySync.message);
  const expired = tickCooldownsAndBuffs(state, 1);
  expired.forEach(name => logLine(`BUFF「${name}」效果已結束`));
  render();
}, 1000);
