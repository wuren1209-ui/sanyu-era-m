// src/data/classes.js
export const PALADIN_SKILLS = [
  { id: "p_h1", branch: "神聖系", name: "神聖震擊", lv: 1, mp: 12, cd: 3, mult: 1.75, mag: true, shAdd: 25, heal: 30, buffSec: 0, dr: 0 },
  { id: "p_h2", branch: "神聖系", name: "聖光術", lv: 4, mp: 18, cd: 5, mult: 0, mag: true, shAdd: 45, heal: 110, buffSec: 4, dr: 0.1 },
  { id: "p_d1", branch: "防禦系", name: "聖盾術", lv: 5, mp: 18, cd: 8, mult: 1.1, mag: false, shAdd: 140, heal: 0, buffSec: 7, dr: 0.25 },
  { id: "p_c1", branch: "戰鬥系", name: "十字軍打擊", lv: 2, mp: 11, cd: 3, mult: 1.85, mag: false, shAdd: 20, heal: 0, buffSec: 0, dr: 0 },
  { id: "p_d3", branch: "防禦系", name: "保護祝福", lv: 18, mp: 22, cd: 14, mult: 1.3, mag: false, shAdd: 180, heal: 60, buffSec: 8, dr: 0.3 },
  { id: "p_u1", branch: "終極系", name: "神聖化身", lv: 40, mp: 42, cd: 25, mult: 3.1, mag: false, shAdd: 320, heal: 200, buffSec: 10, dr: 0.3 }
];

export const CLASSES = {
  paladin: {
    id: "paladin",
    name: "聖騎士",
    weapons: ["單手劍", "雙手劍", "鈍器", "長槍", "職業專屬武器"],
    skills: PALADIN_SKILLS
  }
};
