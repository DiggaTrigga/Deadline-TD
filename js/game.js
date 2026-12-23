/* ============================================================
   game.js — path, state, update loop & canvas rendering
   ============================================================ */

const TILE = CONFIG.TILE;

const Game = {
  state: "menu", // 'menu' | 'playing' | 'paused' | 'gameover' | 'victory'
  money: 0,
  lives: 0,
  wave: 0,
  kills: 0,
  speed: 1,
  time: 0,

  towers: [],
  zombies: [],
  projectiles: [],
  particles: [],
  effects: [],
  floats: [],

  spawnQueue: [],
  spawnTimer: 0,
  waveActive: false,

  placingType: null,
  selectedTower: null,
  hover: { x: 0, y: 0, gx: -1, gy: -1 },

  shake: 0,
  flash: 0,

  bg: null,
};

let ctx = null;

/* ─────────────────────── PATH ─────────────────────── */

const Path = (() => {
  const pts = CONFIG.PATH.map((p) => ({
    x: p.x * TILE + TILE / 2,
    y: p.y * TILE + TILE / 2,
  }));

  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(
      cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y),
    );
  }
  const length = cum[cum.length - 1];

  function pointAt(d) {
    if (d <= 0) return { x: pts[0].x, y: pts[0].y };
    if (d >= length)
      return { x: pts[pts.length - 1].x, y: pts[pts.length - 1].y };
    let lo = 0,
      hi = cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= d) lo = mid;
      else hi = mid;
    }
    const t = (d - cum[lo]) / (cum[hi] - cum[lo]);
    return {
      x: pts[lo].x + (pts[hi].x - pts[lo].x) * t,
      y: pts[lo].y + (pts[hi].y - pts[lo].y) * t,
    };
  }

  const cells = new Set();
  for (let i = 1; i < CONFIG.PATH.length; i++) {
    const a = CONFIG.PATH[i - 1],
      b = CONFIG.PATH[i];
    const dx = Math.sign(b.x - a.x),
      dy = Math.sign(b.y - a.y);
    let x = a.x,
      y = a.y;
    cells.add(`${x},${y}`);
    let guard = 0;
    while ((x !== b.x || y !== b.y) && guard++ < 100) {
      x += dx;
      y += dy;
      cells.add(`${x},${y}`);
    }
  }

  return { pts, cum, length, pointAt, cells };
})();

/* ─────────────────────── BACKGROUND ─────────────────────── */

function buildBackground() {
  const S = CONFIG.BG_RES;
  const c = document.createElement("canvas");
  c.width = CONFIG.W * S;
  c.height = CONFIG.H * S;
  const g = c.getContext("2d");
  g.scale(S, S);

  g.fillStyle = "#0c110e";
  g.fillRect(0, 0, CONFIG.W, CONFIG.H);

  for (let y = 0; y < CONFIG.ROWS; y++) {
    for (let x = 0; x < CONFIG.COLS; x++) {
      const n = hash2(x, y);
      const r = Math.floor(20 + n * 9);
      const gr = Math.floor(32 + n * 12);
      const b = Math.floor(24 + n * 9);
      g.fillStyle = `rgb(${r},${gr},${b})`;
      g.fillRect(x * TILE, y * TILE, TILE, TILE);
    }
  }

  for (let i = 0; i < 260; i++) {
    const x = hash2(i, 1) * CONFIG.W;
    const y = hash2(i, 2) * CONFIG.H;
    const gx = Math.floor(x / TILE),
      gy = Math.floor(y / TILE);
    if (Path.cells.has(`${gx},${gy}`)) continue;
    const n = hash2(i, 3);
    g.strokeStyle = `rgba(${60 + n * 30},${95 + n * 40},${55 + n * 25},0.35)`;
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (n - 0.5) * 5, y - 4 - n * 3);
    g.stroke();
  }

  g.strokeStyle = "rgba(255,255,255,0.02)";
  g.lineWidth = 1;
  for (let x = 0; x <= CONFIG.COLS; x++) {
    g.beginPath();
    g.moveTo(x * TILE + 0.5, 0);
    g.lineTo(x * TILE + 0.5, CONFIG.H);
    g.stroke();
  }
  for (let y = 0; y <= CONFIG.ROWS; y++) {
    g.beginPath();
    g.moveTo(0, y * TILE + 0.5);
    g.lineTo(CONFIG.W, y * TILE + 0.5);
    g.stroke();
  }

  g.lineJoin = "round";
  g.lineCap = "round";

  const strokePath = (width, color) => {
    g.beginPath();
    g.moveTo(Path.pts[0].x, Path.pts[0].y);
    for (let i = 1; i < Path.pts.length; i++)
      g.lineTo(Path.pts[i].x, Path.pts[i].y);
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  };

  strokePath(TILE * 0.92, "#0e0b09");
  strokePath(TILE * 0.78, "#2c2620");
  strokePath(TILE * 0.6, "#37302a");
  strokePath(TILE * 0.22, "#403830");

  for (let i = 0; i < 90; i++) {
    const d = hash2(i, 11) * Path.length;
    const p = Path.pointAt(d);
    const off = (hash2(i, 12) - 0.5) * TILE * 0.6;
    const a = hash2(i, 13) * Math.PI * 2;
    const px = p.x + Math.cos(a) * off;
    const py = p.y + Math.sin(a) * off;
    g.fillStyle = `rgba(${70 + hash2(i, 14) * 30},${62 + hash2(i, 15) * 25},${54 + hash2(i, 16) * 20},0.5)`;
    g.beginPath();
    g.arc(px, py, 1 + hash2(i, 17) * 2, 0, Math.PI * 2);
    g.fill();
  }

  const vg = g.createRadialGradient(
    CONFIG.W / 2,
    CONFIG.H / 2,
    CONFIG.H * 0.35,
    CONFIG.W / 2,
    CONFIG.H / 2,
    CONFIG.W * 0.72,
  );
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.55)");
  g.fillStyle = vg;
  g.fillRect(0, 0, CONFIG.W, CONFIG.H);

  return c;
}

