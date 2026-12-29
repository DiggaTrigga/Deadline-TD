import Phaser from "phaser";
import { CONFIG } from "./config.js";
import Settings from "./systems/Settings.js";
import BootScene from "./scenes/BootScene.js";
import MenuScene from "./scenes/MenuScene.js";
import GameScene from "./scenes/GameScene.js";

const dpr = Settings.getDpr();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: CONFIG.WORLD_W * dpr,
  height: CONFIG.WORLD_H * dpr,
  backgroundColor: "#070a08",
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: {
    antialias: true,
    roundPixels: false,
  },
  physics: {
    default: "arcade",
    arcade: { debug: false },
  },
  scene: [BootScene, MenuScene, GameScene],
});
