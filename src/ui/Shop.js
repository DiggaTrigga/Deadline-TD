import { CONFIG, TOWERS, TOWER_ORDER } from "../config.js";

// Methods mixed into GameScene, so "this" is the scene.
export default class Shop {
  /* ─────────── SHOP ─────────── */

  _buildShop() {
    const W = CONFIG.WORLD_W;
    const H = CONFIG.WORLD_H;
    const BAR_H = 78;
    const BAR_Y = H - BAR_H / 2;

    this.add
      .rectangle(W / 2, BAR_Y, W * 3, BAR_H, 0x1b1d1a, 0.95)
      .setStrokeStyle(1, 0x262923)
      .setDepth(100);

    this.shopCards = {};

    const CARD_W = 130,
      CARD_H = 62,
      GAP = 8;
    const TOTAL_W =
      TOWER_ORDER.length * CARD_W + (TOWER_ORDER.length - 1) * GAP;
    const START_X = (W - TOTAL_W) / 2 + CARD_W / 2;

    TOWER_ORDER.forEach((type, i) => {
      const cx = START_X + i * (CARD_W + GAP);
      const cy = BAR_Y;
      const data = TOWERS[type];
      const iconX = cx - CARD_W / 2 + 30;
      const iconY = cy;

      const bg = this.add.rectangle(cx, cy, CARD_W, CARD_H, 0x151d18, 1);
      bg.setStrokeStyle(1, 0x262923);
      bg.setDepth(101);
      bg.setInteractive({ useHandCursor: true });
      bg.on("pointerdown", () => this.selectTowerType(type));
      bg.on("pointerover", () => {
        if (this.placingType === type) return;
        if (this.money < this._priceOf(type)) return;
        bg.setFillStyle(0x3a4034, 1);
      });
      bg.on("pointerout", () => this._updateShop());

      const iconBase = this.add.sprite(iconX, iconY, `tower_${type}_base`);
      iconBase.setDisplaySize(42, 42).setDepth(102);

      const iconTurret = this.add.sprite(iconX, iconY, `tower_${type}_turret`);
      iconTurret
        .setDisplaySize(42, 42)
        .setDepth(103)
        .setRotation(-Math.PI / 4);

      const nameText = this.add
        .text(cx - CARD_W / 2 + 58, cy - 12, data.name, {
          fontFamily: "Barlow, sans-serif",
          fontSize: "13px",
          fontStyle: "bold",
          color: "#e8e1cd",
        })
        .setOrigin(0, 0.5)
        .setDepth(104);

      const costText = this.add
        .text(cx - CARD_W / 2 + 58, cy + 10, `◆ ${data.cost}`, {
          fontFamily: "Barlow, sans-serif",
          fontSize: "13px",
          color: "#fbbf24",
        })
        .setOrigin(0, 0.5)
        .setDepth(104);

      this.shopCards[type] = { bg, iconBase, iconTurret, nameText, costText };
    });
  }

  _updateShop() {
    TOWER_ORDER.forEach((type) => {
      const card = this.shopCards[type];
      if (!card) return;

      const affordable = this.money >= this._priceOf(type);
      const selected = this.placingType === type;
      const alpha = affordable ? 1 : 0.4;

      card.bg.setAlpha(alpha);
      card.iconBase.setAlpha(alpha);
      card.iconTurret.setAlpha(alpha);
      card.nameText.setAlpha(alpha);
      card.costText.setText(`◆ ${this._priceOf(type)}`).setAlpha(alpha);

      if (selected) {
        card.bg.setStrokeStyle(2, 0xe8a820, 1);
        card.bg.setFillStyle(0x1e3018, 1);
      } else {
        card.bg.setStrokeStyle(1, 0x262923, 1);
        card.bg.setFillStyle(0x151d18, 1);
      }
    });
  }

  selectTowerType(type) {
    if (this.paused || this.gameOver) return;
    if (this.money < this._priceOf(type)) return;
    if (this.placingType === type) this.placingType = null;
    else {
      this.placingType = type;
      this._deselectTower();
    }
    this._updateShop();
    this._updateGhost();
  }

  /* ─────────── INSPECTOR ─────────── */

