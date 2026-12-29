import { TOWERS, CONFIG } from "../config.js";

export default class Tower {
  constructor(scene, type, gridX, gridY) {
    this.scene = scene;
    this.type = type;
    this.gridX = gridX;
    this.gridY = gridY;
    this.level = 1;
    this.data = TOWERS[type];
    this.invested = this.data.cost;
    this.cooldown = 0;

    const T = CONFIG.TILE_DISPLAY;
    this.x = gridX * T + T / 2;
    this.y = gridY * T + T / 2;

    const baseKey = `tower_${type}_base`;
    const turretKey = `tower_${type}_turret`;

    this.baseSprite = scene.add.sprite(this.x, this.y, baseKey);
    this.baseSprite.setDisplaySize(T, T);
    this.baseSprite.setDepth(4);

    this.turretSprite = scene.add.sprite(this.x, this.y, turretKey);
    this.turretSprite.setDisplaySize(T, T);
    this.turretSprite.setDepth(5);
  }

  getStats() {
    return this.data.levels[this.level - 1];
  }

  getUpgradeCost() {
    if (this.level >= CONFIG.MAX_LEVEL) return Infinity;
    return Math.round(this.data.cost * (this.level === 1 ? 0.85 : 1.35));
  }

  getSellValue() {
    return Math.round(this.invested * CONFIG.SELL_RATIO);
  }

  upgrade() {
    if (this.level >= CONFIG.MAX_LEVEL) return false;
    const cost = this.getUpgradeCost();
    this.level++;
    this.invested += cost;
    return true;
  }

  destroy() {
    this.baseSprite.destroy();
    this.turretSprite.destroy();
  }

  /* ─────────── COMBAT ─────────── */

  update(delta, zombies) {
    const dt = delta / 1000;
    const stats = this.getStats();

    // Frost aura — silent DOT (no damage numbers), applies slow every frame
    if (this.type === "frost") {
      for (const z of zombies) {
        if (!z.alive) continue;
        const d = Math.hypot(z.x - this.x, z.y - this.y);
        if (d <= stats.range) {
          z.applySlow(stats.slow);
          z.takeDamage(stats.dot * dt, { silent: true });
        }
      }
      return;
    }

    this.cooldown -= dt;
    if (this.cooldown > 0) return;

    const target = this._findTarget(zombies, stats.range);
    if (!target) return;

    const ang = Math.atan2(target.y - this.y, target.x - this.x);
    this.turretSprite.setRotation(ang);
    this.cooldown = stats.cooldown;

    this._fire(target, stats);
  }

  _findTarget(zombies, range) {
    let best = null;
    let bestDist = -1;
    for (const z of zombies) {
      if (!z.alive) continue;
      const d = Math.hypot(z.x - this.x, z.y - this.y);
      if (d <= range && z.dist > bestDist) {
        bestDist = z.dist;
        best = z;
      }
    }
    return best;
  }

  _fire(target, stats) {
    const scene = this.scene;

    switch (this.type) {
      case "gunner":
        scene._spawnProjectile(this.x, this.y, target, stats, "bullet");
        break;

      case "cannon":
        scene._spawnProjectile(this.x, this.y, target, stats, "shell");
        break;

      case "sniper":
        target.takeDamage(stats.damage, { color: "#c084fc" });
        scene._spawnBeam(this.x, this.y, target.x, target.y, 0xc084fc);
        break;

      case "tesla":
        this._teslaChain(target, stats);
        break;
    }
  }

  _teslaChain(target, stats) {
    const scene = this.scene;
    const hit = new Set();
    let cur = target;
    const points = [{ x: this.x, y: this.y }];

    for (let i = 0; i < stats.chain && cur; i++) {
      hit.add(cur);
      points.push({ x: cur.x, y: cur.y });
      cur.takeDamage(stats.damage, { color: "#fde047" });

      let next = null;
      let bestD = 130;
      for (const z of scene.zombies) {
        if (!z.alive || hit.has(z)) continue;
        const d = Math.hypot(z.x - cur.x, z.y - cur.y);
        if (d < bestD) {
          bestD = d;
          next = z;
        }
      }
      cur = next;
    }

    scene._spawnLightning(points);
  }
}
