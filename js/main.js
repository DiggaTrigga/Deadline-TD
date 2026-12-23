/* ============================================================
   main.js — bootstrapping, canvas sizing, input & main loop
   ============================================================ */

(function () {
  const canvas = document.getElementById("game");
  const stage = document.querySelector(".stage");
  const stageInner = document.querySelector(".stage-inner");

  let lastTime = 0;
  let currentScale = 1;

  /* ───────────────── CANVAS SIZING ───────────────── */

  function resizeCanvas() {
    const pad = 20; // stage padding (6px each side, plus breathing room)
    const aw = Math.max(200, stage.clientWidth - pad);
    const ah = Math.max(150, stage.clientHeight - pad);

    currentScale = clamp(Math.min(aw / CONFIG.W, ah / CONFIG.H), 0.4, 2);

    const cssW = CONFIG.W * currentScale;
    const cssH = CONFIG.H * currentScale;

    stageInner.style.width = cssW + "px";
    stageInner.style.height = cssH + "px";

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);

    // Map world units → bitmap pixels (CSS × DPR × scale)
    ctx.setTransform(currentScale * dpr, 0, 0, currentScale * dpr, 0, 0);
  }

  /* ───────────────── INPUT ───────────────── */

  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) * (CONFIG.W / rect.width),
      y: (e.clientY - rect.top) * (CONFIG.H / rect.height),
    };
  }

  function onMouseMove(e) {
    const p = getPos(e);
    Game.hover.x = p.x;
    Game.hover.y = p.y;
    Game.hover.gx = Math.floor(p.x / CONFIG.TILE);
    Game.hover.gy = Math.floor(p.y / CONFIG.TILE);
  }

  function onClick(e) {
    if (Game.state !== "playing") return;
    const p = getPos(e);
    handleClick(p.x, p.y);
  }

  function onContextMenu(e) {
    e.preventDefault();
    if (Game.placingType) {
      Game.placingType = null;
      UI.updateShop();
    } else if (Game.selectedTower) {
      UI.hideInspector();
    }
  }

  function onKeyDown(e) {
    if (e.repeat) return;

    if (e.code === "Escape") {
      if (Game.placingType) {
        Game.placingType = null;
        UI.updateShop();
      } else if (Game.selectedTower) {
        UI.hideInspector();
      } else if (Game.state === "playing" || Game.state === "paused") {
        UI.togglePause();
      }
      return;
    }

    if (e.code === "Space") {
      e.preventDefault();
      if (Game.state === "playing" || Game.state === "paused") UI.togglePause();
      return;
    }

    if (e.code === "Enter") {
      if (Game.state === "playing" && !Game.waveActive) startWave();
      return;
    }

    if (e.key >= "1" && e.key <= "5") {
      const idx = parseInt(e.key, 10) - 1;
      if (TOWER_ORDER[idx]) UI.selectTowerType(TOWER_ORDER[idx]);
    }
  }

  /* ───────────────── GAME LOOP ───────────────── */

  function loop(now) {
    requestAnimationFrame(loop);

    const rawDt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (Game.state === "playing") {
      let remaining = rawDt * Game.speed;
      const MAX_STEP = 1 / 60;
      let guard = 0;

      while (remaining > 0 && guard++ < 12) {
        const step = Math.min(remaining, MAX_STEP);
        update(step);
        remaining -= step;
      }
    }

    // Only render when the game is visible (menu covers the canvas otherwise)
    if (Game.state !== "menu") {
      render();
    }
  }

  /* ───────────────── INIT ───────────────── */

  function init() {
    ctx = canvas.getContext("2d");
    Game.bg = buildBackground();

    UI.init();

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    canvas.addEventListener("mousemove", onMouseMove);
    canvas.addEventListener("click", onClick);
    canvas.addEventListener("contextmenu", onContextMenu);
    canvas.addEventListener("mouseleave", () => {
      Game.hover.gx = -1;
      Game.hover.gy = -1;
    });

    window.addEventListener("keydown", onKeyDown);

    // Show menu on boot
    UI.showMenu("main");

    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
