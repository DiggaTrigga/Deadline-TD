/* ============================================================
   config.js — static configuration & balance data
   ============================================================ */

const CONFIG = {
  TILE: 40,
  COLS: 24,
  ROWS: 15,
  W: 24 * 40, // 960
  H: 15 * 40, // 600

  START_MONEY: 175,
  START_LIVES: 20,
  TOTAL_WAVES: 20,
  SELL_RATIO: 0.65,
  MAX_LEVEL: 3,
  BG_RES: 2, // background render resolution multiplier

  PATH: [
    { x: -1, y: 7 },
    { x: 3, y: 7 },
    { x: 3, y: 3 },
    { x: 8, y: 3 },
    { x: 8, y: 11 },
    { x: 13, y: 11 },
    { x: 13, y: 5 },
    { x: 18, y: 5 },
    { x: 18, y: 10 },
    { x: 24, y: 10 },
  ],
};

const TOWERS = {
  gunner: {
    name: "Gunner",
    desc: "Rapid single-target fire. Cheap and reliable.",
    cost: 55,
    color: "#a3e635",
    dark: "#4d7c0f",
    levels: [
      { damage: 14, range: 118, cooldown: 0.3, projSpeed: 640 },
      { damage: 25, range: 132, cooldown: 0.26, projSpeed: 700 },
      { damage: 42, range: 146, cooldown: 0.21, projSpeed: 760 },
    ],
  },
  frost: {
    name: "Cryo",
    desc: "Slows and burns all nearby zombies. Force multiplier.",
    cost: 85,
    color: "#38bdf8",
    dark: "#0369a1",
    levels: [
      { slow: 0.35, range: 96, dot: 4 },
      { slow: 0.46, range: 110, dot: 8 },
      { slow: 0.56, range: 124, dot: 14 },
    ],
  },
  cannon: {
    name: "Cannon",
    desc: "Splash damage shells. Great against groups.",
    cost: 120,
    color: "#fb923c",
    dark: "#c2410c",
    levels: [
      { damage: 36, range: 132, cooldown: 1.5, splash: 54, projSpeed: 430 },
      { damage: 58, range: 144, cooldown: 1.4, splash: 62, projSpeed: 470 },
      { damage: 88, range: 156, cooldown: 1.3, splash: 72, projSpeed: 510 },
    ],
  },
  sniper: {
    name: "Sniper",
    desc: "Massive range, high damage, instant hit.",
    cost: 165,
    color: "#c084fc",
    dark: "#7e22ce",
    levels: [
      { damage: 70, range: 260, cooldown: 1.3 },
      { damage: 115, range: 290, cooldown: 1.15 },
      { damage: 180, range: 320, cooldown: 1.0 },
    ],
  },
  tesla: {
    name: "Tesla",
    desc: "Lightning that chains between nearby enemies.",
    cost: 210,
    color: "#facc15",
    dark: "#a16207",
    levels: [
      { damage: 20, range: 122, cooldown: 0.85, chain: 3 },
      { damage: 32, range: 136, cooldown: 0.75, chain: 4 },
      { damage: 48, range: 150, cooldown: 0.65, chain: 5 },
    ],
  },
};

const TOWER_ORDER = ["gunner", "frost", "cannon", "sniper", "tesla"];

const ZOMBIES = {
  walker: {
    name: "Walker",
    hp: 55,
    speed: 78,
    reward: 7,
    damage: 1,
    radius: 11,
    color: "#8fbc5a",
    dark: "#4f6b30",
  },
  runner: {
    name: "Runner",
    hp: 32,
    speed: 152,
    reward: 9,
    damage: 1,
    radius: 9,
    color: "#d6e04a",
    dark: "#7c832a",
  },
  brute: {
    name: "Brute",
    hp: 260,
    speed: 58,
    reward: 24,
    damage: 4,
    radius: 16,
    color: "#9a7550",
    dark: "#5a4330",
  },
  boss: {
    name: "Abomination",
    hp: 1700,
    speed: 50,
    reward: 160,
    damage: 12,
    radius: 24,
    color: "#a05cd8",
    dark: "#5b3080",
  },
};

const ZOMBIE_COST = { walker: 1, runner: 1.15, brute: 3.6 };

function generateWave(wave) {
  const list = [];
  let budget = 4 + wave * 1.95;

  const pool = ["walker"];
  if (wave >= 2) pool.push("runner");
  if (wave >= 4) pool.push("brute");

  const weights = { walker: 1 };
  if (wave >= 2) weights.runner = 0.35 + Math.min(0.5, wave * 0.03);
  if (wave >= 4) weights.brute = 0.15 + Math.min(0.5, (wave - 4) * 0.05);

  let guard = 0;
  while (budget > 0 && guard++ < 400) {
    const type = pickWeighted(pool, weights);
    const cost = ZOMBIE_COST[type];
    if (cost > budget) {
      if (budget >= ZOMBIE_COST.walker) {
        list.push("walker");
        budget -= ZOMBIE_COST.walker;
      } else break;
    } else {
      list.push(type);
      budget -= cost;
    }
  }

  if (wave % 5 === 0) {
    list.splice(Math.floor(list.length * 0.55), 0, "boss");
  }

  return list;
}

function zombieHpScale(wave) {
  return 1 + (wave - 1) * 0.17;
}
function zombieSpeedScale(wave) {
  return 1 + Math.min(0.2, (wave - 1) * 0.012);
}
