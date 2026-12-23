/* ============================================================
   ui.js — DOM bindings, shop, inspector, menus, overlays
   ============================================================ */

const UI = {
  els: {},

  init() {
    this.els = {
      lives: document.getElementById("stat-lives"),
      money: document.getElementById("stat-money"),
      wave: document.getElementById("stat-wave"),
      shop: document.getElementById("shop-items"),

      inspector: document.getElementById("inspector"),
      inspName: document.getElementById("insp-name"),
      inspLevel: document.getElementById("insp-level"),
      inspStats: document.getElementById("insp-stats"),
      btnUpgrade: document.getElementById("btn-upgrade"),
      btnSell: document.getElementById("btn-sell"),

      btnWave: document.getElementById("btn-wave"),
      btnPause: document.getElementById("btn-pause"),
      btnSpeed: document.getElementById("btn-speed"),

      overlayPause: document.getElementById("overlay-pause"),
      overlayEnd: document.getElementById("overlay-end"),

      btnResume: document.getElementById("btn-resume"),
      btnSave: document.getElementById("btn-save"),
      btnRestartPause: document.getElementById("btn-restart-pause"),
      btnQuit: document.getElementById("btn-quit"),

      btnAgain: document.getElementById("btn-again"),
      btnMenuEnd: document.getElementById("btn-menu-end"),

      endTitle: document.getElementById("end-title"),
      endSub: document.getElementById("end-sub"),
      endStats: document.getElementById("end-stats"),

      menu: document.getElementById("menu"),
      panelMain: document.getElementById("menu-panel-main"),
      panelSaves: document.getElementById("menu-panel-saves"),
      panelHowto: document.getElementById("menu-panel-howto"),

      mnNew: document.getElementById("mn-new"),
      mnContinue: document.getElementById("mn-continue"),
      mnContinueSub: document.getElementById("mn-continue-sub"),
      mnSaves: document.getElementById("mn-saves"),
      mnHowto: document.getElementById("mn-howto"),

      savesBack: document.getElementById("saves-back"),
      savesList: document.getElementById("saves-list"),
      howtoBack: document.getElementById("howto-back"),
      howtoContent: document.getElementById("howto-content"),
    };

    this.buildShop();
    this.buildHowTo();
    this.wireEvents();
    this.updateHUD();
  },

  /* ───────────────── SHOP ───────────────── */

  buildShop() {
    const container = this.els.shop;
    container.innerHTML = "";

    for (const id of TOWER_ORDER) {
      const def = TOWERS[id];
      const card = document.createElement("button");
      card.className = "tower-card";
      card.dataset.type = id;
      card.innerHTML = `
        <canvas class="tower-icon" width="56" height="56"></canvas>
        <div class="tower-name">${def.name}</div>
        <div class="tower-cost">${def.cost}</div>
      `;
      card.addEventListener("click", () => this.selectTowerType(id));
      container.appendChild(card);

      this.drawCardIcon(card.querySelector("canvas"), id);
    }

    this.updateShop();
  },

  drawCardIcon(cnv, type) {
    const g = cnv.getContext("2d");
    g.clearRect(0, 0, cnv.width, cnv.height);

    g.save();
    g.translate(28, 28);
    g.scale(0.85, 0.85);
    g.translate(-28, -28);

    drawTower(g, {
      type,
      x: 28,
      y: 28,
      level: 1,
      angle: -Math.PI * 0.75,
      recoil: 0,
    });

    g.restore();
  },

  updateShop() {
    const cards = this.els.shop.querySelectorAll(".tower-card");
    for (const card of cards) {
      const id = card.dataset.type;
      const def = TOWERS[id];
      const affordable = Game.money >= def.cost;
      card.classList.toggle("disabled", !affordable);
      card.classList.toggle("selected", Game.placingType === id);
    }
  },

  shakeCard(type) {
    const card = this.els.shop.querySelector(
      `.tower-card[data-type="${type}"]`,
    );
    if (!card) return;
    card.classList.remove("shake");
    void card.offsetWidth;
    card.classList.add("shake");
  },

  selectTowerType(id) {
    if (Game.state !== "playing") return;
    const def = TOWERS[id];

    if (Game.money < def.cost) {
      this.shakeCard(id);
      return;
    }

    if (Game.placingType === id) {
      Game.placingType = null;
    } else {
      Game.placingType = id;
      this.hideInspector();
    }

    this.updateShop();
  },

  /* ───────────────── HUD ───────────────── */

  updateHUD() {
    this.els.lives.textContent = Math.max(0, Game.lives);
    this.els.money.textContent = Math.floor(Game.money);
    this.els.wave.textContent = `${Game.wave}/${CONFIG.TOTAL_WAVES}`;
    this.updateShop();
    if (Game.selectedTower) this.updateInspector();
  },

  /* ───────────────── INSPECTOR ───────────────── */

  showInspector(tower) {
    this.els.inspector.hidden = false;
    this.updateInspector();
  },

  hideInspector() {
    this.els.inspector.hidden = true;
    Game.selectedTower = null;
  },

  updateInspector() {
    const t = Game.selectedTower;
    if (!t) return;

    const def = TOWERS[t.type];
    const stats = towerStats(t);

    this.els.inspName.textContent = def.name;
    this.els.inspLevel.textContent = `Lv ${t.level}`;

    let html = "";
    if (t.type === "frost") {
      html = `
        <div class="stat-row"><span>Slow</span><span>${Math.round(stats.slow * 100)}%</span></div>
        <div class="stat-row"><span>Range</span><span>${Math.round(stats.range)}</span></div>
        <div class="stat-row"><span>Burn</span><span>${stats.dot}/s</span></div>
      `;
    } else if (t.type === "tesla") {
      html = `
        <div class="stat-row"><span>Damage</span><span>${stats.damage}</span></div>
        <div class="stat-row"><span>Chain</span><span>${stats.chain}</span></div>
        <div class="stat-row"><span>Range</span><span>${Math.round(stats.range)}</span></div>
      `;
    } else {
      html = `
        <div class="stat-row"><span>Damage</span><span>${stats.damage}</span></div>
        <div class="stat-row"><span>Rate</span><span>${(1 / stats.cooldown).toFixed(2)}/s</span></div>
        <div class="stat-row"><span>Range</span><span>${Math.round(stats.range)}</span></div>
      `;
    }
    this.els.inspStats.innerHTML = html;

    const cost = upgradeCost(t);
    if (t.level >= CONFIG.MAX_LEVEL) {
      this.els.btnUpgrade.disabled = true;
      this.els.btnUpgrade.innerHTML = "MAX LEVEL";
    } else {
      this.els.btnUpgrade.disabled = Game.money < cost;
      this.els.btnUpgrade.innerHTML = `Upgrade <b>${cost}</b>`;
    }

    const sellValue = Math.round(t.invested * CONFIG.SELL_RATIO);
    this.els.btnSell.innerHTML = `Sell <b>+${sellValue}</b>`;
  },

  /* ───────────────── WAVE BUTTON ───────────────── */

  showWaveButton() {
    const btn = this.els.btnWave;
    btn.hidden = false;
    btn.textContent = `▶ Start Wave ${Game.wave + 1}`;
  },

  hideWaveButton() {
    this.els.btnWave.hidden = true;
  },

  /* ───────────────── PAUSE / END OVERLAYS ───────────────── */

  showPause() {
    this.els.overlayPause.classList.remove("hidden");
  },
  hidePause() {
    this.els.overlayPause.classList.add("hidden");
  },

  showGameOver() {
    this.els.endTitle.textContent = "GAME OVER";
    this.els.endSub.textContent = "The horde broke through your defenses.";
    this.els.endStats.innerHTML = `
      <div>Waves<b>${Game.wave}</b></div>
      <div>Kills<b>${Game.kills}</b></div>
    `;
    this.els.overlayEnd.classList.remove("hidden");
  },

  showVictory() {
    this.els.endTitle.textContent = "VICTORY";
    this.els.endSub.textContent =
      "You held the line. The city is safe — for now.";
    this.els.endStats.innerHTML = `
      <div>Waves<b>${Game.wave}</b></div>
      <div>Kills<b>${Game.kills}</b></div>
      <div>Lives<b>${Game.lives}</b></div>
    `;
    this.els.overlayEnd.classList.remove("hidden");
  },

  hideEnd() {
    this.els.overlayEnd.classList.add("hidden");
  },

  togglePause() {
    if (Game.state === "playing") {
      Game.state = "paused";
      this.showPause();
    } else if (Game.state === "paused") {
      Game.state = "playing";
      this.hidePause();
    }
  },

  /* ───────────────── MENU ───────────────── */

  showMenu(panel = "main") {
    this.els.menu.classList.remove("hidden");
    this.showMenuPanel(panel);
    this.refreshMenu();
  },

  hideMenu() {
    this.els.menu.classList.add("hidden");
  },

  showMenuPanel(panel) {
    this.els.panelMain.classList.toggle("hidden", panel !== "main");
    this.els.panelSaves.classList.toggle("hidden", panel !== "saves");
    this.els.panelHowto.classList.toggle("hidden", panel !== "howto");
    if (panel === "saves") this.renderSavesList();
  },

  refreshMenu() {
    const saves = SaveSystem.list();
    const btn = this.els.mnContinue;
    const sub = this.els.mnContinueSub;

    if (saves.length > 0) {
      btn.disabled = false;
      const latest = saves[0];
      const date = new Date(latest.timestamp);
      const time =
        date.toLocaleDateString() +
        " · " +
        date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      sub.textContent = `Wave ${latest.wave} · ${time}`;
    } else {
      btn.disabled = true;
      sub.textContent = "No saved game";
    }
  },

  renderSavesList() {
    const list = this.els.savesList;
    const saves = SaveSystem.list();

    if (saves.length === 0) {
      list.innerHTML =
        '<div class="saves-empty">No saved games yet.<br>Start a <b>New Game</b> to create one.</div>';
      return;
    }

    list.innerHTML = "";

    for (const s of saves) {
      const isAuto = s.key === "auto";
      const date = new Date(s.timestamp);
      const dateStr =
        date.toLocaleDateString() +
        " " +
        date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

      const item = document.createElement("div");
      item.className = "save-item";
      item.innerHTML = `
        <div class="save-info">
          <div class="save-title">
            ${isAuto ? "Auto-save" : "Manual Save"}
            ${isAuto ? '<span class="save-tag">AUTO</span>' : ""}
          </div>
          <div class="save-meta">Wave ${s.wave} · ${s.lives} lives · ◆${s.money} · ${dateStr}</div>
        </div>
        <div class="save-actions">
          <button class="save-btn" data-load="${s.key}">Load</button>
          <button class="save-btn danger" data-del="${s.key}">Delete</button>
        </div>
      `;
      list.appendChild(item);
    }

    list.querySelectorAll("[data-load]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.load;
        if (SaveSystem.load(key)) {
          this.hideMenu();
          Game.state = "playing";
          this.hideInspector();
          this.hideEnd();
          this.hidePause();
          this.updateHUD();
          this.showWaveButton();
        }
      });
    });

    list.querySelectorAll("[data-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        SaveSystem.delete(btn.dataset.del);
        this.renderSavesList();
        this.refreshMenu();
      });
    });
  },

  buildHowTo() {
    const container = this.els.howtoContent;

    container.innerHTML = `
      <div class="howto-section">
        <h3>Goal</h3>
        <p>Zombies march from the left edge of the map to the right. If they reach the end, you lose lives. Survive 20 waves to win.</p>
      </div>
      <div class="howto-section">
        <h3>Controls</h3>
        <ul>
          <li><b>Click a tower card</b>, then <b>click the grass</b> to place it</li>
          <li><b>Right-click / Esc</b> to cancel placement</li>
          <li><b>Click a placed tower</b> to inspect, upgrade, or sell it</li>
          <li><b>1–5</b> select a tower from the shop</li>
          <li><b>Space</b> pause · <b>Enter</b> start next wave</li>
        </ul>
      </div>
      <div class="howto-section">
        <h3>Towers</h3>
        <div id="howto-towers"></div>
      </div>
      <div class="howto-section">
        <h3>Enemies</h3>
        <ul>
          <li><b>Walker</b> — slow but numerous</li>
          <li><b>Runner</b> — fast and fragile</li>
          <li><b>Brute</b> — tanky and slow</li>
          <li><b>Abomination</b> — a boss every 5 waves</li>
        </ul>
      </div>
      <div class="howto-section">
        <h3>Tips</h3>
        <ul>
          <li>Place <b>Cryo</b> towers where the path doubles back for maximum coverage</li>
          <li><b>Cannons</b> shine on straight sections; <b>Snipers</b> on the final stretch</li>
          <li>Sell towers between waves for 65% of their invested cost</li>
          <li>Bosses deal heavy damage — keep a life buffer for waves 5, 10, 15, 20</li>
        </ul>
      </div>
    `;

    const towersEl = container.querySelector("#howto-towers");
    for (const id of TOWER_ORDER) {
      const def = TOWERS[id];
      const row = document.createElement("div");
      row.className = "howto-tower-row";

      const cnv = document.createElement("canvas");
      cnv.className = "howto-tower-icon";
      cnv.width = 40;
      cnv.height = 40;
      row.appendChild(cnv);

      const text = document.createElement("div");
      text.className = "howto-tower-text";
      text.innerHTML = `<b>${def.name} — ◆${def.cost}</b>${def.desc}`;
      row.appendChild(text);

      towersEl.appendChild(row);

      const g = cnv.getContext("2d");
      g.save();
      g.translate(20, 20);
      g.scale(0.72, 0.72);
      drawTower(g, {
        type: id,
        x: 0,
        y: 0,
        level: 1,
        angle: -Math.PI * 0.75,
        recoil: 0,
      });
      g.restore();
    }
  },

  toast(message) {
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = message;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 2200);
  },

  /* ───────────────── EVENTS ───────────────── */

  wireEvents() {
    // ── Main menu
    this.els.mnNew.addEventListener("click", () => {
      // Preserve old auto-save as a manual save before starting fresh
      const saves = SaveSystem.all();
      if (saves.auto) {
        saves[`manual_${Date.now()}`] = saves.auto;
        delete saves.auto;
        SaveSystem.write(saves);
      }
      this.hideMenu();
      startGame();
      this.hideInspector();
      this.hideEnd();
      this.hidePause();
      this.updateHUD();
      this.showWaveButton();
      this.els.btnSpeed.textContent = "1×";
    });

    this.els.mnContinue.addEventListener("click", () => {
      const saves = SaveSystem.list();
      if (saves.length === 0) return;
      if (SaveSystem.load(saves[0].key)) {
        this.hideMenu();
        Game.state = "playing";
        this.hideInspector();
        this.hideEnd();
        this.hidePause();
        this.updateHUD();
        this.showWaveButton();
        this.els.btnSpeed.textContent = "1×";
      }
    });

    this.els.mnSaves.addEventListener("click", () =>
      this.showMenuPanel("saves"),
    );
    this.els.mnHowto.addEventListener("click", () =>
      this.showMenuPanel("howto"),
    );

    this.els.savesBack.addEventListener("click", () =>
      this.showMenuPanel("main"),
    );
    this.els.howtoBack.addEventListener("click", () =>
      this.showMenuPanel("main"),
    );

    // ── Pause menu
    this.els.btnResume.addEventListener("click", () => {
      Game.state = "playing";
      this.hidePause();
    });

    this.els.btnSave.addEventListener("click", () => {
      SaveSystem.saveManual();
      this.toast("Game saved");
    });

    this.els.btnRestartPause.addEventListener("click", () => {
      this.hidePause();
      startGame();
      this.hideInspector();
      this.updateHUD();
      this.showWaveButton();
      this.els.btnSpeed.textContent = "1×";
    });

    this.els.btnQuit.addEventListener("click", () => {
      SaveSystem.autoSave();
      Game.state = "menu";
      this.hidePause();
      this.hideInspector();
      this.showMenu("main");
    });

    // ── End menu
    this.els.btnAgain.addEventListener("click", () => {
      this.hideEnd();
      startGame();
      this.hideInspector();
      this.updateHUD();
      this.showWaveButton();
      this.els.btnSpeed.textContent = "1×";
    });

    this.els.btnMenuEnd.addEventListener("click", () => {
      this.hideEnd();
      Game.state = "menu";
      this.showMenu("main");
    });

    // ── HUD
    this.els.btnPause.addEventListener("click", () => this.togglePause());

    this.els.btnSpeed.addEventListener("click", () => {
      Game.speed = Game.speed === 1 ? 2 : Game.speed === 2 ? 3 : 1;
      this.els.btnSpeed.textContent = Game.speed + "×";
    });

    this.els.btnWave.addEventListener("click", () => startWave());

    // ── Inspector
    this.els.btnUpgrade.addEventListener("click", () => upgradeSelectedTower());
    this.els.btnSell.addEventListener("click", () => sellSelectedTower());
  },
};
