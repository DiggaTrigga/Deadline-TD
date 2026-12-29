import Phaser from "phaser";
import "@fontsource/barlow/500.css";
import "@fontsource/big-shoulders-stencil-display/800.css";
import { CONFIG } from "./config.js";
import { viewWidth } from "./view.js";
import Settings from "./systems/Settings.js";
import BootScene from "./scenes/BootScene.js";
import MenuScene from "./scenes/MenuScene.js";
import GameScene from "./scenes/GameScene.js";

const dpr = Settings.getDpr();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: viewWidth() * dpr,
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

// Follow window resizes and fullscreen changes.
window.addEventListener("resize", () => {
  const ratio = Settings.getDpr();
  game.scale.getParentBounds();
  game.scale.setGameSize(viewWidth() * ratio, CONFIG.WORLD_H * ratio);
  for (const scene of game.scene.getScenes(true)) {
    scene.cameras.main.centerOn(CONFIG.WORLD_W / 2, CONFIG.WORLD_H / 2);
  }
});