/* ─────────────────────── HELPERS ─────────────────────── */

function towerStats(t) {
  return TOWERS[t.type].levels[t.level - 1];
}

function upgradeCost(t) {
  if (t.level >= CONFIG.MAX_LEVEL) return Infinity;
  return Math.round(TOWERS[t.type].cost * (t.level === 1 ? 0.85 : 1.35));
}

function canPlace(gx, gy) {
  if (gx < 0 || gy < 0 || gx >= CONFIG.COLS || gy >= CONFIG.ROWS) return false;
  if (Path.cells.has(`${gx},${gy}`)) return false;
  if (Game.towers.some((t) => t.gx === gx && t.gy === gy)) return false;
  return true;
}

function spawnInterval(wave) {
  const base = Math.max(0.32, 0.85 - wave * 0.022);
  return base * (0.75 + Math.random() * 0.5);
}

/* ─────────────────────── GAME FLOW ─────────────────────── */

function startGame() {
  Game.money = CONFIG.START_MONEY;
  Game.lives = CONFIG.START_LIVES;
  Game.wave = 0;
  Game.kills = 0;
  Game.time = 0;
  Game.speed = 1;
  Game.towers = [];
  Game.zombies = [];
  Game.projectiles = [];
  Game.particles = [];
  Game.effects = [];
  Game.floats = [];
  Game.spawnQueue = [];
  Game.spawnTimer = 0;
  Game.waveActive = false;
  Game.placingType = null;
  Game.selectedTower = null;
  Game.shake = 0;
  Game.flash = 0;
  Game.state = "playing";
}

function startWave() {
  if (Game.state !== "playing") return;
  if (Game.waveActive) return;
  if (Game.wave >= CONFIG.TOTAL_WAVES) return;

  Game.wave++;
  Game.spawnQueue = generateWave(Game.wave);
  Game.spawnTimer = 0.6;
  Game.waveActive = true;

  addFloatText(CONFIG.W / 2, 60, `WAVE ${Game.wave}`, "#a3e635");
  UI.hideWaveButton();
  UI.updateHUD();
}

function endWave() {
  if (Game.state !== "playing") return;
  Game.waveActive = false;

  const bonus = 25 + Game.wave * 6;
  Game.money += bonus;
  addFloatText(CONFIG.W / 2, 100, `Wave cleared  +${bonus}`, "#fbbf24");

  if (Game.wave >= CONFIG.TOTAL_WAVES) {
    victory();
  } else {
    SaveSystem.autoSave();
    UI.showWaveButton();
  }
  UI.updateHUD();
}

