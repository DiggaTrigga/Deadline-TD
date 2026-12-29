import Phaser from "phaser";
import {
  ZOMBIES,
  ZOMBIE_DISPLAY_SIZE,
  zombieHpScale,
  zombieSpeedScale,
} from "../config.js";

export default class Zombie extends Phaser.GameObjects.Sprite {
  constructor(scene, type, dist) {
    const pt = scene._getPointAt(dist);
    super(scene, pt.x, pt.y, `${type}_0`);

    scene.add.existing(this);

    const size = ZOMBIE_DISPLAY_SIZE[type] || 64;
    this.setDisplaySize(size, size);
    this.setDepth(10);

    const animKey = `${type}-walk`;
    if (this.scene.anims.exists(animKey)) this.play(animKey);

    this.zombieType = type;
    this.def = ZOMBIES[type];
    const wave = scene.waveManager ? Math.max(1, scene.waveManager.wave) : 1;

    this.maxHp = Math.round(this.def.hp * zombieHpScale(wave));
    this.hp = this.maxHp;
    this.speed = this.def.speed * zombieSpeedScale(wave);
    this.reward = this.def.reward;
    this.damage = this.def.damage;

    this.dist = dist;
    this.slow = 0;
    this.alive = true;
    this.reachedBase = false;
  }

  updateZombie(dt, pathLength, getPointAt) {
    if (!this.alive) return;
    const spMul = 1 - this.slow;
    this.dist += this.speed * spMul * dt;

    if (this.dist >= pathLength) {
      this.reachedBase = true;
      return;
    }

    const pt = getPointAt(this.dist);
    const next = getPointAt(this.dist + 4);
    this.setPosition(pt.x, pt.y);

    // Keep the sprite upright — never rotate. Only flip horizontally when
    // actually moving left so it still faces its direction of travel.
    const dx = next.x - pt.x;
    if (Math.abs(dx) > 0.5) {
      this.setFlipX(dx < 0);
    }
    this.setRotation(0);

    this.slow = 0;
  }

  applySlow(amount) {
    this.slow = Math.max(this.slow, amount);
  }

  takeDamage(amount, opts = {}) {
    if (!this.alive) return;
    this.hp -= amount;

    if (!opts.silent && this.scene._spawnDamageNumber) {
      this.scene._spawnDamageNumber(
        this.x,
        this.y,
        amount,
        opts.color || "#ffffff",
      );
    }

    if (this.hp <= 0) {
      this.alive = false;
      this.scene._onZombieKilled(this);
      this.destroy();
    }
  }
}
