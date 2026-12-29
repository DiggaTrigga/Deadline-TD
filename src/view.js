import { CONFIG } from "./config.js";

// Width of the visible world: the play field, plus scenery on each side
// when the screen is wider than the field.
export function viewWidth() {
  const aspect = window.innerWidth / window.innerHeight;
  const wanted = Math.round(CONFIG.WORLD_H * aspect);
  return Math.min(CONFIG.WORLD_W * 3, Math.max(CONFIG.WORLD_W, wanted));
}

// Fills the space left and right of the map with plain grass.
export function fillSides(scene, map, tileset) {
  const size = map.tileWidth;
  const grassTile = map.getTileAt(0, 0, false, "ground").index;

  // One extra map width on each side.
  for (const x of [-CONFIG.WORLD_W, CONFIG.WORLD_W]) {
    const blank = scene.make.tilemap({
      tileWidth: size,
      tileHeight: size,
      width: map.width,
      height: map.height,
    });
    const own = blank.addTilesetImage(
      tileset.name,
      tileset.image.key,
      size,
      size,
      0,
      0,
      tileset.firstgid,
    );
    blank
      .createBlankLayer("grass", own, x, 0)
      .setScale(CONFIG.SCALE)
      .fill(grassTile);
  }
}