function gameOver() {
  if (Game.state === "gameover" || Game.state === "victory") return;
  Game.state = "gameover";
  UI.showGameOver();
}

function victory() {
  if (Game.state === "gameover" || Game.state === "victory") return;
  Game.state = "victory";
  UI.showVictory();
}

/* ─────────────────────── SPAWNING / DAMAGE ─────────────────────── */

function spawnZombie(type) {
  const def = ZOMBIES[type];
  const hp = def.hp * zombieHpScale(Game.wave);
  const p = Path.pointAt(0);

  Game.zombies.push({
    type,
    hp,
    maxHp: hp,
    speed: def.speed * zombieSpeedScale(Game.wave),
    reward: def.reward,
    damage: def.damage,
    radius: def.radius,
    color: def.color,
    dark: def.dark,
    dist: 0,
    x: p.x,
    y: p.y,
    angle: 0,
    slow: 0,
    hitFlash: 0,
    wobble: Math.random() * Math.PI * 2,
    dead: false,
  });
}

function spawnParticles(x, y, count, color) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = 40 + Math.random() * 110;
    Game.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.35 + Math.random() * 0.35,
      maxLife: 0.7,
      color,
      size: 1.4 + Math.random() * 2.4,
    });
  }
}

function addFloatText(x, y, text, color) {
  Game.floats.push({ x, y, text, color, life: 1.0, maxLife: 1.0, vy: -34 });
}

function damageZombie(z, amount, silent = false) {
  if (z.dead) return;
  z.hp -= amount;
  if (!silent) z.hitFlash = 1;

  if (z.hp <= 0) {
    z.dead = true;
    Game.money += z.reward;
    Game.kills++;
    spawnParticles(z.x, z.y, 8, z.color);
    addFloatText(z.x, z.y - z.radius - 4, `+${z.reward}`, "#fbbf24");
    UI.updateHUD();
  }
}

/* ─────────────────────── UPDATE ─────────────────────── */

function update(dt) {
  if (Game.state !== "playing") return;

  Game.time += dt;
  Game.shake = Math.max(0, Game.shake - dt * 30);
  Game.flash = Math.max(0, Game.flash - dt * 2.5);

  for (const z of Game.zombies) z.slow = 0;

  if (Game.waveActive && Game.spawnQueue.length > 0) {
    Game.spawnTimer -= dt;
    if (Game.spawnTimer <= 0) {
      spawnZombie(Game.spawnQueue.shift());
      Game.spawnTimer = spawnInterval(Game.wave);
    }
  }

  for (const t of Game.towers) updateTower(t, dt);
  for (const z of Game.zombies) updateZombie(z, dt);
  for (const p of Game.projectiles) updateProjectile(p, dt);

  for (const p of Game.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.vy += 60 * dt;
  }
  Game.particles = Game.particles.filter((p) => p.life > 0);

  for (const e of Game.effects) e.life -= dt;
  Game.effects = Game.effects.filter((e) => e.life > 0);

  for (const f of Game.floats) {
    f.life -= dt;
    f.y += f.vy * dt;
    f.vy *= 0.96;
  }
  Game.floats = Game.floats.filter((f) => f.life > 0);

  Game.zombies = Game.zombies.filter((z) => !z.dead);
  Game.projectiles = Game.projectiles.filter((p) => !p.dead);

  if (Game.lives <= 0) {
    Game.lives = 0;
    gameOver();
    return;
  }

  if (
    Game.waveActive &&
    Game.spawnQueue.length === 0 &&
    Game.zombies.length === 0
  ) {
    endWave();
  }
}

function updateTower(t, dt) {
  t.cooldown = Math.max(0, t.cooldown - dt);
  t.recoil = Math.max(0, t.recoil - dt * 6);

  const stats = towerStats(t);

  if (t.type === "frost") {
    for (const z of Game.zombies) {
      if (z.dead) continue;
      if (Math.hypot(z.x - t.x, z.y - t.y) <= stats.range + z.radius) {
        z.slow = Math.max(z.slow, stats.slow);
        damageZombie(z, stats.dot * dt, true);
      }
    }
    return;
  }

  if (t.cooldown > 0) return;
  const target = findTarget(t, stats.range);
  if (!target) return;

  t.angle = Math.atan2(target.y - t.y, target.x - t.x);
  t.cooldown = stats.cooldown;
  t.recoil = 1;
  fire(t, target, stats);
}

