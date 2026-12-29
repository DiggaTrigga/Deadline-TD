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

    this.add
      .rectangle(W / 2, H / 2, 320, 24, 0x1e2a23)
      .setStrokeStyle(1, 0x2a3a31);
    const bar = this.add
      .rectangle(W / 2 - 156, H / 2, 4, 16, 0xa3e635)
      .setOrigin(0, 0.5);
    this.add
      .text(W / 2, H / 2 - 32, "Loading assets…", {
        fontFamily: "system-ui, sans-serif",
        fontSize: "14px",
        color: "#7b8d81",
      })
      .setOrigin(0.5);

    this.load.on("progress", (p) => {
      bar.width = 312 * p;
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
    this.load.tilemapTiledJSON("level1", "assets/maps/level1.tmj");
  }

  create() {
    // Canvas text does not redraw when a web font arrives late, so wait for it.
    Promise.all([
      document.fonts.load('800 40px "Big Shoulders Stencil Display"'),
      document.fonts.load("500 16px Barlow"),
    ]).finally(() => this.scene.start("Menu"));
  }
}
