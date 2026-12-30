import { CONFIG } from "../config.js";

// Methods mixed into GameScene, so "this" is the scene.
export default class Hud {
  /* ─────────── HUD ─────────── */

  _buildHUD() {
    const W = CONFIG.WORLD_W;
    const HUD_H = 60;

    this.add
      .rectangle(W / 2, HUD_H / 2, W * 3, HUD_H, 0x1b1d1a, 0.95)
      .setStrokeStyle(1, 0x262923)
      .setDepth(100);

    const heart = this.add.image(44, HUD_H / 2, "icon_heart");
    heart.setDisplaySize(26, 26).setDepth(101);

    this.livesText = this.add
      .text(62, HUD_H / 2, String(this.lives), {
        fontFamily: "Barlow, sans-serif",
        fontSize: "20px",
        fontStyle: "bold",
        color: "#f87171",
      })
      .setOrigin(0, 0.5)
      .setDepth(101);

    const coin = this.add.image(154, HUD_H / 2, "icon_coin");
    coin.setDisplaySize(26, 26).setDepth(101);

    this.moneyText = this.add
      .text(172, HUD_H / 2, String(this.money), {
        fontFamily: "Barlow, sans-serif",
        fontSize: "20px",
        fontStyle: "bold",
        color: "#fbbf24",
      })
      .setOrigin(0, 0.5)
      .setDepth(101);

    const skull = this.add.image(280, HUD_H / 2, "icon_skull");
    skull.setDisplaySize(26, 26).setDepth(101);

    this.waveText = this.add
      .text(298, HUD_H / 2, "", {
        fontFamily: "Barlow, sans-serif",
        fontSize: "20px",
        fontStyle: "bold",
        color: "#e8e1cd",
      })
      .setOrigin(0, 0.5)
      .setDepth(101);
  }

  _buildHUDControls() {
    const W = CONFIG.WORLD_W;
    const cy = 30;

    const speedBg = this.add.rectangle(W - 88, cy, 42, 34, 0x151d18, 1);
    speedBg.setStrokeStyle(1, 0x262923);
    speedBg.setDepth(101);
    speedBg.setInteractive({ useHandCursor: true });
    speedBg.on("pointerdown", () => this._cycleSpeed());
    speedBg.on("pointerover", () => speedBg.setFillStyle(0x262923, 1));
    speedBg.on("pointerout", () => speedBg.setFillStyle(0x151d18, 1));

    this.speedButtonText = this.add
      .text(W - 88, cy, "1×", {
        fontFamily: "Barlow, sans-serif",
        fontSize: "14px",
        fontStyle: "bold",
        color: "#e8e1cd",
      })
      .setOrigin(0.5)
      .setDepth(102);

    const pauseBg = this.add.rectangle(W - 40, cy, 42, 34, 0x151d18, 1);
    pauseBg.setStrokeStyle(1, 0x262923);
    pauseBg.setDepth(101);
    pauseBg.setInteractive({ useHandCursor: true });
    pauseBg.on("pointerdown", () => this._togglePause());
    pauseBg.on("pointerover", () => pauseBg.setFillStyle(0x262923, 1));
    pauseBg.on("pointerout", () => pauseBg.setFillStyle(0x151d18, 1));

    this.add
      .text(W - 40, cy, "❚❚", {
        fontFamily: "Barlow, sans-serif",
        fontSize: "13px",
        fontStyle: "bold",
        color: "#e8e1cd",
      })
      .setOrigin(0.5)
      .setDepth(102);
  }

  _updateHUD() {
    this.livesText.setText(String(Math.max(0, this.lives)));
    this.moneyText.setText(String(Math.floor(this.money)));
    if (this.mode === "endless") {
      this.waveText.setText(`${this.wave} / ∞`);
    } else {
      this.waveText.setText(`${this.wave}/${CONFIG.TOTAL_WAVES}`);
    }
  }
}
