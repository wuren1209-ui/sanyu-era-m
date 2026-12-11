// src/data/storyQuestsData.js
export const STORY_QUESTS = [
  {
    id: "main_1",
    track: "main",
    trackLabel: "主線",
    title: "第一章：低語森林的異變",
    desc: "清理低語森林中的魔物，替銀月村莊守住第一道防線。",
    reqLv: 1,
    prevId: null,
    goal: { type: "kill_mob", targetId: "ANY", count: 8 },
    reward: { exp: 260, gold: 450, diamond: 15, hpPot: 10 }
  },
  {
    id: "main_2",
    track: "main",
    trackLabel: "主線",
    title: "第二章：流沙荒漠的呼喚",
    desc: "踏入流沙荒漠並擊敗區域 BOSS「荒漠暴君法老」。",
    reqLv: 15,
    prevId: "main_1",
    goal: { type: "kill_boss", targetId: "pharaoh", count: 1 },
    reward: { exp: 1800, gold: 2200, diamond: 40, hpPot: 15 }
  },
  {
    id: "main_3",
    track: "main",
    trackLabel: "主線",
    title: "第三章：霜語王座的試煉",
    desc: "抵達 Lv.52 並深入霜語古代遺跡，直面「巫妖王幻影」。",
    reqLv: 52,
    prevId: "main_2",
    goal: { type: "kill_boss", targetId: "arthas_boss", count: 1 },
    reward: { exp: 12000, gold: 8000, diamond: 100, hpPot: 30 }
  },
  {
    id: "side_1",
    track: "side",
    trackLabel: "支線",
    title: "旅人的腳步",
    desc: "在世界地圖中完成傳送或探索不同區域 3 次。",
    reqLv: 1,
    prevId: null,
    goal: { type: "explore_map", targetId: "ANY", count: 3 },
    reward: { exp: 320, gold: 600, diamond: 20, hpPot: 5 }
  },
  {
    id: "side_2",
    track: "side",
    trackLabel: "支線",
    title: "鍛造爐的火光",
    desc: "成功強化裝備 3 次，磨利手上的武器與防具。",
    reqLv: 5,
    prevId: null,
    goal: { type: "enhance_gear", targetId: "ANY", count: 3 },
    reward: { exp: 650, gold: 900, diamond: 25, hpPot: 8 }
  },
  {
    id: "side_3",
    track: "side",
    trackLabel: "支線",
    title: "聖光與霜語的共鳴",
    desc: "修練至 Lv.52，準備迎接霜語神兵與高階挑戰。",
    reqLv: 52,
    prevId: null,
    goal: { type: "reach_level", targetId: "LV", count: 52 },
    reward: { exp: 5000, gold: 4500, diamond: 60, hpPot: 20 }
  }
];