function findTarget(t, range) {
  let best = null,
    bestDist = -1;
  for (const z of Game.zombies) {
    if (z.dead) continue;
    if (
      Math.hypot(z.x - t.x, z.y - t.y) <= range + z.radius &&
      z.dist > bestDist
    ) {
      bestDist = z.dist;
      best = z;
    }
  }
  return best;
}

function fire(t, target, stats) {
  switch (t.type) {
    case "gunner":
      Game.projectiles.push({
        x: t.x,
        y: t.y,
        px: t.x,
        py: t.y,
        target,
        speed: stats.projSpeed,
        damage: stats.damage,
        splash: 0,
        kind: "bullet",
        color: TOWERS.gunner.color,
        dead: false,
      });
      break;

    case "cannon":
      Game.projectiles.push({
        x: t.x,
        y: t.y,
        px: t.x,
        py: t.y,
        target,
        speed: stats.projSpeed,
        damage: stats.damage,
        splash: stats.splash,
        kind: "shell",
        color: TOWERS.cannon.color,
        dead: false,
      });
      break;

    case "sniper":
      damageZombie(target, stats.damage);
      Game.effects.push({
        type: "beam",
        x1: t.x,
        y1: t.y,
        x2: target.x,
        y2: target.y,
        color: TOWERS.sniper.color,
        life: 0.14,
        maxLife: 0.14,
      });
      spawnParticles(target.x, target.y, 5, TOWERS.sniper.color);
      break;

    case "tesla":
      teslaChain(t, target, stats);
      break;
  }
}

function teslaChain(t, target, stats) {
  const hit = new Set();
  let cur = target;
  const pts = [{ x: t.x, y: t.y }];

  for (let i = 0; i < stats.chain && cur; i++) {
    hit.add(cur);
    pts.push({ x: cur.x, y: cur.y });
    damageZombie(cur, stats.damage);
    spawnParticles(cur.x, cur.y, 3, "#fde047");

    let next = null,
      bestD = 95;
    for (const z of Game.zombies) {
      if (z.dead || hit.has(z)) continue;
      const d = Math.hypot(z.x - cur.x, z.y - cur.y);
      if (d < bestD) {
        bestD = d;
        next = z;
      }
    }
    cur = next;
  }

  const jagged = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i];
    const segs = 3;
    for (let s = 1; s <= segs; s++) {
      const tt = s / segs;
      let x = a.x + (b.x - a.x) * tt;
      let y = a.y + (b.y - a.y) * tt;
      if (s < segs) {
        const nx = -(b.y - a.y),
          ny = b.x - a.x;
        const len = Math.hypot(nx, ny) || 1;
        const j = (Math.random() - 0.5) * 14;
        x += (nx / len) * j;
        y += (ny / len) * j;
      }
      jagged.push({ x, y });
    }
  }

  Game.effects.push({
    type: "lightning",
    points: jagged,
    life: 0.18,
    maxLife: 0.18,
  });
}

function updateZombie(z, dt) {
  if (z.dead) return;
  z.dist += z.speed * (1 - z.slow) * dt;

  const pos = Path.pointAt(z.dist);
  const ahead = Path.pointAt(z.dist + 6);
  z.x = pos.x;
  z.y = pos.y;

  if (Math.hypot(ahead.x - pos.x, ahead.y - pos.y) > 0.01) {
    z.angle = Math.atan2(ahead.y - pos.y, ahead.x - pos.x);
  }

  z.wobble += dt * (4 + z.speed * 0.04);
  z.hitFlash = Math.max(0, z.hitFlash - dt * 5);

  if (z.dist >= Path.length) {
    z.dead = true;
    Game.lives -= z.damage;
    Game.flash = 1;
    Game.shake = 10;
    addFloatText(z.x, z.y - 10, `-${z.damage}`, "#ef4444");
  }
}

