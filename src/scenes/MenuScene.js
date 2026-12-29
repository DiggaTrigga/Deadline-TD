import Phaser from "phaser";
import { CONFIG } from "../config.js";
import Settings from "../systems/Settings.js";
import SaveSystem from "../systems/SaveSystem.js";

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super("Menu");
  }

  create() {
    const dpr = Settings.getDpr();
    this.cameras.main.setZoom(dpr);
    this.cameras.main.centerOn(CONFIG.WORLD_W / 2, CONFIG.WORLD_H / 2);

    const W = CONFIG.WORLD_W;
    const H = CONFIG.WORLD_H;

    this.add.rectangle(W / 2, H / 2, W, H, 0x070a08);

    this.logoTitle = this.add
      .text(W / 2, 92, "DEADLINE", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "64px",
        fontStyle: "bold",
        color: "#a3e635",
      })
      .setOrigin(0.5);

    this.logoSub = this.add
      .text(W / 2, 148, "TOWER DEFENSE", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "12px",
        color: "#7b8d81",
      })
      .setOrigin(0.5);

    this.mainPanel = this.add.container(0, 0);
    this.modePanel = this.add.container(0, 0).setVisible(false);
    this.savesPanel = this.add.container(0, 0).setVisible(false);
    this.settingsPanel = this.add.container(0, 0).setVisible(false);
    this.howtoPanel = this.add.container(0, 0).setVisible(false);

    this.fullscreenStateText = null;
    this.currentPanel = "main";

    this._buildMainPanel();
    this._buildHowToPanel();

    this.input.keyboard.on("keydown-ESC", () => {
      if (this.currentPanel !== "main") this._showPanel("main");
    });
  }

  update() {
    if (this.currentPanel === "settings" && this.fullscreenStateText) {
      const fs =
        document.fullscreenElement || (this.scale && this.scale.isFullscreen);
      this.fullscreenStateText.setText(fs ? "On" : "Off");
    }
  }

  /* ─────────── PANELS ─────────── */

  _showPanel(name) {
    const isMain = name === "main";
    this.logoTitle.setVisible(isMain);
    this.logoSub.setVisible(isMain);

    this.mainPanel.setVisible(isMain);
    this.modePanel.setVisible(name === "mode");
    this.savesPanel.setVisible(name === "saves");
    this.settingsPanel.setVisible(name === "settings");
    this.howtoPanel.setVisible(name === "howto");
    this.currentPanel = name;

    if (name === "saves") this._buildSavesPanel();
    if (name === "mode") this._buildModePanel();
    if (name === "settings") this._buildSettingsPanel();
  }

  _buildMainPanel() {
    this.mainPanel.removeAll(true);

    const W = CONFIG.WORLD_W;
    const cx = W / 2;
    const cy = CONFIG.WORLD_H / 2;
    const btnW = 320,
      btnH = 54,
      gap = 70;

    this._btn(
      this.mainPanel,
      cx,
      cy - gap * 1.5,
      btnW,
      btnH,
      "New Game",
      () => {
        this._showPanel("mode");
      },
      true,
    );

    const hasSaves = SaveSystem.hasAny();
    this._btn(
      this.mainPanel,
      cx,
      cy - gap * 0.5,
      btnW,
      btnH,
      "Load Game",
      () => {
        this._showPanel("saves");
      },
      false,
      !hasSaves,
    );

    this._btn(
      this.mainPanel,
      cx,
      cy + gap * 0.5,
      btnW,
      btnH,
      "Settings",
      () => {
        this._showPanel("settings");
      },
    );

    this._btn(
      this.mainPanel,
      cx,
      cy + gap * 1.5,
      btnW,
      btnH,
      "How to Play",
      () => {
        this._showPanel("howto");
      },
    );
  }

  _buildModePanel() {
    this.modePanel.removeAll(true);

    const W = CONFIG.WORLD_W;
    const H = CONFIG.WORLD_H;
    const cx = W / 2;

    let y = 60;

    const header = this.add
      .text(cx, y, "CHOOSE MODE", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "24px",
        fontStyle: "bold",
        color: "#e4eee7",
      })
      .setOrigin(0.5, 0);
    this.modePanel.add(header);
    y += header.height + 30;

    this._modeCard(
      cx,
      y + 62,
      "STANDARD MODE",
      "Campaign  ·  20 waves per level",
      "Level 1 available  ·  more maps coming soon",
      () => this.scene.start("Game", { mode: "standard", level: 1 }),
    );
    y += 140;

    this._modeCard(
      cx,
      y + 62,
      "ENDLESS MODE",
      "Survive as many waves as you can",
      "How far can you go before the horde breaks through?",
      () => this.scene.start("Game", { mode: "endless", level: 1 }),
    );

    this._btn(this.modePanel, cx, H - 55, 160, 44, "← Back", () =>
      this._showPanel("main"),
    );
  }

  _modeCard(cx, cy, title, subtitle, detail, onClick) {
    const w = 560,
      h = 110;

    const bg = this.add.rectangle(cx, cy, w, h, 0x151d18, 1);
    bg.setStrokeStyle(1, 0x2a3a31);
    bg.setInteractive({ useHandCursor: true });
    bg.on("pointerdown", onClick);
    bg.on("pointerover", () => bg.setFillStyle(0x1e2a23, 1));
    bg.on("pointerout", () => bg.setFillStyle(0x151d18, 1));

    const titleText = this.add
      .text(cx - w / 2 + 30, cy - 32, title, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "18px",
        fontStyle: "bold",
        color: "#e4eee7",
      })
      .setOrigin(0, 0.5);

    const subText = this.add
      .text(cx - w / 2 + 30, cy - 4, subtitle, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "14px",
        color: "#a3e635",
      })
      .setOrigin(0, 0.5);

    const detailText = this.add
      .text(cx - w / 2 + 30, cy + 22, detail, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "12px",
        color: "#7b8d81",
      })
      .setOrigin(0, 0.5);

    const arrow = this.add
      .text(cx + w / 2 - 30, cy, "›", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "32px",
        color: "#a3e635",
      })
      .setOrigin(0.5);

    this.modePanel.add([bg, titleText, subText, detailText, arrow]);
  }

  _buildSavesPanel() {
    this.savesPanel.removeAll(true);

    const W = CONFIG.WORLD_W;
    const H = CONFIG.WORLD_H;
    const cx = W / 2;
    let y = 60;

    this.savesPanel.add(
      this._txt(cx, y, "LOAD GAME", { bold: true, size: 24, originX: 0.5 }),
    );
    y += 45;

    const saves = SaveSystem.list();

    if (saves.length === 0) {
      this.savesPanel.add(
        this._txt(
          cx,
          y + 80,
          "No saved games yet.\nStart a new game to create one.",
          { size: 15, color: "#7b8d81", originX: 0.5 },
        ),
      );
      this._btn(this.savesPanel, cx, H - 55, 160, 44, "← Back", () =>
        this._showPanel("main"),
      );
      return;
    }

    for (const save of saves.slice(0, 5)) {
      const isAuto = save.key === "auto";
      const date = new Date(save.timestamp || 0);
      const dateStr =
        date.toLocaleDateString() +
        " " +
        date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const typeLabel = isAuto ? "AUTO" : "MANUAL";
      const modeLbl =
        save.mode === "endless" ? "Endless" : `L${save.level || 1}`;

      const cardY = y + 40;
      this.savesPanel.add(
        this.add
          .rectangle(cx, cardY, 660, 76, 0x151d18, 1)
          .setStrokeStyle(1, 0x2a3a31),
      );

      this.savesPanel.add(
        this._txt(
          cx - 310,
          cardY - 16,
          `${typeLabel}  ·  ${modeLbl}  ·  Wave ${save.wave}`,
          { bold: true, size: 15 },
        ),
      );
      this.savesPanel.add(
        this._txt(
          cx - 310,
          cardY + 12,
          `${save.lives}♥  ·  ◆${save.money}  ·  ${save.kills || 0} kills  ·  ${dateStr}`,
          { size: 12, color: "#7b8d81" },
        ),
      );

      const loadBg = this.add.rectangle(cx + 265, cardY, 76, 40, 0x84cc16, 1);
      loadBg.setStrokeStyle(1, 0xa3e635);
      loadBg.setInteractive({ useHandCursor: true });
      loadBg.on("pointerdown", () =>
        this.scene.start("Game", { loadFrom: save.key }),
      );
      loadBg.on("pointerover", () => loadBg.setFillStyle(0x9be02e, 1));
      loadBg.on("pointerout", () => loadBg.setFillStyle(0x84cc16, 1));
      const loadLbl = this._txt(cx + 265, cardY, "Load", {
        bold: true,
        size: 14,
        color: "#0a1206",
        originX: 0.5,
      });
      loadLbl.setDepth(1);

      const delBg = this.add.rectangle(cx + 180, cardY, 60, 40, 0x1b2520, 1);
      delBg.setStrokeStyle(1, 0x2a3a31);
      delBg.setInteractive({ useHandCursor: true });
      delBg.on("pointerdown", () => {
        SaveSystem.delete(save.key);
        this._buildSavesPanel();
      });
      delBg.on("pointerover", () => delBg.setFillStyle(0x4a1e1e, 1));
      delBg.on("pointerout", () => delBg.setFillStyle(0x1b2520, 1));
      const delLbl = this._txt(cx + 180, cardY, "Del", {
        bold: true,
        size: 14,
        originX: 0.5,
      });
      delLbl.setDepth(1);

      this.savesPanel.add([loadBg, loadLbl, delBg, delLbl]);
      y += 84;
    }

    this._btn(this.savesPanel, cx, H - 55, 160, 44, "← Back", () =>
      this._showPanel("main"),
    );
  }

  _buildSettingsPanel() {
    this.settingsPanel.removeAll(true);
    this.fullscreenStateText = null;

    const W = CONFIG.WORLD_W;
    const H = CONFIG.WORLD_H;
    const cx = W / 2;

    const header = this.add
      .text(cx, 56, "SETTINGS", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "24px",
        fontStyle: "bold",
        color: "#e4eee7",
      })
      .setOrigin(0.5, 0);
    this.settingsPanel.add(header);

    const rowY = [140, 205, 270, 335, 400];

    // 1 — Resolution (segmented)
    this._settingsLabel(
      rowY[0],
      "Resolution",
      "Low = fastest  ·  High = sharpest (may lag)",
    );
    this._segmented(
      rowY[0],
      [
        { value: "low", label: "Low" },
        { value: "medium", label: "Medium" },
        { value: "high", label: "High" },
      ],
      Settings.get("resolution"),
      (val) => {
        Settings.set("resolution", val);
        this._applyResolution(Settings.getDpr());
        this.time.delayedCall(0, () => this._buildSettingsPanel());
      },
    );

    // 2 — Fullscreen
    this._settingsLabel(rowY[1], "Fullscreen", "Toggle browser fullscreen");
    const fs = this._toggleButton(rowY[1], !!document.fullscreenElement, () => {
      try {
        if (typeof this.scale.toggleFullscreen === "function") {
          this.scale.toggleFullscreen();
        } else if (document.fullscreenElement) {
          document.exitFullscreen();
        } else {
          document.documentElement.requestFullscreen();
        }
      } catch (err) {
        console.warn(err);
      }
    });
    this.fullscreenStateText = fs.label;

    // 3 — Screen Shake
    this._settingsLabel(
      rowY[2],
      "Screen Shake",
      "Camera shake on leaks and game over",
    );
    this._toggleButton(rowY[2], Settings.get("screenShake"), () => {
      Settings.toggle("screenShake");
      this.time.delayedCall(0, () => this._buildSettingsPanel());
    });

    // 4 — Show FPS
    this._settingsLabel(rowY[3], "Show FPS", "Display frame rate in game");
    this._toggleButton(rowY[3], Settings.get("showFps"), () => {
      Settings.toggle("showFps");
      this.time.delayedCall(0, () => this._buildSettingsPanel());
    });

    // 5 — Auto-save
    this._settingsLabel(rowY[4], "Auto-save", "Save after each completed wave");
    this._toggleButton(rowY[4], Settings.get("autoSave"), () => {
      Settings.toggle("autoSave");
      this.time.delayedCall(0, () => this._buildSettingsPanel());
    });

    const note = this.add
      .text(cx, 452, "Settings are saved automatically on this device.", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "12px",
        color: "#55665c",
      })
      .setOrigin(0.5, 0);
    this.settingsPanel.add(note);

    this._btn(this.settingsPanel, cx, H - 55, 160, 44, "← Back", () =>
      this._showPanel("main"),
    );
  }

  _settingsLabel(y, title, sub) {
    const leftX = CONFIG.WORLD_W / 2 - 320;
    const t = this.add
      .text(leftX, y - 10, title, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "15px",
        fontStyle: "bold",
        color: "#e4eee7",
      })
      .setOrigin(0, 0.5);
    const s = this.add
      .text(leftX, y + 10, sub, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "11px",
        color: "#7b8d81",
      })
      .setOrigin(0, 0.5);
    this.settingsPanel.add([t, s]);
  }

  _segmented(y, options, current, onSelect) {
    const cx = CONFIG.WORLD_W / 2;
    const rightEdge = cx + 320;
    const segW = 86,
      segH = 34,
      gap = 6;
    const total = options.length * segW + (options.length - 1) * gap;
    const startX = rightEdge - total;

    options.forEach((opt, i) => {
      const bx = startX + i * (segW + gap) + segW / 2;
      const selected = opt.value === current;

      const bg = this.add.rectangle(
        bx,
        y,
        segW,
        segH,
        selected ? 0x84cc16 : 0x151d18,
        1,
      );
      bg.setStrokeStyle(selected ? 2 : 1, selected ? 0xa3e635 : 0x2a3a31);
      bg.setInteractive({ useHandCursor: true });
      bg.on("pointerdown", () => onSelect(opt.value));
      if (!selected) {
        bg.on("pointerover", () => bg.setFillStyle(0x1e2a23, 1));
        bg.on("pointerout", () => bg.setFillStyle(0x151d18, 1));
      }

      const lbl = this.add
        .text(bx, y, opt.label, {
          fontFamily: "system-ui, sans-serif",
          fontSize: "13px",
          fontStyle: "bold",
          color: selected ? "#0a1206" : "#e4eee7",
        })
        .setOrigin(0.5);

      this.settingsPanel.add([bg, lbl]);
    });
  }

  _toggleButton(y, isOn, onClick) {
    const cx = CONFIG.WORLD_W / 2;
    const rightEdge = cx + 320;
    const w = 86,
      h = 34;
    const bx = rightEdge - w / 2;

    const bg = this.add.rectangle(bx, y, w, h, isOn ? 0x84cc16 : 0x151d18, 1);
    bg.setStrokeStyle(isOn ? 2 : 1, isOn ? 0xa3e635 : 0x2a3a31);
    bg.setInteractive({ useHandCursor: true });
    bg.on("pointerdown", onClick);
    bg.on("pointerover", () => bg.setFillStyle(isOn ? 0x9be02e : 0x1e2a23, 1));
    bg.on("pointerout", () => bg.setFillStyle(isOn ? 0x84cc16 : 0x151d18, 1));

    const lbl = this.add
      .text(bx, y, isOn ? "On" : "Off", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "13px",
        fontStyle: "bold",
        color: isOn ? "#0a1206" : "#e4eee7",
      })
      .setOrigin(0.5);

    this.settingsPanel.add([bg, lbl]);
    return { bg, label: lbl };
  }

  _applyResolution(dpr) {
    try {
      this.scale.resize(CONFIG.WORLD_W * dpr, CONFIG.WORLD_H * dpr);
    } catch (err) {
      console.warn("scale.resize failed:", err);
    }
    this.cameras.main.setZoom(dpr);
    this.cameras.main.centerOn(CONFIG.WORLD_W / 2, CONFIG.WORLD_H / 2);
  }

  _buildHowToPanel() {
    const W = CONFIG.WORLD_W;
    const H = CONFIG.WORLD_H;
    const cx = W / 2;
    const leftX = cx - 320;
    const maxWidth = 640;

    let y = 60;

    const header = this.add
      .text(cx, y, "HOW TO PLAY", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "24px",
        fontStyle: "bold",
        color: "#e4eee7",
      })
      .setOrigin(0.5, 0);
    this.howtoPanel.add(header);
    y += header.height + 24;

    const sections = [
      [
        "MODES",
        "Standard — 20 waves per level, victory at wave 20.\nEndless — Infinite waves, survive as long as you can.",
      ],
      [
        "GOAL",
        "Stop zombies from reaching the base. Each leak costs lives. Zero lives = game over.",
      ],
      [
        "CONTROLS",
        "Click a tower card, then click grass to place it.\nRight-click cancels. Click a placed tower to inspect.\n1-5 select towers  ·  Space pauses  ·  ESC cancels / menu",
      ],
      [
        "TOWERS",
        "Gunner — cheap rapid fire\nCryo — slows + burns nearby zombies\nCannon — splash damage against groups\nSniper — long range, huge damage\nTesla — chains lightning between enemies",
      ],
      [
        "ENEMIES",
        "Walker — basic\nRunner — fast, fragile\nBrute — tanky, slow\nAbomination — boss every 5 waves",
      ],
    ];

    for (const [title, body] of sections) {
      const t = this.add
        .text(leftX, y, title, {
          fontFamily: "system-ui, sans-serif",
          fontSize: "12px",
          fontStyle: "bold",
          color: "#a3e635",
        })
        .setOrigin(0, 0);
      this.howtoPanel.add(t);
      y += t.height + 4;

      const b = this.add
        .text(leftX, y, body, {
          fontFamily: "system-ui, sans-serif",
          fontSize: "13px",
          color: "#7b8d81",
          lineSpacing: 4,
          wordWrap: { width: maxWidth },
        })
        .setOrigin(0, 0);
      this.howtoPanel.add(b);
      y += b.height + 14;
    }

    this._btn(this.howtoPanel, cx, H - 55, 160, 44, "← Back", () =>
      this._showPanel("main"),
    );
  }

  /* ─────────── HELPERS ─────────── */

  _btn(
    container,
    cx,
    cy,
    w,
    h,
    text,
    onClick,
    primary = false,
    disabled = false,
  ) {
    const fill = primary ? 0x84cc16 : 0x151d18;
    const stroke = primary ? 0xa3e635 : 0x2a3a31;
    const textColor = primary ? "#0a1206" : "#e4eee7";

    const bg = this.add.rectangle(cx, cy, w, h, fill, 1);
    bg.setStrokeStyle(primary ? 2 : 1, stroke);

    if (!disabled) {
      bg.setInteractive({ useHandCursor: true });
      bg.on("pointerdown", onClick);
      bg.on("pointerover", () =>
        bg.setFillStyle(primary ? 0x9be02e : 0x1e2a23, 1),
      );
      bg.on("pointerout", () => bg.setFillStyle(fill, 1));
    } else {
      bg.setAlpha(0.4);
    }

    const lbl = this.add
      .text(cx, cy, text, {
        fontFamily: "system-ui, sans-serif",
        fontSize: "18px",
        fontStyle: "bold",
        color: textColor,
      })
      .setOrigin(0.5);

    if (disabled) lbl.setAlpha(0.4);

    container.add([bg, lbl]);
    return { bg, lbl };
  }

  _txt(x, y, text, opts = {}) {
    const style = {
      fontFamily: "system-ui, sans-serif",
      fontSize: (opts.size || 16) + "px",
      fontStyle: opts.bold ? "bold" : "normal",
      color: opts.color || "#e4eee7",
      align: "left",
    };
    if (opts.multi) style.lineSpacing = 4;

    return this.add
      .text(x, y, text, style)
      .setOrigin(opts.originX === 0.5 ? 0.5 : 0, 0.5);
  }
}
