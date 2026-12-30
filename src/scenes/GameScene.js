import Phaser from "phaser";
import {
  CONFIG,
  TOWERS,
  TOWER_ORDER,
  ZOMBIE_DISPLAY_SIZE,
  towerPrice,
} from "../config.js";
import Settings from "../systems/Settings.js";
import Tower from "../entities/Tower.js";
import Zombie from "../entities/Zombie.js";
import Projectile from "../entities/Projectile.js";
import WaveManager from "../systems/WaveManager.js";
import SaveSystem from "../systems/SaveSystem.js";
import { fillSides } from "../view.js";
import Hud from "../ui/Hud.js";
import Shop from "../ui/Shop.js";

const ANIM_FPS = { walker: 8, runner: 12, brute: 6, boss: 5 };

export default class GameScene extends Phaser.Scene {
  constructor() {
    super("Game");
  }

  create(data) {
    this.mode = (data && data.mode) || "standard";
    // A save decides the level, and the map has to be known before it is built.
    const saved = data?.loadFrom ? SaveSystem.load(data.loadFrom) : null;
    this.level = saved?.level || data?.level || 1;

    this.money = CONFIG.START_MONEY;
    this.lives = CONFIG.START_LIVES;
    this.wave = 0;
    this.kills = 0;

    this.towers = [];
    this.zombies = [];
    this.projectiles = [];

    this.placingType = null;
    this.selectedTower = null;
    this.pointerGrid = { x: -1, y: -1 };
    this.gameOver = false;
    this.paused = false;
    this.speedMultiplier = 1;
    this.pauseOverlay = null;
    this.ownsAuto = data?.loadFrom === "auto";
    this.fpsText = null;

    if (!this._buildTilemap()) {
      console.error("Failed to build tilemap");
      return;
    }

    const dpr = Settings.getDpr();
    this.cameras.main.setZoom(dpr);
    this.cameras.main.centerOn(CONFIG.WORLD_W / 2, CONFIG.WORLD_H / 2);

    this._registerAnims();

    this.waveManager = new WaveManager(this);

    this.hpBars = this.add.graphics();
    this.hpBars.setDepth(16);

    this._buildHUD();
    this._buildHUDControls();
    this._buildShop();
    this._buildInspector();
    this._createGhost();
    this._createWaveButton();
    this._setupInput();

    if (Settings.get("showFps")) {
      this.fpsText = this.add
        .text(12, 70, "0 FPS", {
          fontFamily: "Barlow, sans-serif",
          fontSize: "12px",
          color: "#9a988a",
        })
        .setDepth(90);
    }

    if (data && data.loadFrom) {
      const save = SaveSystem.load(data.loadFrom);
      if (save) this._applySave(save);
    }

    this._updateHUD();
    this._updateShop();
  }

  /* ─────────── UPDATE ─────────── */

  update(time, delta) {
    if (this.fpsText) {
      this.fpsText.setText(Math.round(this.game.loop.actualFps) + " FPS");
    }

    if (this.gameOver || this.paused) return;

    const scaledDelta = delta * this.speedMultiplier;
    const dt = scaledDelta / 1000;

    for (const z of this.zombies) {
      if (!z.alive) continue;
      z.updateZombie(dt, this.pathLength, (d) => this._getPointAt(d));
      if (z.reachedBase) this._onZombieReachedBase(z);
    }

    for (const t of this.towers) t.update(scaledDelta, this.zombies);

    for (const p of this.projectiles) p.update(dt);
    this.projectiles = this.projectiles.filter((p) => p.alive);

    this.zombies = this.zombies.filter((z) => z.alive && !z.reachedBase);

    this.waveManager.update(dt);

    this._redrawHpBars();

    if (this.lives <= 0 && !this.gameOver) this._endGame(false);
  }

  /* ─────────── TILEMAP ─────────── */