function updateProjectile(p, dt) {
  p.px = p.x;
  p.py = p.y;

  let tx, ty;
  if (p.target && !p.target.dead) {
    tx = p.target.x;
    ty = p.target.y;
  } else {
    tx = p.tx ?? p.x;
    ty = p.ty ?? p.y;
  }
  p.tx = tx;
  p.ty = ty;

  const dx = tx - p.x,
    dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const step = p.speed * dt;

  if (d <= step || d < 0.001) {
    p.x = tx;
    p.y = ty;
    impact(p);
    p.dead = true;
  } else {
    p.x += (dx / d) * step;
    p.y += (dy / d) * step;
  }
}

function impact(p) {
  if (p.splash > 0) {
    for (const z of Game.zombies) {
      if (z.dead) continue;
      const d = Math.hypot(z.x - p.x, z.y - p.y);
      if (d <= p.splash + z.radius) {
        const falloff = 1 - Math.min(1, d / (p.splash + z.radius)) * 0.45;
        damageZombie(z, p.damage * falloff);
      }
    }
    Game.effects.push({
      type: "explosion",
      x: p.x,
      y: p.y,
      r: p.splash,
      life: 0.32,
      maxLife: 0.32,
    });
    spawnParticles(p.x, p.y, 14, "#fb923c");
    Game.shake = Math.max(Game.shake, 5);
  } else {
    if (p.target && !p.target.dead) damageZombie(p.target, p.damage);
    spawnParticles(p.x, p.y, 3, p.color);
  }
}

/* ─────────────────────── INPUT ─────────────────────── */

function handleClick(x, y) {
  if (Game.state !== "playing") return;

  const gx = Math.floor(x / TILE);
  const gy = Math.floor(y / TILE);

  if (Game.placingType) {
    tryPlaceTower(gx, gy);
    return;
  }

  const t = Game.towers.find((t) => Math.hypot(t.x - x, t.y - y) < TILE * 0.62);
  if (t) {
    Game.selectedTower = t;
    UI.showInspector(t);
  } else {
    UI.hideInspector();
  }
}

function tryPlaceTower(gx, gy) {
  const type = Game.placingType;
  const def = TOWERS[type];

  if (!canPlace(gx, gy)) return;

  if (Game.money < def.cost) {
    UI.shakeCard(type);
    return;
  }

  Game.money -= def.cost;
  Game.towers.push({
    type,
    gx,
    gy,
    x: gx * TILE + TILE / 2,
    y: gy * TILE + TILE / 2,
    level: 1,
    cooldown: 0,
    angle: -Math.PI / 2,
    recoil: 0,
    invested: def.cost,
  });

  UI.hideInspector();

  if (Game.money < def.cost) Game.placingType = null;

  UI.updateHUD();
  UI.updateShop();
}

function upgradeSelectedTower() {
  const t = Game.selectedTower;
  if (!t || t.level >= CONFIG.MAX_LEVEL) return;

  const cost = upgradeCost(t);
  if (Game.money < cost) return;

  Game.money -= cost;
  t.invested += cost;
  t.level++;

  addFloatText(t.x, t.y - 22, `Lv ${t.level}`, TOWERS[t.type].color);
  spawnParticles(t.x, t.y, 10, TOWERS[t.type].color);

  UI.updateHUD();
  UI.updateInspector();
}

function sellSelectedTower() {
  const t = Game.selectedTower;
  if (!t) return;

  const value = Math.round(t.invested * CONFIG.SELL_RATIO);
  Game.money += value;
  Game.towers = Game.towers.filter((x) => x !== t);

  addFloatText(t.x, t.y - 22, `+${value}`, "#fbbf24");
  spawnParticles(t.x, t.y, 8, "#94a3b8");

  UI.hideInspector();
  UI.updateHUD();
}

/* ─────────────────────── RENDER ─────────────────────── */

