export default class Projectile {
  constructor(scene, x, y, target, stats, kind) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.target = target;
    this.speed = stats.projSpeed;
    this.damage = stats.damage;
    this.splash = stats.splash || 0;
    this.kind = kind; // 'bullet' | 'shell'
    this.alive = true;

    this.tx = target.x;
    this.ty = target.y;

    const key = kind === "shell" ? "proj_shell" : "proj_bullet";
    const size = kind === "shell" ? 34 : 18;

    this.sprite = scene.add.sprite(x, y, key);
    this.sprite.setDisplaySize(size, size);
    this.sprite.setDepth(11);
    this.sprite.setRotation(Math.atan2(this.ty - y, this.tx - x));
  }

  update(dt) {
    if (!this.alive) return;

    if (this.target && this.target.alive) {
      this.tx = this.target.x;
      this.ty = this.target.y;
    }

    const dx = this.tx - this.x;
    const dy = this.ty - this.y;
    const d = Math.hypot(dx, dy);
    const step = this.speed * dt;

    if (d <= step || d < 1) {
      this.x = this.tx;
      this.y = this.ty;
      this._impact();
      this._destroy();
      return;
    }

    this.x += (dx / d) * step;
    this.y += (dy / d) * step;
    this.sprite.setPosition(this.x, this.y);
    this.sprite.setRotation(Math.atan2(dy, dx));
  }

  _impact() {
    if (this.splash > 0) {
      for (const z of this.scene.zombies) {
        if (!z.alive) continue;
        const d = Math.hypot(z.x - this.x, z.y - this.y);
        if (d <= this.splash) {
          const falloff = 1 - Math.min(1, d / this.splash) * 0.5;
          z.takeDamage(this.damage * falloff, { color: "#fb923c" });
        }
      }
      this.scene._spawnExplosion(this.x, this.y, this.splash);
    } else {
      if (this.target && this.target.alive) {
        this.target.takeDamage(this.damage, { color: "#e4eee7" });
      }
    }
  }

  _destroy() {
    this.alive = false;
    if (this.sprite) {
      this.sprite.destroy();
      this.sprite = null;
    }
  }
}