  _buildTilemap() {
    const S = CONFIG.SCALE;
    const map = this.make.tilemap({ key: `level${this.level}` });
    const tileset = map.addTilesetImage("tileset", "tileset_img", 128, 128);
    if (!tileset) return false;

    map.createLayer("ground", tileset, 0, 0).setScale(S).setDepth(0);
    const pathLayer = map
      .createLayer("path", tileset, 0, 0)
      .setScale(S)
      .setDepth(1);
    map.createLayer("decor", tileset, 0, 0).setScale(S).setDepth(2);

    fillSides(this, map, tileset);

    this.map = map;
    this.pathLayer = pathLayer;

    const objLayer = map.getObjectLayer("objects");
    const getPt = (name) => {
      const o = objLayer.objects.find((o) => o.name === name);
      return { x: o.x * S, y: o.y * S };
    };

    const turns = objLayer.objects
      .filter((o) => o.name.startsWith("wp"))
      .sort((a, b) => a.name.slice(2) - b.name.slice(2));
    this.pathPts = [
      getPt("spawn"),
      ...turns.map((o) => getPt(o.name)),
      getPt("base"),
    ];

    this.pathCum = [0];
    for (let i = 1; i < this.pathPts.length; i++) {
      const d = Phaser.Math.Distance.Between(
        this.pathPts[i - 1].x,
        this.pathPts[i - 1].y,
        this.pathPts[i].x,
        this.pathPts[i].y,
      );
      this.pathCum.push(this.pathCum[i - 1] + d);
    }
    this.pathLength = this.pathCum[this.pathCum.length - 1];

    const baseObj = objLayer.objects.find((o) => o.name === "base");
    if (baseObj) {
      const b = this.add.sprite(baseObj.x * S, baseObj.y * S, "base_marker");
      b.setDisplaySize(64, 64);
      b.setDepth(5);
    }
    return true;
  }