function render() {
  if (!ctx) return;
  const g = ctx;

  // Clear bitmap (in bitmap space, so it covers the whole canvas)
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#060a08";
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.restore();

  g.save();

  if (Game.shake > 0) {
    g.translate(
      (Math.random() - 0.5) * Game.shake,
      (Math.random() - 0.5) * Game.shake,
    );
  }

  g.drawImage(Game.bg, 0, 0, CONFIG.W, CONFIG.H);

  if (Game.placingType && Game.hover.gx >= 0) {
    const def = TOWERS[Game.placingType];
    const x = Game.hover.gx * TILE + TILE / 2;
    const y = Game.hover.gy * TILE + TILE / 2;
    const valid = canPlace(Game.hover.gx, Game.hover.gy);
    drawRange(g, x, y, def.levels[0].range, valid ? def.color : "#ef4444");
  } else if (Game.selectedTower) {
    const t = Game.selectedTower;
    drawRange(g, t.x, t.y, towerStats(t).range, TOWERS[t.type].color);
  }

  for (const t of Game.towers) drawTower(g, t);
  for (const z of Game.zombies) drawZombie(g, z);
  for (const p of Game.projectiles) drawProjectile(g, p);
  for (const e of Game.effects) drawEffect(g, e);
  for (const p of Game.particles) drawParticle(g, p);
  for (const f of Game.floats) drawFloat(g, f);

  if (Game.placingType && Game.hover.gx >= 0) {
    const valid = canPlace(Game.hover.gx, Game.hover.gy);
    drawTower(
      g,
      {
        type: Game.placingType,
        x: Game.hover.gx * TILE + TILE / 2,
        y: Game.hover.gy * TILE + TILE / 2,
        level: 1,
        angle: -Math.PI / 2,
        recoil: 0,
      },
      true,
      valid,
    );
  }

  if (Game.flash > 0) {
    g.fillStyle = `rgba(239,68,68,${Game.flash * 0.35})`;
    g.fillRect(0, 0, CONFIG.W, CONFIG.H);
  }

  g.restore();
}

function drawRange(g, x, y, r, color) {
  g.save();
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = color + "0d";
  g.fill();
  g.strokeStyle = color + "66";
  g.lineWidth = 1.5;
  g.setLineDash([6, 6]);
  g.stroke();
  g.restore();
}

