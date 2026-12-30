import Phaser from "phaser";
import { CONFIG } from "../config.js";
import Settings from "../systems/Settings.js";

export default class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  preload() {
    const dpr = Settings.getDpr();
    this.cameras.main.setZoom(dpr);
    this.cameras.main.centerOn(CONFIG.WORLD_W / 2, CONFIG.WORLD_H / 2);

    const W = CONFIG.WORLD_W;
    const H = CONFIG.WORLD_H;

    this.add.rectangle(W / 2, H / 2, W * 3, H, 0x1b1d1a);
    const title = this.add
      .text(W / 2, H / 2 - 70, "DEADLINE", {
        fontFamily: '"Big Shoulders Stencil Display", sans-serif',
        fontSize: "96px",
        fontStyle: "800",
        color: "#e8e1cd",
      })
      .setOrigin(0.5);
    // Redraw once the web font has arrived.
    document.fonts
      .load('800 96px "Big Shoulders Stencil Display"')
      .then(() => title.active && title.updateText());

    this.add.rectangle(W / 2, H / 2 + 16, 360, 8, 0x3a4034);
    const bar = this.add
      .rectangle(W / 2 - 180, H / 2 + 16, 4, 8, 0xe8a820)
      .setOrigin(0, 0.5);
    this.add
      .text(W / 2, H / 2 + 46, "Loading", {
        fontFamily: "Barlow, sans-serif",
        fontSize: "15px",
        color: "#9a988a",
      })
      .setOrigin(0.5);

    this.load.on("progress", (p) => {
      bar.width = 360 * p;
    });
    this.load.on("loaderror", (file) => {
      console.error("FAILED TO LOAD:", file.src);
    });

    for (const type of ["walker", "runner", "brute", "boss"]) {
      for (let i = 0; i < 4; i++) {
        this.load.image(`${type}_${i}`, `assets/sprites/${type}_${i}.png`);
      }
    }

    for (const t of ["gunner", "frost", "cannon", "sniper", "tesla"]) {
      this.load.image(`tower_${t}_base`, `assets/sprites/tower_${t}_base.png`);
      this.load.image(
        `tower_${t}_turret`,
        `assets/sprites/tower_${t}_turret.png`,
      );
    }

    this.load.image("proj_bullet", "assets/sprites/proj_bullet.png");
    this.load.image("proj_shell", "assets/sprites/proj_shell.png");
    this.load.image("base_marker", "assets/sprites/base_marker.png");

    this.load.image("icon_heart", "assets/ui/icon_heart.png");
    this.load.image("icon_coin", "assets/ui/icon_coin.png");
    this.load.image("icon_skull", "assets/ui/icon_skull.png");

    this.load.image("tileset_img", "assets/maps/tileset.png");
    for (const n of [1, 2, 3]) {
      this.load.tilemapTiledJSON(`level${n}`, `assets/maps/level${n}.tmj`);
    }
  }

  create() {
    // Canvas text does not redraw when a web font arrives late, so wait for it.
    Promise.all([
      document.fonts.load('800 40px "Big Shoulders Stencil Display"'),
      document.fonts.load("500 16px Barlow"),
    ]).finally(() => this.scene.start("Menu"));
  }
}