  _getPointAt(d) {
    if (d <= 0) return this.pathPts[0];
    if (d >= this.pathLength) return this.pathPts[this.pathPts.length - 1];

    let lo = 0,
      hi = this.pathCum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (this.pathCum[mid] <= d) lo = mid;
      else hi = mid;
    }
    const t = (d - this.pathCum[lo]) / (this.pathCum[hi] - this.pathCum[lo]);
    return {
      x: this.pathPts[lo].x + (this.pathPts[hi].x - this.pathPts[lo].x) * t,
      y: this.pathPts[lo].y + (this.pathPts[hi].y - this.pathPts[lo].y) * t,
    };
  }

  /* ─────────── ANIMS ─────────── */

  _registerAnims() {
    for (const type of ["walker", "runner", "brute", "boss"]) {
      const key = `${type}-walk`;
      if (this.anims.exists(key)) continue;
      this.anims.create({
        key,
        frames: [
          { key: `${type}_0` },
          { key: `${type}_1` },
          { key: `${type}_2` },
          { key: `${type}_3` },
        ],
        frameRate: ANIM_FPS[type],
        repeat: -1,
      });
    }
  }

  /* ─────────── SPEED / PAUSE ─────────── */

  _cycleSpeed() {
    if (this.paused || this.gameOver) return;
    this.speedMultiplier =
      this.speedMultiplier === 1 ? 2 : this.speedMultiplier === 2 ? 3 : 1;
    this.speedButtonText.setText(this.speedMultiplier + "×");
  }

  _togglePause() {
    if (this.gameOver) return;
    if (this.paused) this._resumeFromPause();
    else this._showPauseOverlay();
  }

  _addPanel(x, y, w, h) {
    return [
      this.add.rectangle(x, y, w, h, 0x1b1d1a).setDepth(200),
      this.add.rectangle(x, y - h / 2 + 4, w, 8, 0xe8a820).setDepth(200),
    ];
  }

  _showPauseOverlay() {
    if (this.pauseOverlay) return;
    this.paused = true;
    this.placingType = null;
    this._deselectTower();
    this._updateShop();
    this._updateGhost();

    const W = CONFIG.WORLD_W;
    const H = CONFIG.WORLD_H;
    const cx = W / 2;
    const cy = H / 2;

    const elements = [];

    const dim = this.add
      .rectangle(cx, cy, W * 3, H, 0x000000, 0.78)
      .setDepth(200);
    dim.setInteractive();
    elements.push(dim);
    elements.push(...this._addPanel(cx, cy - 10, 420, 440));

    elements.push(
      this.add
        .text(cx, cy - 150, "PAUSED", {
          fontFamily: '"Big Shoulders Stencil Display", sans-serif',
          fontSize: "60px",
          fontStyle: "800",
          color: "#e8a820",
        })
        .setOrigin(0.5)
        .setDepth(201),
    );

    const modeLabel =
      this.mode === "endless" ? "Endless" : `Standard · L${this.level}`;
    elements.push(
      this.add
        .text(
          cx,
          cy - 95,
          `${modeLabel}  ·  Wave ${this.wave}  ·  ${this.kills} kills  ·  ◆${Math.floor(this.money)}`,
          {
            fontFamily: "Barlow, sans-serif",
            fontSize: "14px",
            color: "#9a988a",
          },
        )
        .setOrigin(0.5)
        .setDepth(201),
    );

    const canSave = !this.waveManager.active;

    this._pauseButton(
      cx,
      cy - 30,
      "Resume",
      () => this._resumeFromPause(),
      true,
      elements,
    );

    this._pauseButton(
      cx,
      cy + 32,
      canSave ? "Save Game" : "Cannot save mid-wave",
      () => {
        if (!canSave) return;
        SaveSystem.saveManual(this._serializeForSave());
        this._showToast("Game saved");
      },
      false,
      elements,
      !canSave,
    );

    this._pauseButton(
      cx,
      cy + 94,
      "Restart",
      () => {
        this._destroyPauseOverlay();
        this.scene.start("Game", { mode: this.mode, level: this.level });
      },
      false,
      elements,
    );

    this._pauseButton(
      cx,
      cy + 156,
      "Main Menu",
      () => {
        if (!this.waveManager.active && Settings.get("autoSave")) {
          this._autoSave();
        }
        this._destroyPauseOverlay();
        this.scene.start("Menu");
      },
      false,
      elements,
    );

    this.pauseOverlay = elements;
  }

  _pauseButton(cx, cy, text, onClick, primary, container, disabled = false) {
    const w = 280,
      h = 44;
    const fill = primary ? 0xe8a820 : 0x3a4034;
    const stroke = primary ? 0xe8a820 : 0x565c4c;

    const bg = this.add.rectangle(cx, cy, w, h, fill, 1).setDepth(201);
    bg.setStrokeStyle(primary ? 2 : 1, stroke);

    if (!disabled) {
      bg.setInteractive({ useHandCursor: true });
      bg.on("pointerdown", onClick);
      bg.on("pointerover", () =>
        bg.setFillStyle(primary ? 0xf5bd45 : 0x565c4c, 1),
      );
      bg.on("pointerout", () => bg.setFillStyle(fill, 1));
    } else {
      bg.setAlpha(0.4);
    }

    const lbl = this.add
      .text(cx, cy, text, {
        fontFamily: "Barlow, sans-serif",
        fontSize: "15px",
        fontStyle: "bold",
        color: primary ? "#1b1d1a" : "#e8e1cd",
      })
      .setOrigin(0.5)
      .setDepth(202);

    if (disabled) lbl.setAlpha(0.4);

    container.push(bg, lbl);
  }

  _resumeFromPause() {
    this._destroyPauseOverlay();
    this.paused = false;
  }

  _destroyPauseOverlay() {
    if (!this.pauseOverlay) return;
    for (const el of this.pauseOverlay) el.destroy();
    this.pauseOverlay = null;
    this.paused = false;
  }

  _showToast(msg) {
    const cx = CONFIG.WORLD_W / 2;
    const t = this.add
      .text(cx, CONFIG.WORLD_H - 130, msg, {
        fontFamily: "Barlow, sans-serif",
        fontSize: "16px",
        fontStyle: "bold",
        color: "#e8a820",
        backgroundColor: "#0f1512",
        padding: { x: 20, y: 10 },
      })
      .setOrigin(0.5)
      .setDepth(250);

    this.tweens.add({
      targets: t,
      alpha: 0,
      duration: 1400,
      delay: 800,
      onComplete: () => t.destroy(),
    });
  }

  /* ─────────── SAVE / LOAD ─────────── */

  _serializeForSave() {
    return {
      mode: this.mode,
      level: this.level,
      cols: this.map.width,
      money: Math.floor(this.money),
      lives: this.lives,
      wave: this.waveManager.wave,
      kills: this.kills,
      towers: this.towers.map((t) => ({
        type: t.type,
        gridX: t.gridX,
        gridY: t.gridY,
        level: t.level,
        invested: t.invested,
      })),
    };
  }

  _applySave(data) {
    if (data.mode) this.mode = data.mode;
    if (data.level) this.level = data.level;

    this.money = data.money;
    this.lives = data.lives;
    this.wave = data.wave;
    this.kills = data.kills || 0;
    this.waveManager.wave = data.wave;
    this.waveManager.active = false;

    for (const td of data.towers || []) {
      // A save made on a different map width is shifted to stay beside the road.
      const shift = (this.map.width - (data.cols || 18)) / 2;
      const gx = td.gridX + shift;
      if (gx < 0 || gx >= this.map.width) {
        this.money += td.invested || 0; // no room on this map: refund it
        continue;
      }
      const t = new Tower(this, td.type, gx, td.gridY);
      t.level = td.level;
      t.invested = td.invested;
      this.towers.push(t);
    }

    const canContinue =
      this.mode === "endless" || data.wave < CONFIG.TOTAL_WAVES;
    if (canContinue) this._showWaveButton();
  }

  _autoSave() {
    SaveSystem.autoSave(this._serializeForSave());
    this.ownsAuto = true;
  }

  /* ─────────── WAVE ─────────── */

  _createWaveButton() {
    const bx = CONFIG.WORLD_W / 2;
    const by = 110;

    const bg = this.add.rectangle(bx, by, 220, 46, 0xe8a820, 1);
    bg.setStrokeStyle(2, 0xe8a820);
    bg.setDepth(80);
    bg.setInteractive({ useHandCursor: true });
    bg.on("pointerdown", () => this._startNextWave());
    bg.on("pointerover", () => bg.setFillStyle(0xf5bd45, 1));
    bg.on("pointerout", () => bg.setFillStyle(0xe8a820, 1));

    const label = this.add
      .text(bx, by, "▶  Start Wave 1", {
        fontFamily: "Barlow, sans-serif",
        fontSize: "16px",
        fontStyle: "bold",
        color: "#1b1d1a",
      })
      .setOrigin(0.5)
      .setDepth(81);

    this.waveButton = { bg, label };
  }

  _showWaveButton() {
    this.waveButton.label.setText(`▶  Start Wave ${this.waveManager.wave + 1}`);
    this.waveButton.bg.setVisible(true);
    this.waveButton.label.setVisible(true);
  }

  _hideWaveButton() {
    this.waveButton.bg.setVisible(false);
    this.waveButton.label.setVisible(false);
  }

  _startNextWave() {
    if (this.waveManager.active) return;
    if (this.mode !== "endless" && this.waveManager.wave >= CONFIG.TOTAL_WAVES)
      return;

    this.waveManager.startWave();
    this.wave = this.waveManager.wave;
    this._hideWaveButton();
    this._updateHUD();
  }

  _onWaveComplete() {
    const bonus = 25 + this.wave * 6;
    this.money += bonus;
    this._updateHUD();
    this._updateShop();

    if (this.mode !== "endless" && this.wave >= CONFIG.TOTAL_WAVES) {
      this._endGame(true);
      return;
    }

    if (Settings.get("autoSave")) this._autoSave();
    this._showWaveButton();
  }

  /* ─────────── ZOMBIES ─────────── */

  _spawnZombie(type) {
    const z = new Zombie(this, type, 0);
    this.zombies.push(z);
  }

  _onZombieKilled(z) {
    this.money += z.reward;
    this.kills++;

    const colorHex = z.def && z.def.color ? z.def.color : "#8fbc5a";
    this._spawnKillParticles(z.x, z.y, colorHex, z.zombieType === "boss");
    this._spawnRewardText(z.x, z.y, z.reward);

    this._updateHUD();
    this._updateShop();
  }

  _onZombieReachedBase(z) {
    this.lives -= z.damage;
    if (Settings.get("screenShake")) {
      this.cameras.main.shake(140, 0.006);
    }
    this._updateHUD();
    z.alive = false;
    if (z.scene) z.destroy();
  }

  /* ─────────── JUICE: DAMAGE NUMBERS + KILL FX ─────────── */

  _spawnDamageNumber(x, y, amount, color = "#ffffff") {
    const dmg = Math.max(1, Math.round(amount));
    const t = this.add
      .text(x + (Math.random() - 0.5) * 16, y - 22, String(dmg), {
        fontFamily: "Barlow, sans-serif",
        fontSize: "15px",
        fontStyle: "bold",
        color,
        stroke: "#000000",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(30);

    this.tweens.add({
      targets: t,
      y: t.y - 28,
      alpha: 0,
      duration: 600,
      ease: "Cubic.easeOut",
      onComplete: () => t.destroy(),
    });
  }

  _spawnRewardText(x, y, reward) {
    const t = this.add
      .text(x + 14, y - 22, `+${reward}`, {
        fontFamily: "Barlow, sans-serif",
        fontSize: "13px",
        fontStyle: "bold",
        color: "#fbbf24",
        stroke: "#000000",
        strokeThickness: 3,
      })
      .setOrigin(0.5)
      .setDepth(30);

    this.tweens.add({
      targets: t,
      y: t.y - 30,
      alpha: 0,
      duration: 750,
      ease: "Cubic.easeOut",
      onComplete: () => t.destroy(),
    });
  }

  _spawnKillParticles(x, y, colorHex, big = false) {
    const colorNum = parseInt(colorHex.slice(1), 16);
    const count = big ? 22 : 10;

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = (big ? 30 : 18) + Math.random() * (big ? 50 : 34);
      const size = (big ? 3 : 2) + Math.random() * 3;

      const p = this.add.circle(x, y, size, colorNum, 0.95).setDepth(14);
      this.tweens.add({
        targets: p,
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        alpha: 0,
        scale: 0.3,
        duration: 350 + Math.random() * 250,
        ease: "Cubic.easeOut",
        onComplete: () => p.destroy(),
      });
    }
  }

  /* ─────────── PROJECTILES + FX ─────────── */

  _spawnProjectile(x, y, target, stats, kind) {
    const p = new Projectile(this, x, y, target, stats, kind);
    this.projectiles.push(p);
  }

  _spawnExplosion(x, y, radius) {
    const g = this.add.graphics();
    g.setDepth(12);
    g.fillStyle(0xfb923c, 0.55);
    g.fillCircle(0, 0, radius);
    g.setPosition(x, y);
    this.tweens.add({
      targets: g,
      alpha: 0,
      duration: 300,
      onComplete: () => g.destroy(),
    });
  }

  _spawnBeam(x1, y1, x2, y2, color) {
    const g = this.add.graphics();
    g.setDepth(12);
    g.lineStyle(3, color, 1);
    g.lineBetween(x1, y1, x2, y2);
    this.tweens.add({
      targets: g,
      alpha: 0,
      duration: 150,
      onComplete: () => g.destroy(),
    });
  }

  _spawnLightning(points) {
    const g = this.add.graphics();
    g.setDepth(12);
    g.lineStyle(3, 0xfde047, 1);
    g.beginPath();
    g.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const mid = {
        x: (a.x + b.x) / 2 + (Math.random() - 0.5) * 20,
        y: (a.y + b.y) / 2 + (Math.random() - 0.5) * 20,
      };
      g.lineTo(mid.x, mid.y);
      g.lineTo(b.x, b.y);
    }
    g.strokePath();
    this.tweens.add({
      targets: g,
      alpha: 0,
      duration: 200,
      onComplete: () => g.destroy(),
    });
  }

  _redrawHpBars() {
    this.hpBars.clear();
    for (const z of this.zombies) {
      if (!z.alive) continue;
      if (z.hp >= z.maxHp && z.zombieType !== "boss") continue;

      const w = 40,
        h = 5;
      const bx = z.x - w / 2;
      const by = z.y - z.displayHeight / 2 - 10;

      this.hpBars.fillStyle(0x000000, 0.7);
      this.hpBars.fillRect(bx, by, w, h);

      const pct = Math.max(0, Math.min(1, z.hp / z.maxHp));
      const col = pct > 0.55 ? 0xe8a820 : pct > 0.28 ? 0xf59e0b : 0xef4444;
      this.hpBars.fillStyle(col, 1);
      this.hpBars.fillRect(bx, by, w * pct, h);
    }
  }

  /* ─────────── END GAME ─────────── */

  _endGame(victory) {
    this.gameOver = true;
    // Manual saves are kept; an autosave from another run is left alone.
    if (this.ownsAuto) SaveSystem.delete("auto");
    this._destroyPauseOverlay();

    if (Settings.get("screenShake")) {
      this.cameras.main.shake(320, 0.01);
    }

    const W = CONFIG.WORLD_W;
    const H = CONFIG.WORLD_H;

    this.add.rectangle(W / 2, H / 2, W * 3, H, 0x000000, 0.78).setDepth(200);
    this._addPanel(W / 2, H / 2 - 10, 560, 280);

    this.add
      .text(W / 2, H / 2 - 90, victory ? "VICTORY" : "GAME OVER", {
        fontFamily: '"Big Shoulders Stencil Display", sans-serif',
        fontSize: "68px",
        fontStyle: "800",
        color: victory ? "#e8a820" : "#ef4444",
      })
      .setOrigin(0.5)
      .setDepth(201);

    let subMsg;
    if (victory) {
      subMsg = `All ${CONFIG.TOTAL_WAVES} waves survived!`;
    } else if (this.mode === "endless") {
      subMsg = `You survived ${this.wave} wave${this.wave === 1 ? "" : "s"}.`;
    } else {
      subMsg = `You reached wave ${this.wave}.`;
    }

    this.add
      .text(W / 2, H / 2 - 40, subMsg, {
        fontFamily: "Barlow, sans-serif",
        fontSize: "18px",
        color: "#e8e1cd",
      })
      .setOrigin(0.5)
      .setDepth(201);

    this.add
      .text(
        W / 2,
        H / 2 + 6,
        `${this.kills} kills  ·  ◆${Math.floor(this.money)} coins left  ·  ${this.lives} lives left`,
        {
          fontFamily: "Barlow, sans-serif",
          fontSize: "14px",
          color: "#9a988a",
        },
      )
      .setOrigin(0.5)
      .setDepth(201);

    const btnBg = this.add
      .rectangle(W / 2, H / 2 + 74, 200, 44, 0xe8a820, 1)
      .setDepth(201);
    btnBg.setStrokeStyle(2, 0xe8a820);
    btnBg.setInteractive({ useHandCursor: true });
    btnBg.on("pointerdown", () => this.scene.start("Menu"));
    btnBg.on("pointerover", () => btnBg.setFillStyle(0xf5bd45, 1));
    btnBg.on("pointerout", () => btnBg.setFillStyle(0xe8a820, 1));

    this.add
      .text(W / 2, H / 2 + 74, "Main Menu", {
        fontFamily: "Barlow, sans-serif",
        fontSize: "16px",
        fontStyle: "bold",
        color: "#1b1d1a",
      })
      .setOrigin(0.5)
      .setDepth(202);
  }

  _createGhost() {
    const T = CONFIG.TILE_DISPLAY;

    this.ghostBase = this.add.sprite(0, 0, "tower_gunner_base");
    this.ghostBase
      .setDisplaySize(T, T)
      .setDepth(50)
      .setAlpha(0.7)
      .setVisible(false);

    this.ghostTurret = this.add.sprite(0, 0, "tower_gunner_turret");
    this.ghostTurret
      .setDisplaySize(T, T)
      .setDepth(51)
      .setAlpha(0.7)
      .setVisible(false);

    this.ghostRange = this.add.graphics().setDepth(3);
    this.selectedRange = this.add.graphics().setDepth(3);
  }

  _updateGhost() {
    if (!this.placingType || this.paused) {
      this.ghostBase.setVisible(false);
      this.ghostTurret.setVisible(false);
      this.ghostRange.clear();
      return;
    }

    const { x: gx, y: gy } = this.pointerGrid;
    if (gx < 0 || gy < 0) {
      this.ghostBase.setVisible(false);
      this.ghostTurret.setVisible(false);
      this.ghostRange.clear();
      return;
    }

    const T = CONFIG.TILE_DISPLAY;
    const px = gx * T + T / 2;
    const py = gy * T + T / 2;

    this.ghostBase.setTexture(`tower_${this.placingType}_base`);
    this.ghostBase.setDisplaySize(T, T).setPosition(px, py).setVisible(true);

    this.ghostTurret.setTexture(`tower_${this.placingType}_turret`);
    this.ghostTurret.setDisplaySize(T, T).setPosition(px, py).setVisible(true);

    const valid =
      this._canPlaceAt(gx, gy) && this.money >= this._priceOf(this.placingType);

    if (valid) {
      this.ghostBase.clearTint();
      this.ghostTurret.clearTint();
    } else {
      this.ghostBase.setTint(0xff4444);
      this.ghostTurret.setTint(0xff4444);
    }

    const range = TOWERS[this.placingType].levels[0].range;
    this.ghostRange.clear();
    this.ghostRange.lineStyle(2, valid ? 0xe8a820 : 0xef4444, 0.6);
    this.ghostRange.strokeCircle(px, py, range);
    this.ghostRange.fillStyle(valid ? 0xe8a820 : 0xef4444, 0.06);
    this.ghostRange.fillCircle(px, py, range);
  }

  _updateSelectedRange() {
    this.selectedRange.clear();
    if (!this.selectedTower) return;
    const t = this.selectedTower;
    const range = t.getStats().range;
    this.selectedRange.lineStyle(2, 0xe8a820, 0.6);
    this.selectedRange.strokeCircle(t.x, t.y, range);
    this.selectedRange.fillStyle(0xe8a820, 0.06);
    this.selectedRange.fillCircle(t.x, t.y, range);
  }

  /* ─────────── PLACEMENT ─────────── */

  _canPlaceAt(gx, gy) {
    if (gx < 0 || gy < 0 || gx >= this.map.width || gy >= this.map.height)
      return false;
    const pathTile = this.pathLayer.getTileAt(gx, gy);
    if (pathTile && pathTile.index > 0) return false;
    if (this.towers.some((t) => t.gridX === gx && t.gridY === gy)) return false;
    return true;
  }

  _priceOf(type) {
    return towerPrice(type, this.towers.filter((t) => t.type === type).length);
  }

  _placeTower(gx, gy) {
    const type = this.placingType;
    if (!type) return;
    if (!this._canPlaceAt(gx, gy)) return;
    const price = this._priceOf(type);
    if (this.money < price) return;

    this.money -= price;
    const tower = new Tower(this, type, gx, gy);
    tower.invested = price;
    this.towers.push(tower);

    if (this.money < this._priceOf(type)) this.placingType = null;

    this._updateHUD();
    this._updateShop();
    this._updateGhost();
  }

  _selectTowerAt(gx, gy) {
    const tower = this.towers.find((t) => t.gridX === gx && t.gridY === gy);
    if (tower) this._selectTower(tower);
    else this._deselectTower();
  }

  _selectTower(tower) {
    this.selectedTower = tower;
    this.placingType = null;
    this._updateShop();
    this._updateInspector();
    this._updateSelectedRange();
    this._updateGhost();
  }

  _deselectTower() {
    this.selectedTower = null;
    this._updateInspector();
    this._updateSelectedRange();
  }

  upgradeSelected() {
    const t = this.selectedTower;
    if (!t || t.level >= CONFIG.MAX_LEVEL) return;
    const cost = t.getUpgradeCost();
    if (this.money < cost) return;

    this.money -= cost;
    t.upgrade();

    this._updateHUD();
    this._updateInspector();
    this._updateShop();
  }

  sellSelected() {
    const t = this.selectedTower;
    if (!t) return;
    this.money += t.getSellValue();

    this.towers = this.towers.filter((x) => x !== t);
    t.destroy();
    this.selectedTower = null;

    this._updateHUD();
    this._updateInspector();
    this._updateSelectedRange();
    this._updateShop();
  }

  /* ─────────── INPUT ─────────── */

  _setupInput() {
    const canvas = this.game.canvas;
    const onContextMenu = (e) => e.preventDefault();
    const onMouseLeave = () => {
      this.pointerGrid = { x: -1, y: -1 };
      this._updateGhost();
    };
    canvas.addEventListener("contextmenu", onContextMenu);
    canvas.addEventListener("mouseleave", onMouseLeave);
    this.events.once("shutdown", () => {
      canvas.removeEventListener("contextmenu", onContextMenu);
      canvas.removeEventListener("mouseleave", onMouseLeave);
    });

    this.input.on("pointermove", (pointer, currentlyOver) => {
      if (this.paused || this.gameOver) {
        this.pointerGrid = { x: -1, y: -1 };
        return;
      }
      const overUI = (currentlyOver || []).length > 0;
      if (overUI) {
        this.pointerGrid = { x: -1, y: -1 };
      } else {
        this.pointerGrid = {
          x: Math.floor(pointer.worldX / CONFIG.TILE_DISPLAY),
          y: Math.floor(pointer.worldY / CONFIG.TILE_DISPLAY),
        };
      }
      this._updateGhost();
    });

    this.input.on("pointerdown", (pointer, currentlyOver) => {
      if (this.paused || this.gameOver) return;

      if (pointer.rightButtonDown()) {
        this.placingType = null;
        this._deselectTower();
        this._updateShop();
        this._updateGhost();
        return;
      }

      if ((currentlyOver || []).length > 0) return;

      const gx = Math.floor(pointer.worldX / CONFIG.TILE_DISPLAY);
      const gy = Math.floor(pointer.worldY / CONFIG.TILE_DISPLAY);

      if (this.placingType) this._placeTower(gx, gy);
      else this._selectTowerAt(gx, gy);
    });

    this.input.keyboard.on("keydown-ESC", () => {
      if (this.gameOver) {
        this.scene.start("Menu");
        return;
      }
      if (this.paused) {
        this._resumeFromPause();
        return;
      }
      if (this.placingType) {
        this.placingType = null;
        this._updateShop();
        this._updateGhost();
      } else if (this.selectedTower) {
        this._deselectTower();
      } else {
        // Leaving is a deliberate choice from the pause menu.
        this._showPauseOverlay();
      }
    });

    this.input.keyboard.on("keydown-SPACE", (e) => {
      e.preventDefault?.();
      this._togglePause();
    });

    this.input.keyboard.on("keydown-P", () => this._togglePause());

    TOWER_ORDER.forEach((type, i) => {
      this.input.keyboard.on(
        `keydown-${["ONE", "TWO", "THREE", "FOUR", "FIVE"][i]}`,
        () => this.selectTowerType(type),
      );
    });
  }
}

for (const part of [Hud, Shop]) {
  for (const name of Object.getOwnPropertyNames(part.prototype)) {
    if (name !== "constructor")
      GameScene.prototype[name] = part.prototype[name];
  }
}