function drawTower(g, t, ghost = false, valid = true) {
  const def = TOWERS[t.type];

  g.save();
  g.translate(t.x, t.y);

  if (ghost) g.globalAlpha = 0.68;

  g.fillStyle = "rgba(0,0,0,0.35)";
  g.beginPath();
  g.ellipse(0, 5, 16, 12, 0, 0, Math.PI * 2);
  g.fill();

  g.fillStyle = ghost ? (valid ? "#2c4a1e" : "#4a1e1e") : "#1a221c";
  roundRect(g, -15, -15, 30, 30, 9);
  g.fill();

  g.strokeStyle = ghost ? (valid ? "#a3e635" : "#ef4444") : def.dark;
  g.lineWidth = 1.5;
  roundRect(g, -15, -15, 30, 30, 9);
  g.stroke();

  if (!ghost) {
    g.fillStyle = "#232e26";
    roundRect(g, -11, -11, 22, 22, 6);
    g.fill();
  }

  if (!ghost && (t.level || 1) > 1) {
    for (let i = 0; i < t.level; i++) {
      g.fillStyle = def.color;
      g.beginPath();
      g.arc(-8 + i * 8, 12.5, 1.7, 0, Math.PI * 2);
      g.fill();
    }
  }

  g.rotate(t.angle || 0);
  const rec = (t.recoil || 0) * 4;

  g.fillStyle = def.color;

  switch (t.type) {
    case "gunner":
      roundRect(g, 2 - rec, -3, 17, 6, 2);
      g.fill();
      break;
    case "cannon":
      roundRect(g, 2 - rec, -5.5, 19, 11, 3.5);
      g.fill();
      g.fillStyle = "rgba(0,0,0,0.35)";
      roundRect(g, 15 - rec, -6.5, 5, 13, 2);
      g.fill();
      break;
    case "sniper":
      roundRect(g, 2 - rec, -2, 26, 4, 2);
      g.fill();
      g.fillStyle = def.dark;
      roundRect(g, 10 - rec, -3.5, 5, 7, 1.5);
      g.fill();
      break;
    case "tesla":
      g.beginPath();
      g.arc(8, 0, 6.5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.55)";
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(8, 0, 3.5, 0, Math.PI * 2);
      g.stroke();
      break;
    case "frost":
      g.beginPath();
      g.moveTo(14, 0);
      g.lineTo(6, -7);
      g.lineTo(-2, 0);
      g.lineTo(6, 7);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(255,255,255,0.45)";
      g.lineWidth = 1;
      g.stroke();
      break;
  }

  g.fillStyle = def.dark;
  g.beginPath();
  g.arc(0, 0, 7.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = def.color;
  g.beginPath();
  g.arc(0, 0, 4.5, 0, Math.PI * 2);
  g.fill();

  g.restore();
}

function drawZombie(g, z) {
  const r = z.radius;
  g.save();
  g.translate(z.x, z.y);

  g.fillStyle = "rgba(0,0,0,0.28)";
  g.beginPath();
  g.ellipse(0, r * 0.55, r * 0.95, r * 0.5, 0, 0, Math.PI * 2);
  g.fill();

  g.rotate(z.angle);

  const hit = z.hitFlash > 0;
  const bodyColor = hit ? "#ffffff" : z.color;
  const darkColor = hit ? "#dddddd" : z.dark;

  const swing = Math.sin(z.wobble) * 0.18;
  g.fillStyle = darkColor;
  for (const side of [-1, 1]) {
    const a = side * (0.72 + swing * side);
    g.beginPath();
    g.arc(
      Math.cos(a) * r * 1.12,
      Math.sin(a) * r * 1.12,
      r * 0.32,
      0,
      Math.PI * 2,
    );
    g.fill();
  }

  g.fillStyle = bodyColor;
  g.beginPath();
  g.arc(0, 0, r, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = darkColor;
  g.lineWidth = Math.max(1, r * 0.14);
  g.stroke();

  g.fillStyle = hit ? "#ffffff" : shade(z.color, 1.25);
  g.beginPath();
  g.arc(r * 0.32, 0, r * 0.56, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = darkColor;
  g.lineWidth = Math.max(0.8, r * 0.1);
  g.stroke();

  g.fillStyle = hit ? "#ffffff" : "#ff2d55";
  g.beginPath();
  g.arc(r * 0.62, -r * 0.2, r * 0.13, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.arc(r * 0.62, r * 0.2, r * 0.13, 0, Math.PI * 2);
  g.fill();

  g.restore();

  if (z.hp < z.maxHp) {
    const w = Math.max(20, r * 2.2);
    const bx = z.x - w / 2;
    const by = z.y - r - 9;

    g.fillStyle = "rgba(0,0,0,0.65)";
    roundRect(g, bx, by, w, 4, 2);
    g.fill();

    const pct = clamp(z.hp / z.maxHp, 0, 1);
    g.fillStyle = pct > 0.55 ? "#84cc16" : pct > 0.28 ? "#f59e0b" : "#ef4444";
    roundRect(g, bx, by, w * pct, 4, 2);
    g.fill();
  }

  if (z.slow > 0.02) {
    g.strokeStyle = `rgba(56,189,248,${0.35 + z.slow * 0.6})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(z.x, z.y, r + 3.5, 0, Math.PI * 2);
    g.stroke();
  }
}

function drawProjectile(g, p) {
  if (p.kind === "shell") {
    g.fillStyle = "#1a1a1a";
    g.beginPath();
    g.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = p.color;
    g.beginPath();
    g.arc(p.x - 1, p.y - 1, 2.2, 0, Math.PI * 2);
    g.fill();
  } else {
    g.strokeStyle = p.color;
    g.lineWidth = 3;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(p.px, p.py);
    g.lineTo(p.x, p.y);
    g.stroke();

    g.fillStyle = "#fff9c4";
    g.beginPath();
    g.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
    g.fill();
  }
}

function drawEffect(g, e) {
  const t = e.life / e.maxLife;

  if (e.type === "explosion") {
    const p = 1 - t;
    const r = e.r * (0.4 + p * 0.9);
    g.save();
    g.globalAlpha = t * 0.9;
    const grad = g.createRadialGradient(e.x, e.y, 0, e.x, e.y, r);
    grad.addColorStop(0, "rgba(255,220,150,0.9)");
    grad.addColorStop(0.5, "rgba(251,146,60,0.6)");
    grad.addColorStop(1, "rgba(251,146,60,0)");
    g.fillStyle = grad;
    g.beginPath();
    g.arc(e.x, e.y, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  } else if (e.type === "beam") {
    g.save();
    g.globalAlpha = t;
    g.strokeStyle = e.color;
    g.lineWidth = 2 + t * 2;
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(e.x1, e.y1);
    g.lineTo(e.x2, e.y2);
    g.stroke();
    g.strokeStyle = "#ffffff";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(e.x1, e.y1);
    g.lineTo(e.x2, e.y2);
    g.stroke();
    g.restore();
  } else if (e.type === "lightning") {
    g.save();
    g.globalAlpha = t;
    g.strokeStyle = "#fde047";
    g.lineWidth = 2.5;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.shadowColor = "#facc15";
    g.shadowBlur = 14;
    g.beginPath();
    g.moveTo(e.points[0].x, e.points[0].y);
    for (let i = 1; i < e.points.length; i++)
      g.lineTo(e.points[i].x, e.points[i].y);
    g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = "#ffffff";
    g.lineWidth = 1;
    g.stroke();
    g.restore();
  }
}

function drawParticle(g, p) {
  const t = p.life / p.maxLife;
  g.globalAlpha = Math.max(0, t);
  g.fillStyle = p.color;
  g.beginPath();
  g.arc(p.x, p.y, Math.max(0.2, p.size * t), 0, Math.PI * 2);
  g.fill();
  g.globalAlpha = 1;
}

function drawFloat(g, f) {
  const t = f.life / f.maxLife;
  g.save();
  g.globalAlpha = Math.min(1, t * 2);
  g.font = '600 14px "Space Grotesk", sans-serif';
  g.textAlign = "center";
  g.lineWidth = 3;
  g.strokeStyle = "rgba(0,0,0,0.7)";
  g.strokeText(f.text, f.x, f.y);
  g.fillStyle = f.color;
  g.fillText(f.text, f.x, f.y);
  g.restore();
}

/* ─────────────────────── SAVE SYSTEM ─────────────────────── */

const SaveSystem = {
  KEY: "deadline_saves_v1",

  all() {
    try {
      return JSON.parse(localStorage.getItem(this.KEY) || "{}");
    } catch {
      return {};
    }
  },

  write(saves) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify(saves));
    } catch {
      /* storage full or blocked */
    }
  },

  serialize() {
    return {
      money: Game.money,
      lives: Game.lives,
      wave: Game.wave,
      kills: Game.kills,
      waveActive: Game.waveActive,
      towers: Game.towers.map((t) => ({
        type: t.type,
        gx: t.gx,
        gy: t.gy,
        level: t.level,
        invested: t.invested,
      })),
      timestamp: Date.now(),
    };
  },

  deserialize(data) {
    Game.money = data.money ?? CONFIG.START_MONEY;
    Game.lives = data.lives ?? CONFIG.START_LIVES;
    Game.wave = data.wave ?? 0;
    Game.kills = data.kills ?? 0;
    // If the save was mid-wave, roll back to before that wave started
    if (data.waveActive) Game.wave = Math.max(0, Game.wave - 1);

    Game.towers = (data.towers || []).map((t) => ({
      type: t.type,
      gx: t.gx,
      gy: t.gy,
      x: t.gx * TILE + TILE / 2,
      y: t.gy * TILE + TILE / 2,
      level: t.level,
      invested: t.invested,
      cooldown: 0,
      angle: -Math.PI / 2,
      recoil: 0,
    }));

    Game.zombies = [];
    Game.projectiles = [];
    Game.particles = [];
    Game.effects = [];
    Game.floats = [];
    Game.spawnQueue = [];
    Game.spawnTimer = 0;
    Game.waveActive = false;
    Game.placingType = null;
    Game.selectedTower = null;
    Game.shake = 0;
    Game.flash = 0;
    Game.speed = 1;
    Game.time = 0;
  },

  autoSave() {
    const saves = this.all();
    saves.auto = this.serialize();
    this.write(saves);
  },

  saveManual() {
    const saves = this.all();
    const id = `manual_${Date.now()}`;
    saves[id] = this.serialize();
    this.write(saves);
    return id;
  },

  load(key) {
    const saves = this.all();
    if (!saves[key]) return false;
    this.deserialize(saves[key]);
    return true;
  },

  delete(key) {
    const saves = this.all();
    delete saves[key];
    this.write(saves);
  },

  list() {
    const saves = this.all();
    return Object.entries(saves)
      .map(([key, data]) => ({ key, ...data }))
      .sort((a, b) => b.timestamp - a.timestamp);
  },

  hasAny() {
    return this.list().length > 0;
  },
};
