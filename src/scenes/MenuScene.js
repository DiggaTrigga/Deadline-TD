import Phaser from "phaser";
import { CONFIG } from "../config.js";
import Settings from "../systems/Settings.js";
import SaveSystem from "../systems/SaveSystem.js";
import { viewWidth, fillSides } from "../view.js";

const HEAD = '"Big Shoulders Stencil Display", sans-serif';
const BODY = "Barlow, sans-serif";
const C = {
  panel: 0x1b1d1a,
  row: 0x262923,
  line: 0x3a4034,
  amber: 0xe8a820,
  bone: "#e8e1cd",
  dim: "#9a988a",
  ink: "#1b1d1a",
  amberText: "#e8a820",
  red: 0x8f2f26,
};
const X = 56; // left margin, measured from the screen edge
const WIDE = 680; // content width of sub-screens
const PER_PAGE = 4;

export default class MenuScene extends Phaser.Scene {
  constructor() {
    super("Menu");
  }

  create() {
    this._applyResolution(Settings.getDpr());
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    this._buildBackdrop();
    this.shade = this.add.graphics();
    this.screen = this.add.container(0, 0);

    const kb = this.input.keyboard;
    kb.on("keydown-ESC", () => this.current !== "main" && this._show("main"));
    kb.on("keydown-UP", () => this._move(-1));
    kb.on("keydown-DOWN", () => this._move(1));
    kb.on("keydown-ENTER", () => this.items[this.focus]?.run());

    this._show("main");

    const reflow = () => this._show(this.current);
    this.scale.on("resize", reflow);
    this.events.once("shutdown", () => this.scale.off("resize", reflow));
  }

  update(time, delta) {
    for (const w of this.walkers) {
      w.dist = (w.dist + (w.speed * delta) / 1000) % this.pathLength;
      const p = this._pointAt(w.dist);
      if (Math.abs(p.dx) > 0.5) w.sprite.setFlipX(p.dx < 0);
      w.sprite.setPosition(p.x, p.y);
    }
    if (this.fsText?.active) {
      this.fsText.setText(document.fullscreenElement ? "On" : "Off");
    }
  }

  /* ─────────── BACKDROP: the real level, with a horde on the road ─────────── */

  _buildBackdrop() {
    const S = CONFIG.SCALE;
    const map = this.make.tilemap({ key: "level1" });
    const tiles = map.addTilesetImage("tileset", "tileset_img", 128, 128);
    for (const name of ["ground", "path", "decor"]) {
      map.createLayer(name, tiles, 0, 0).setScale(S);
    }

    fillSides(this, map, tiles);

    const objects = map.getObjectLayer("objects").objects;
    this.path = ["spawn", "wp1", "wp2", "wp3", "wp4", "wp5", "wp6", "base"].map(
      (n) => {
        const o = objects.find((q) => q.name === n);
        return { x: o.x * S, y: o.y * S };
      },
    );
    this.pathLength = this.path
      .slice(1)
      .reduce(
        (sum, p, i) =>
          sum + Math.hypot(p.x - this.path[i].x, p.y - this.path[i].y),
        0,
      );

    const base = this.path[this.path.length - 1];
    this.add.image(base.x, base.y, "base_marker").setDisplaySize(64, 64);

    const kinds = [
      "walker",
      "walker",
      "runner",
      "walker",
      "brute",
      "walker",
      "runner",
      "boss",
    ];
    const look = {
      walker: [64, 34, 8],
      runner: [56, 62, 12],
      brute: [76, 26, 6],
      boss: [96, 22, 5],
    };
    this.walkers = kinds.map((type, i) => {
      const [size, speed, fps] = look[type];
      const key = `${type}-walk`;
      if (!this.anims.exists(key)) {
        this.anims.create({
          key,
          frames: [0, 1, 2, 3].map((f) => ({ key: `${type}_${f}` })),
          frameRate: fps,
          repeat: -1,
        });
      }
      const dist = (this.pathLength / kinds.length) * i;
      const p = this._pointAt(dist);
      const sprite = this.add
        .sprite(p.x, p.y, `${type}_0`)
        .setDisplaySize(size, size);
      if (!this.calm) sprite.play(key);
      return { sprite, dist, speed: this.calm ? 0 : speed };
    });
  }