  _buildInspector() {
    const W = CONFIG.WORLD_W;
    const PW = 220,
      PH = 220;
    const PX = W - PW - 12;
    const PY = 70;

    const bg = this.add.graphics().setDepth(100).setVisible(false);
    bg.fillStyle(0x1b1d1a, 0.95);
    bg.fillRoundedRect(PX, PY, PW, PH, 12);
    bg.lineStyle(1, 0x565c4c);
    bg.strokeRoundedRect(PX, PY, PW, PH, 12);

    const nameText = this.add
      .text(PX + 16, PY + 16, "", {
        fontFamily: "Barlow, sans-serif",
        fontSize: "16px",
        fontStyle: "bold",
        color: "#e8e1cd",
      })
      .setDepth(101)
      .setVisible(false);

    const levelText = this.add
      .text(PX + PW - 16, PY + 18, "", {
        fontFamily: "Barlow, sans-serif",
        fontSize: "12px",
        fontStyle: "bold",
        color: "#e8a820",
      })
      .setOrigin(1, 0)
      .setDepth(101)
      .setVisible(false);

    const statsText = this.add
      .text(PX + 16, PY + 52, "", {
        fontFamily: "Barlow, sans-serif",
        fontSize: "13px",
        color: "#9a988a",
        lineSpacing: 8,
      })
      .setDepth(101)
      .setVisible(false);

    const upgradeBtn = this._inspectorButton(
      PX + PW / 2,
      PY + PH - 76,
      PW - 32,
      36,
      "Upgrade",
      () => this.upgradeSelected(),
    );
    const sellBtn = this._inspectorButton(
      PX + PW / 2,
      PY + PH - 34,
      PW - 32,
      36,
      "Sell",
      () => this.sellSelected(),
    );

    upgradeBtn.bg.setDepth(101).setVisible(false);
    upgradeBtn.label.setDepth(102).setVisible(false);
    sellBtn.bg.setDepth(101).setVisible(false);
    sellBtn.label.setDepth(102).setVisible(false);

    this.inspectorElements = [
      bg,
      nameText,
      levelText,
      statsText,
      upgradeBtn.bg,
      upgradeBtn.label,
      sellBtn.bg,
      sellBtn.label,
    ];
    this.inspectorName = nameText;
    this.inspectorLevel = levelText;
    this.inspectorStats = statsText;
    this.inspectorUpgrade = upgradeBtn;
    this.inspectorSell = sellBtn;
  }

  _inspectorButton(cx, cy, w, h, text, onClick) {
    const bg = this.add.rectangle(cx, cy, w, h, 0x3a4034, 1);
    bg.setStrokeStyle(1, 0x565c4c);
    bg.setInteractive({ useHandCursor: true });
    bg.on("pointerdown", () => onClick());
    bg.on("pointerover", () => bg.setFillStyle(0x565c4c, 1));
    bg.on("pointerout", () => bg.setFillStyle(0x3a4034, 1));

    const label = this.add
      .text(cx, cy, text, {
        fontFamily: "Barlow, sans-serif",
        fontSize: "13px",
        fontStyle: "bold",
        color: "#e8e1cd",
      })
      .setOrigin(0.5);

    return { bg, label };
  }

  _setInspectorVisible(v) {
    for (const el of this.inspectorElements) el.setVisible(v);
  }

  _updateInspector() {
    const t = this.selectedTower;
    if (!t) {
      this._setInspectorVisible(false);
      return;
    }
    this._setInspectorVisible(true);

    const data = TOWERS[t.type];
    const s = t.getStats();

    this.inspectorName.setText(data.name);
    this.inspectorLevel.setText(`Lv ${t.level}`);

    let statsStr;
    if (t.type === "frost") {
      statsStr = `Slow: ${Math.round(s.slow * 100)}%\nRange: ${Math.round(s.range)}\nBurn: ${s.dot}/s`;
    } else if (t.type === "tesla") {
      statsStr = `Damage: ${s.damage}\nChain: ${s.chain}\nRange: ${Math.round(s.range)}`;
    } else {
      statsStr = `Damage: ${s.damage}\nRate: ${(1 / s.cooldown).toFixed(2)}/s\nRange: ${Math.round(s.range)}`;
    }
    this.inspectorStats.setText(statsStr);

    if (t.level >= CONFIG.MAX_LEVEL) {
      this.inspectorUpgrade.label.setText("MAX LEVEL");
      this.inspectorUpgrade.bg.setAlpha(0.4);
    } else {
      const cost = t.getUpgradeCost();
      this.inspectorUpgrade.label.setText(`Upgrade  ◆ ${cost}`);
      this.inspectorUpgrade.bg.setAlpha(this.money >= cost ? 1 : 0.4);
    }

    this.inspectorSell.label.setText(`Sell  ◆ ${t.getSellValue()}`);
  }

  /* ─────────── GHOST + RANGE ─────────── */
}
