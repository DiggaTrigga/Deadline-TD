import { CONFIG, generateWave } from "../config.js";

export default class WaveManager {
  constructor(scene) {
    this.scene = scene;
    this.wave = 0;
    this.active = false;
    this.queue = [];
    this.spawnTimer = 0;
  }

  startWave() {
    if (this.active) return false;
    const isEndless = this.scene.mode === "endless";
    if (!isEndless && this.wave >= CONFIG.TOTAL_WAVES) return false;

    this.wave++;
    this.queue = generateWave(this.wave);
    this.active = true;
    this.spawnTimer = 0.5;
    return true;
  }

  update(dt) {
    if (!this.active) return;

    if (this.queue.length > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        const type = this.queue.shift();
        this.scene._spawnZombie(type);
        const base = Math.max(0.32, 0.85 - this.wave * 0.022);
        this.spawnTimer = base * (0.75 + Math.random() * 0.5);
      }
    } else if (this.scene.zombies.length === 0) {
      this.active = false;
      this.scene._onWaveComplete();
    }
  }
}
