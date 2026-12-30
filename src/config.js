export const CONFIG = {
  START_MONEY: 240,
  START_LIVES: 20,
  TOTAL_WAVES: 20,
  SELL_RATIO: 0.65,
  MAX_LEVEL: 3,
  TILE_DISPLAY: 64,
  TILE_SOURCE: 128,
  SCALE: 0.5,
  WORLD_W: 1152,
  WORLD_H: 704,
};

export const TOWERS = {
  gunner: {
    name: "Gunner",
    cost: 55,
    priceStep: 0.3,
    levels: [
      { damage: 14, range: 190, cooldown: 0.3, projSpeed: 640 },
      { damage: 25, range: 210, cooldown: 0.26, projSpeed: 700 },
      { damage: 42, range: 235, cooldown: 0.21, projSpeed: 760 },
    ],
  },
  frost: {
    name: "Cryo",
    cost: 85,
    levels: [
      { slow: 0.35, range: 155, dot: 4 },
      { slow: 0.46, range: 175, dot: 8 },
      { slow: 0.56, range: 200, dot: 14 },
    ],
  },
  cannon: {
    name: "Cannon",
    cost: 120,
    levels: [
      { damage: 36, range: 210, cooldown: 1.5, splash: 90, projSpeed: 430 },
      { damage: 58, range: 230, cooldown: 1.4, splash: 100, projSpeed: 470 },
      { damage: 88, range: 250, cooldown: 1.3, splash: 115, projSpeed: 510 },
    ],
  },
  sniper: {
    name: "Sniper",
    cost: 165,
    // Slow, heavy single shots at the toughest zombie: a boss killer, weak vs swarms.
    priceStep: 0.4,
    levels: [
      { damage: 90, range: 320, cooldown: 2.4 },
      { damage: 150, range: 350, cooldown: 2.1 },
      { damage: 240, range: 390, cooldown: 1.8 },
    ],
  },
  tesla: {
    name: "Tesla",
    cost: 210,
    levels: [
      { damage: 20, range: 195, cooldown: 0.85, chain: 3 },
      { damage: 32, range: 215, cooldown: 0.75, chain: 4 },
      { damage: 48, range: 240, cooldown: 0.65, chain: 5 },
    ],
  },
};

export const TOWER_ORDER = ["gunner", "frost", "cannon", "sniper", "tesla"];

export const ZOMBIES = {
  walker: {
    name: "Walker",
    hp: 55,
    speed: 90,
    reward: 7,
    damage: 1,
    color: "#8fbc5a",
  },
  runner: {
    name: "Runner",
    hp: 32,
    speed: 160,
    reward: 9,
    damage: 1,
    color: "#d6e04a",
  },
  brute: {
    name: "Brute",
    hp: 260,
    speed: 65,
    reward: 24,
    damage: 4,
    armor: 8, // taken off every hit
    color: "#9a7550",
  },
  boss: {
    name: "Abomination",
    hp: 1100,
    speed: 55,
    reward: 160,
    damage: 12,
    armor: 9,
    color: "#a05cd8",
  },
};

export const ZOMBIE_DISPLAY_SIZE = {
  walker: 64,
  runner: 56,
  brute: 76,
  boss: 96,
};

export const ZOMBIE_COST = { walker: 1, runner: 1.15, brute: 3.6 };

export function pickWeighted(items, weights) {
  let total = 0;
  for (const it of items) total += weights[it] || 0;
  if (total <= 0) return items[0];
  let r = Math.random() * total;
  for (const it of items) {
    r -= weights[it] || 0;
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

export function generateWave(wave) {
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

export function zombieHpScale(wave) {
  const w = wave - 1;
  return 1 + w * 0.17 + w * w * 0.003;
}

// Kills pay less as the waves go on, so money stays tight.
export function rewardScale(wave) {
  return Math.max(0.6, 1 - (wave - 1) * 0.012);
}

// Every extra copy of the same tower costs more than the last one.
export function towerPrice(type, owned) {
  const { cost, priceStep = 0.12 } = TOWERS[type];
  return Math.round(cost * (1 + priceStep * owned));
}

export const LEVELS = {
  1: { name: "Outskirts", note: "A balanced road." },
  2: { name: "Switchback", note: "Long and winding. Room to build." },
  3: { name: "Shortcut", note: "A short road. Very little time." },
};

export function zombieSpeedScale(wave) {
  return 1 + Math.min(0.2, (wave - 1) * 0.012);
}