  _pointAt(d) {
    for (let i = 1; i < this.path.length; i++) {
      const a = this.path[i - 1];
      const b = this.path[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (d <= len) {
        const t = d / len;
        return {
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
          dx: b.x - a.x,
        };
      }
      d -= len;
    }
    return { ...this.path[this.path.length - 1], dx: 0 };
  }

  /* ─────────── SCREENS ─────────── */

  _show(name) {
    this.current = name;
    this.screen.removeAll(true);
    this.items = [];
    this.focus = -1;
    this.fsText = null;

    const H = CONFIG.WORLD_H;
    const edge = name === "main" ? 408 : X * 2 + WIDE;
    // How far the screen's left edge sits outside the play field.
    const left = -(viewWidth() - CONFIG.WORLD_W) / 2;
    this.screen.x = left;
    this.shade.clear();
    this.shade
      .fillStyle(0x0d0f0c, 0.35)
      .fillRect(-CONFIG.WORLD_W, 0, CONFIG.WORLD_W * 3, H);
    this.shade.fillStyle(C.panel, 0.96).fillRect(left, 0, edge, H);
    // the deadline: a painted line the horde must not cross
    this.shade.fillStyle(C.amber, 1).fillRect(left + edge, 0, 8, H);

    this[`_${name}`]();

    if (name !== "main") {
      this._button(X, H - 92, 150, 44, "Back", () => this._show("main"));
    }
  }

  _main() {
    const H = CONFIG.WORLD_H;
    this._text(X - 4, 92, "DEADLINE", 90, C.bone, HEAD);
    this._text(X, 198, "Zombie tower defense. Hold the line.", 17, C.dim);
    this._rect(X, 246, 296, 2, C.line);

    const rows = [
      ["New game", () => this._show("mode")],
      ["Load game", () => this._openSaves(), !SaveSystem.hasAny()],
      ["Settings", () => this._show("settings")],
      ["How to play", () => this._show("howto")],
    ];
    rows.forEach(([label, run, disabled], i) => {
      const y = 274 + i * 70;
      // The highlight runs from the screen edge to the deadline.
      const bar = this._rect(0, y, 408, 60, C.amber).setAlpha(0.001);
      const text = this._text(X, y + 30, label, 40, C.bone, HEAD).setOrigin(
        0,
        0.5,
      );
      if (disabled) {
        text.setAlpha(0.3);
        return;
      }
      const item = {
        run,
        paint: (on) => {
          bar.setAlpha(on ? 1 : 0.001);
          text.setColor(on ? C.ink : C.bone);
        },
      };
      const index = this.items.push(item) - 1;
      bar.setInteractive({ useHandCursor: true });
      bar.on("pointerover", () => this._setFocus(index));
      bar.on("pointerdown", run);
    });
    this._setFocus(0);

    this._text(X, H - 52, "Arrow keys and Enter, or click", 14, C.dim);
  }

  _move(step) {
    const n = this.items.length;
    if (!n) return;
    const from = this.focus < 0 && step < 0 ? 0 : this.focus;
    this._setFocus((from + step + n) % n);
  }

  _setFocus(i) {
    this.items[this.focus]?.paint(false);
    this.focus = i;
    this.items[i]?.paint(true);
  }

  _title(label) {
    this._text(X, 36, label, 56, C.bone, HEAD);
  }

  _mode() {
    this._title("Choose a mode");
    const cards = [
      [
        "Standard",
        "Survive 20 waves to win the level.",
        "Level 1 is open. More maps are coming.",
        "standard",
        "tower_gunner",
      ],
      [
        "Endless",
        "The waves keep coming.",
        "See how far you get before the line breaks.",
        "endless",
        "tower_tesla",
      ],
    ];
    cards.forEach(([name, line, detail, mode, icon], i) => {
      const y = 140 + i * 150;
      const bg = this._rect(X, y, WIDE, 132, C.row).setInteractive({
        useHandCursor: true,
      });
      bg.on("pointerover", () => bg.setStrokeStyle(3, C.amber));
      bg.on("pointerout", () => bg.setStrokeStyle());
      bg.on("pointerdown", () => this.scene.start("Game", { mode, level: 1 }));
      this._image(X + 72, y + 66, `${icon}_base`, 96);
      this._image(X + 72, y + 66, `${icon}_turret`, 96);
      this._text(X + 148, y + 16, name, 40, C.amberText, HEAD);
      this._text(X + 148, y + 68, line, 18, C.bone);
      this._text(X + 148, y + 96, detail, 14, C.dim);
    });
  }

  _openSaves(page = 0) {
    this.page = page;
    this.confirmKey = null;
    this._show("saves");
  }

  _saves() {
    this._title("Load game");
    const saves = SaveSystem.list();
    if (!saves.length) {
      this._text(
        X,
        150,
        "No saved games. Start a new game to create one.",
        18,
        C.dim,
      );
      return;
    }
    const pages = Math.ceil(saves.length / PER_PAGE);
    this.page = Math.min(this.page, pages - 1);
    const start = this.page * PER_PAGE;

    saves.slice(start, start + PER_PAGE).forEach((s, i) => {
      const y = 128 + i * 100;
      this._rect(X, y, WIDE, 86, C.row);
      const mode = s.mode === "endless" ? "Endless" : `Level ${s.level || 1}`;
      const kind = s.key === "auto" ? "autosave" : "manual save";
      const when = new Date(s.timestamp || 0).toLocaleString([], {
        dateStyle: "medium",
        timeStyle: "short",
      });
      this._text(X + 20, y + 10, `Wave ${s.wave}, ${mode}`, 30, C.bone, HEAD);
      this._text(
        X + 20,
        y + 54,
        `${s.lives} lives, ${s.money} coins, ${s.kills || 0} kills. ${when} (${kind})`,
        13,
        C.dim,
      );

      const sure = this.confirmKey === s.key;
      this._button(
        X + WIDE - 216,
        y + 21,
        100,
        44,
        sure ? "Sure?" : "Delete",
        () => {
          if (sure) SaveSystem.delete(s.key);
          this.confirmKey = sure ? null : s.key;
          this._show("saves");
        },
        sure ? C.red : C.line,
      );
      this._button(
        X + WIDE - 104,
        y + 21,
        88,
        44,
        "Load",
        () => this.scene.start("Game", { loadFrom: s.key }),
        C.amber,
      );
    });

    if (pages > 1) {
      const y = CONFIG.WORLD_H - 92;
      this._button(X + WIDE - 232, y, 110, 44, "Newer", () =>
        this._openSaves((this.page + pages - 1) % pages),
      );
      this._button(X + WIDE - 110, y, 110, 44, "Older", () =>
        this._openSaves((this.page + 1) % pages),
      );
      this._text(
        X + 260,
        y + 22,
        `Page ${this.page + 1} of ${pages}`,
        15,
        C.dim,
      ).setOrigin(0, 0.5);
    }
  }

  _settings() {
    this._title("Settings");
    const row = (i, title, sub) => {
      const y = 132 + i * 82;
      this._rect(X, y + 70, WIDE, 1, C.line);
      this._text(X, y + 8, title, 20, C.bone);
      this._text(X, y + 38, sub, 14, C.dim);
      return y + 12;
    };
    const refresh = () =>
      this.time.delayedCall(0, () => this._show("settings"));
    const right = X + WIDE;

    let y = row(
      0,
      "Resolution",
      "Low runs fastest. High looks sharpest but may lag.",
    );
    ["low", "medium", "high"].forEach((v, i) => {
      const on = Settings.get("resolution") === v;
      const label = v[0].toUpperCase() + v.slice(1);
      this._button(
        right - 300 + i * 102,
        y,
        96,
        42,
        label,
        () => {
          Settings.set("resolution", v);
          this._applyResolution(Settings.getDpr());
          refresh();
        },
        on ? C.amber : C.line,
      );
    });

    y = row(1, "Fullscreen", "Fill the whole display.");
    const full = !!document.fullscreenElement;
    this.fsText = this._button(
      right - 96,
      y,
      96,
      42,
      full ? "On" : "Off",
      () => this.scale.toggleFullscreen(),
      C.line,
    );

    [
      ["screenShake", "Screen shake", "Shake when zombies get through."],
      ["showFps", "Frame rate", "Show FPS during a game."],
      ["autoSave", "Autosave", "Save after each completed wave."],
    ].forEach(([key, title, sub], i) => {
      const by = row(i + 2, title, sub);
      const on = Settings.get(key);
      this._button(
        right - 96,
        by,
        96,
        42,
        on ? "On" : "Off",
        () => {
          Settings.toggle(key);
          refresh();
        },
        on ? C.amber : C.line,
      );
    });
  }

  _howto() {
    this._title("How to play");
    this._text(
      X,
      112,
      "Stop zombies from reaching your base. Each one that gets through costs lives.\nAt zero lives the game is over.",
      16,
      C.bone,
    );

    const list = (y, heading, entries) => {
      this._text(X, y, heading, 28, C.amberText, HEAD);
      entries.forEach(([icon, name, note], i) => {
        const col = X + (i % 2) * 344;
        const ry = y + 62 + Math.floor(i / 2) * 54;
        icon.forEach((key) => this._image(col + 22, ry, key, 48));
        this._text(col + 54, ry - 19, name, 16, C.bone);
        this._text(col + 54, ry + 2, note, 13, C.dim);
      });
    };
    const tower = (t) => [`tower_${t}_base`, `tower_${t}_turret`];
    list(170, "Towers", [
      [tower("gunner"), "Gunner", "Cheap, rapid fire"],
      [tower("frost"), "Cryo", "Slows and burns nearby zombies"],
      [tower("cannon"), "Cannon", "Splash damage for groups"],
      [tower("sniper"), "Sniper", "Long range, heavy damage"],
      [tower("tesla"), "Tesla", "Lightning jumps between enemies"],
    ]);
    list(382, "Enemies", [
      [["walker_0"], "Walker", "The basic zombie"],
      [["runner_0"], "Runner", "Fast but fragile"],
      [["brute_0"], "Brute", "Slow and tough"],
      [["boss_0"], "Abomination", "Boss, every 5th wave"],
    ]);
    this._text(
      X,
      548,
      "Click a tower card, then grass, to place it. Click a tower to inspect it.\nKeys 1 to 5 pick towers, Space pauses, Esc or right-click cancels.",
      14,
      C.dim,
    );
  }

  /* ─────────── HELPERS ─────────── */

  _text(x, y, str, size, color, font = BODY) {
    const t = this.add.text(x, y, str, {
      fontFamily: font,
      fontSize: `${size}px`,
      fontStyle: font === HEAD ? "800" : "500",
      color,
      lineSpacing: 4,
      resolution: Settings.getDpr(),
    });
    this.screen.add(t);
    return t;
  }

  _rect(x, y, w, h, color) {
    const r = this.add.rectangle(x, y, w, h, color).setOrigin(0);
    this.screen.add(r);
    return r;
  }

  _image(x, y, key, size) {
    this.screen.add(this.add.image(x, y, key).setDisplaySize(size, size));
  }

  _button(x, y, w, h, label, onClick, fill = C.line) {
    const bg = this._rect(x, y, w, h, fill).setInteractive({
      useHandCursor: true,
    });
    bg.on("pointerdown", onClick);
    bg.on("pointerover", () => bg.setStrokeStyle(2, 0xe8e1cd));
    bg.on("pointerout", () => bg.setStrokeStyle());
    return this._text(
      x + w / 2,
      y + h / 2,
      label,
      16,
      fill === C.amber ? C.ink : C.bone,
    ).setOrigin(0.5);
  }

  _applyResolution(dpr) {
    this.scale.setGameSize(viewWidth() * dpr, CONFIG.WORLD_H * dpr);
    this.cameras.main.setZoom(dpr);
    this.cameras.main.centerOn(CONFIG.WORLD_W / 2, CONFIG.WORLD_H / 2);
  }
}
