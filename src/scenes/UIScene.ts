import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/GameConfig';
import { MAX_SLOTS } from '../config/BalanceConfig';
import { eventBus, GameEvent } from '../core/EventBus';
import { ItemRegistry } from '../items/ItemRegistry';
import { RecipeRegistry } from '../items/RecipeRegistry';
import type { GameScene } from './GameScene';
import type { InventorySnapshot } from '../systems/InventoryManager';
import { C } from '../gfx/Palette';

const FONT = { fontFamily: 'monospace' };
const PAPER = '#d8cdae';
const INK = '#241c12';

/** HUD overlay + trader shop panel. Pure presentation; state lives in Game. */
export class UIScene extends Phaser.Scene {
  private game_!: GameScene;

  private hearts: Phaser.GameObjects.Image[] = [];
  private raftText!: Phaser.GameObjects.Text;
  private coinText!: Phaser.GameObjects.Text;
  private mileText!: Phaser.GameObjects.Text;
  private dayText!: Phaser.GameObjects.Text;
  private trackBg!: Phaser.GameObjects.Rectangle;
  private trackIcon!: Phaser.GameObjects.Image;
  private promptText!: Phaser.GameObjects.Text;
  private buildText!: Phaser.GameObjects.Text;
  private hotbar: Array<{
    bg: Phaser.GameObjects.Rectangle;
    icon: Phaser.GameObjects.Image;
    qty: Phaser.GameObjects.Text;
    key: Phaser.GameObjects.Text;
  }> = [];
  private oarSlot!: { bg: Phaser.GameObjects.Rectangle; icon: Phaser.GameObjects.Image };
  private toastY = 60;
  private shopPanel?: Phaser.GameObjects.Container;
  private devPanel?: Phaser.GameObjects.Container;
  private warnGfx!: Phaser.GameObjects.Graphics;
  private bossBar?: { bg: Phaser.GameObjects.Rectangle; fill: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text };

  constructor() {
    super('UI');
  }

  create(): void {
    // Scenes are reused across restarts — clear stale references.
    this.hearts = [];
    this.hotbar = [];
    this.shopPanel = undefined;
    this.devPanel = undefined;
    this.bossBar = undefined;

    this.game_ = this.scene.get('Game') as GameScene;

    // Developer panel (menu settings gate it; F3 toggles it in-game).
    this.input.keyboard!.on('keydown-F3', () => this.toggleDevPanel());

    // Hearts (top-left) — room for armor-boosted max health.
    for (let i = 0; i < 13; i++) {
      this.hearts.push(this.add.image(8 + i * 9, 8, 'ui-heart').setOrigin(0, 0));
    }
    this.raftText = this.add.text(8, 18, '', { ...FONT, fontSize: '8px', color: PAPER, stroke: INK, strokeThickness: 2 });
    this.coinText = this.add.text(8, 28, '', { ...FONT, fontSize: '8px', color: '#e8bf5e', stroke: INK, strokeThickness: 2 });
    this.mileText = this.add.text(8, 38, '', { ...FONT, fontSize: '8px', color: '#7fa3b0', stroke: INK, strokeThickness: 2 });

    // Day/night track (top-right)
    this.dayText = this.add
      .text(GAME_WIDTH - 8, 6, '', { ...FONT, fontSize: '8px', color: PAPER, stroke: INK, strokeThickness: 2 })
      .setOrigin(1, 0);
    this.trackBg = this.add
      .rectangle(GAME_WIDTH - 78, 20, 70, 6, Phaser.Display.Color.HexStringToColor(C.uiWood).color)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, Phaser.Display.Color.HexStringToColor(C.outline).color);
    this.trackIcon = this.add.image(GAME_WIDTH - 78, 20, 'ui-sun');

    // Prompt + build indicator
    this.promptText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 42, '', { ...FONT, fontSize: '8px', color: PAPER, stroke: INK, strokeThickness: 2 })
      .setOrigin(0.5);
    this.buildText = this.add
      .text(GAME_WIDTH / 2, 8, 'BUILD MODE', {
        ...FONT,
        fontSize: '9px',
        color: '#90ff70',
        backgroundColor: INK,
        padding: { x: 4, y: 2 }
      })
      .setOrigin(0.5, 0)
      .setVisible(false);

    this.createHotbar();
    this.warnGfx = this.add.graphics().setDepth(5);

    // Events — tracked so a stopped UI scene never receives stale updates.
    const listeners: Array<[string, (...args: never[]) => void]> = [];
    const on = <T>(event: string, fn: (payload: T) => void) => {
      eventBus.on(event, fn);
      listeners.push([event, fn as (...args: never[]) => void]);
    };
    on<{ health: number; max: number }>(GameEvent.PlayerHealthChanged, ({ health, max }) =>
      this.refreshHearts(health, max)
    );
    on<{ tiles: number; maxTiles: number }>(GameEvent.RaftChanged, ({ tiles, maxTiles }) => {
      this.raftText.setText(`Raft: ${tiles} / ${maxTiles} tiles`);
    });
    on<{ coins: number }>(GameEvent.CoinsChanged, ({ coins }) => {
      this.coinText.setText(`⛁ ${coins} coins`);
      this.refreshShop();
    });
    on<InventorySnapshot & { oarSelected: boolean }>(GameEvent.InventoryChanged, (snap) => {
      this.refreshHotbar(snap);
      this.refreshShop();
    });
    on<{ text: string }>(GameEvent.Toast, ({ text }) => this.toast(text));
    on<{ text: string }>(GameEvent.Prompt, ({ text }) => this.promptText.setText(text));
    on<{ on: boolean }>(GameEvent.BuildModeChanged, ({ on: enabled }) => this.buildText.setVisible(enabled));
    on<{ name: string }>(GameEvent.TraderOpen, ({ name }) => this.openShop(name));
    on<void>(GameEvent.TraderClose, () => this.closeShop());
    this.events.once('shutdown', () => {
      for (const [event, fn] of listeners) eventBus.off(event, fn);
    });

    // Initial sync: Game's create() emitted its first events before this
    // scene was listening, so pull current state directly.
    this.refreshHearts(this.game_.player.health, this.game_.player.maxHealth);
    this.raftText.setText(`Raft: ${this.game_.raft.grid.count} / ${this.game_.raft.maxTilesEver} tiles`);
    this.coinText.setText(`⛁ ${this.game_.coins} coins`);
    this.refreshHotbar({ ...this.game_.inventory.snapshot(), oarSelected: this.game_.combat.oarSelected });
  }

  update(): void {
    if (!this.game_.dayNight) return;
    const dn = this.game_.dayNight;
    this.dayText.setText(`Day ${dn.day} — ${dn.phase === 'day' ? 'Day' : 'Night'} ${Math.ceil(dn.remaining)}s`);
    this.mileText.setText(`Mile ${this.game_.milesTraveled.toFixed(1)}`);
    this.trackIcon.setTexture(dn.phase === 'day' ? 'ui-sun' : 'ui-moon');
    this.trackIcon.x = this.trackBg.x + 4 + dn.progress * 62;
    this.trackIcon.y = this.trackBg.y;
    this.trackBg.setFillStyle(
      dn.phase === 'day'
        ? Phaser.Display.Color.HexStringToColor('#7fa3b0').color
        : Phaser.Display.Color.HexStringToColor(C.night).color
    );
    this.drawEnemyWarnings();
    this.updateBossBar();
  }

  /** Big health bar while the Guardian is up. */
  private updateBossBar(): void {
    const boss = this.game_.boss;
    if (!boss || boss.dead) {
      if (this.bossBar) {
        this.bossBar.bg.destroy();
        this.bossBar.fill.destroy();
        this.bossBar.label.destroy();
        this.bossBar = undefined;
      }
      return;
    }
    if (!this.bossBar) {
      const bg = this.add
        .rectangle(GAME_WIDTH / 2, 34, 220, 8, Phaser.Display.Color.HexStringToColor(C.outline).color, 0.9)
        .setDepth(6);
      const fill = this.add
        .rectangle(GAME_WIDTH / 2 - 109, 34, 218, 6, Phaser.Display.Color.HexStringToColor(C.uiRed).color)
        .setOrigin(0, 0.5)
        .setDepth(6);
      const label = this.add
        .text(GAME_WIDTH / 2, 24, 'THE GUARDIAN OF THE FOUNTAIN', {
          ...FONT,
          fontSize: '8px',
          color: '#d85a4a',
          stroke: INK,
          strokeThickness: 2
        })
        .setOrigin(0.5)
        .setDepth(6);
      this.bossBar = { bg, fill, label };
    }
    const frac = Math.max(0, boss.health / boss.maxHealth);
    this.bossBar.fill.width = 218 * frac;
    this.bossBar.label.setAlpha(this.game_.boss && this.game_.boss.diving ? 0.5 : 1);
  }

  // ------------------------------------------------------------ hearts

  private refreshHearts(health: number, max: number): void {
    this.hearts.forEach((h, i) => {
      h.setVisible(i < max);
      h.setTexture(i < health ? 'ui-heart' : 'ui-heart-empty');
    });
  }

  // ------------------------------------------------------------ hotbar

  private createHotbar(): void {
    const slotW = 22;
    const total = (MAX_SLOTS + 1) * slotW;
    const x0 = (GAME_WIDTH - total) / 2;
    const y = GAME_HEIGHT - 16;

    // Oar slot (its own icon — never a placeholder)
    const obg = this.add
      .rectangle(x0, y, 20, 20, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.92)
      .setOrigin(0, 0.5)
      .setStrokeStyle(1, 0xe8bf5e)
      .setInteractive();
    const oicon = this.add.image(x0 + 10, y, 'item-oar');
    this.add.text(x0 + 2, y - 10, 'Q', { ...FONT, fontSize: '7px', color: PAPER }).setDepth(1);
    obg.on('pointerdown', () => eventBus.emit(GameEvent.HotbarSelected, { slot: -1 }));
    this.oarSlot = { bg: obg, icon: oicon };

    for (let i = 0; i < MAX_SLOTS; i++) {
      const x = x0 + (i + 1) * slotW;
      const bg = this.add
        .rectangle(x, y, 20, 20, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.92)
        .setOrigin(0, 0.5)
        .setStrokeStyle(1, Phaser.Display.Color.HexStringToColor(C.outline).color)
        .setInteractive();
      const icon = this.add.image(x + 10, y, 'item-wood').setVisible(false);
      const qty = this.add
        .text(x + 18, y + 2, '', { ...FONT, fontSize: '7px', color: PAPER, stroke: INK, strokeThickness: 2 })
        .setOrigin(1, 0);
      const key = this.add.text(x + 2, y - 10, `${(i + 1) % 10}`, { ...FONT, fontSize: '7px', color: '#b3a686' });
      bg.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.rightButtonDown()) {
          eventBus.emit(GameEvent.DropRequested, { slot: i, all: pointer.event.shiftKey });
        } else {
          eventBus.emit(GameEvent.HotbarSelected, { slot: i });
        }
      });
      this.hotbar.push({ bg, icon, qty, key });
    }
    this.input.mouse?.disableContextMenu();
  }

  private refreshHotbar(snap: InventorySnapshot & { oarSelected: boolean }): void {
    this.oarSlot.bg.setStrokeStyle(2, snap.oarSelected ? 0xe8bf5e : Phaser.Display.Color.HexStringToColor(C.outline).color);
    this.hotbar.forEach((slot, i) => {
      const locked = i >= snap.capacity;
      slot.bg.setAlpha(locked ? 0.35 : 1);
      slot.key.setAlpha(locked ? 0.35 : 1);
      const stack = snap.slots[i];
      if (stack) {
        slot.icon.setTexture(ItemRegistry.get(stack.itemId).icon).setVisible(true).setAlpha(locked ? 0.4 : 1);
        slot.qty.setText(stack.qty > 1 ? `${stack.qty}` : '');
      } else {
        slot.icon.setVisible(false);
        slot.qty.setText('');
      }
      const selected = !snap.oarSelected && snap.selected === i && !locked;
      slot.bg.setStrokeStyle(selected ? 2 : 1, selected ? 0xe8bf5e : Phaser.Display.Color.HexStringToColor(C.outline).color);
    });
  }

  // ------------------------------------------------------------ toasts

  private toast(text: string): void {
    const t = this.add
      .text(GAME_WIDTH / 2, this.toastY, text, {
        ...FONT,
        fontSize: '8px',
        color: PAPER,
        backgroundColor: INK,
        padding: { x: 4, y: 2 }
      })
      .setOrigin(0.5)
      .setDepth(20);
    this.tweens.add({
      targets: t,
      y: this.toastY - 14,
      alpha: 0,
      delay: 1600,
      duration: 500,
      onComplete: () => t.destroy()
    });
  }

  // ------------------------------------------------------------ enemy warnings

  private drawEnemyWarnings(): void {
    this.warnGfx.clear();
    if (!this.game_.enemies || this.game_.dayNight.phase !== 'night') return;
    const cam = this.game_.cameras.main;
    this.game_.enemies.each((e) => {
      if (e.kind === 'fish') return; // fish aren't a threat
      const sx = e.x - cam.scrollX;
      if (sx >= -10 && sx <= GAME_WIDTH + 10) return; // on screen
      const edgeX = sx < 0 ? 6 : GAME_WIDTH - 6;
      const y = Phaser.Math.Clamp(e.y, 30, GAME_HEIGHT - 30);
      const dir = sx < 0 ? -1 : 1;
      this.warnGfx.fillStyle(0xc33b2b, 0.85);
      this.warnGfx.fillTriangle(edgeX + dir * 4, y, edgeX - dir * 3, y - 4, edgeX - dir * 3, y + 4);
    });
  }

  // ------------------------------------------------------------ trader shop

  private openShop(name: string): void {
    this.closeShop();
    const panel = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2).setDepth(30);
    this.shopPanel = panel;
    this.buildShopContents(panel, name);
  }

  private refreshShop(): void {
    if (!this.shopPanel) return;
    const name = this.game_.trader.name;
    this.shopPanel.removeAll(true);
    this.buildShopContents(this.shopPanel, name);
  }

  private buildShopContents(panel: Phaser.GameObjects.Container, name: string): void {
    const W = 460;
    const H = 250;
    const ROW = 13;
    const bg = this.add
      .rectangle(0, 0, W, H, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.97)
      .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(C.outline).color);
    panel.add(bg);
    panel.add(
      this.add
        .text(0, -H / 2 + 10, `${name.toUpperCase()}'S RIVERSIDE GOODS`, { ...FONT, fontSize: '10px', color: PAPER })
        .setOrigin(0.5)
    );
    panel.add(
      this.add
        .text(0, -H / 2 + 22, this.game_.trader.greeting(), { ...FONT, fontSize: '7px', color: '#b3a686' })
        .setOrigin(0.5)
    );
    panel.add(
      this.add
        .text(0, -H / 2 + 32, `★ ${this.game_.trader.personality.specialty}`, {
          ...FONT,
          fontSize: '7px',
          color: '#e8bf5e'
        })
        .setOrigin(0.5)
    );

    const inv = this.game_.inventory;
    const coins = this.game_.coins;

    // BUY: the full catalog in two columns (armor rows price the next level).
    panel.add(this.add.text(-W / 2 + 12, -H / 2 + 40, 'BUY', { ...FONT, fontSize: '8px', color: '#90ff70' }));
    const COL_W = 148;
    this.game_.trader.stock.forEach((s, i) => {
      const col = Math.floor(i / 9);
      const colX = -W / 2 + 12 + col * COL_W;
      const y = -H / 2 + 52 + (i % 9) * ROW;
      let label = s.label;
      let price = s.price;
      let maxed = false;
      if (s.special === 'armor-hat' || s.special === 'armor-shirt' || s.special === 'armor-shoes') {
        const slot = s.special.slice(6) as 'hat' | 'shirt' | 'shoes';
        const lvl = this.game_.armor[slot];
        if (lvl >= 3) {
          label = `${s.label} Lv${lvl} (max)`;
          maxed = true;
        } else {
          label = `${s.label} Lv${lvl}→${lvl + 1}`;
          price = this.game_.armorPrice(slot);
        }
      }
      panel.add(this.add.image(colX + 6, y, s.icon).setScale(0.9));
      panel.add(
        this.add.text(colX + 16, y - 4, maxed ? label : `${label} — ${price}c`, {
          ...FONT,
          fontSize: '7px',
          color: PAPER
        })
      );
      const canBuy = !maxed && coins >= price;
      const btn = this.add
        .text(colX + 116, y - 5, maxed ? ' — ' : '[buy]', {
          ...FONT,
          fontSize: '8px',
          color: canBuy ? '#90ff70' : '#666'
        })
        .setInteractive({ useHandCursor: canBuy });
      btn.on('pointerdown', () => eventBus.emit(GameEvent.TradeAction, { kind: 'buy', stockKey: s.key }));
      panel.add(btn);
    });

    // SELL column (right side)
    const SELL_X = -W / 2 + 12 + 2 * COL_W;
    panel.add(this.add.text(SELL_X, -H / 2 + 40, 'SELL', { ...FONT, fontSize: '8px', color: '#e8bf5e' }));
    const sellable = inv.slots
      .map((s, idx) => ({ s, idx }))
      .filter((e) => e.s)
      .slice(0, 9);
    sellable.forEach((entry, i) => {
      const stack = entry.s!;
      const def = ItemRegistry.get(stack.itemId);
      const y = -H / 2 + 52 + i * ROW;
      panel.add(this.add.image(SELL_X + 6, y, def.icon).setScale(0.9));
      panel.add(
        this.add.text(SELL_X + 16, y - 4, `${def.name} x${stack.qty} (+${def.sellValue}c)`, {
          ...FONT,
          fontSize: '7px',
          color: PAPER
        })
      );
      const btn = this.add
        .text(SELL_X + 116, y - 5, '[sell]', { ...FONT, fontSize: '8px', color: '#e8bf5e' })
        .setInteractive({ useHandCursor: true });
      btn.on('pointerdown', () => eventBus.emit(GameEvent.TradeAction, { kind: 'sell', itemId: stack.itemId }));
      panel.add(btn);
    });
    if (sellable.length === 0) {
      panel.add(this.add.text(SELL_X + 6, -H / 2 + 52, 'nothing to sell', { ...FONT, fontSize: '7px', color: '#666' }));
    }

    // CRAFT rows (data-driven)
    panel.add(this.add.text(-W / 2 + 12, H / 2 - 58, 'CRAFT', { ...FONT, fontSize: '8px', color: '#7fa3b0' }));
    RecipeRegistry.all().forEach((recipe, i) => {
      const y = H / 2 - 46 + i * 12;
      const haveAll = recipe.inputs.every((inp) => inv.countOf(inp.itemId) >= inp.qty) && coins >= recipe.coinCost;
      const needs = recipe.inputs
        .map((inp) => `${ItemRegistry.get(inp.itemId).name.toLowerCase()} ${inv.countOf(inp.itemId)}/${inp.qty}`)
        .join(', ');
      const fee = recipe.coinCost > 0 ? ` +${recipe.coinCost}c` : '';
      panel.add(
        this.add.text(-W / 2 + 12, y - 4, `${recipe.name} (${needs}${fee})`, {
          ...FONT,
          fontSize: '7px',
          color: PAPER
        })
      );
      const btn = this.add
        .text(W / 2 - 52, y - 5, '[craft]', { ...FONT, fontSize: '8px', color: haveAll ? '#90ff70' : '#666' })
        .setInteractive({ useHandCursor: haveAll });
      btn.on('pointerdown', () => eventBus.emit(GameEvent.TradeAction, { kind: 'craft', recipeId: recipe.id }));
      panel.add(btn);
    });

    panel.add(
      this.add.text(0, H / 2 - 14, `coins: ${coins}`, { ...FONT, fontSize: '8px', color: '#e8bf5e' }).setOrigin(0.5)
    );
    const close = this.add
      .text(W / 2 - 12, -H / 2 + 10, 'X', {
        ...FONT,
        fontSize: '10px',
        color: PAPER,
        backgroundColor: '#a83a2e',
        padding: { x: 3, y: 1 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    close.on('pointerdown', () => this.game_.closeTrader());
    panel.add(close);
  }

  private closeShop(): void {
    this.shopPanel?.destroy();
    this.shopPanel = undefined;
  }

  // ------------------------------------------------------------ dev panel

  private toggleDevPanel(): void {
    if (!this.game_.devMode) return;
    if (this.devPanel) {
      this.devPanel.destroy();
      this.devPanel = undefined;
      return;
    }
    const W = 320;
    const H = 190;
    const panel = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 20).setDepth(40);
    this.devPanel = panel;
    panel.add(
      this.add
        .rectangle(0, 0, W, H, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.97)
        .setStrokeStyle(2, 0x7cfc00)
    );
    panel.add(
      this.add
        .text(0, -H / 2 + 9, 'DEVELOPER TOOLS (F3)', { ...FONT, fontSize: '9px', color: '#7cfc00' })
        .setOrigin(0.5)
    );

    const gs = this.game_;
    const actions: Array<[string, () => void]> = [
      ['Skip day/night', () => gs.devSkipPhase()],
      ['Toggle weather', () => gs.devToggleWeather()],
      ['Spawn enemy wave', () => gs.devSpawnWave()],
      ['Clear enemies', () => gs.devClearEnemies()],
      ['Walk on water', () => gs.devToggleWalkOnWater()],
      ['+25 coins', () => gs.devAddCoins(25)],
      ['+10 miles', () => gs.devSkipMiles(10)],
      ['Sail to the boss', () => gs.devSkipMiles(10000)]
    ];
    actions.forEach(([label, fn], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const btn = this.add
        .text(-W / 2 + 12 + col * 155, -H / 2 + 24 + row * 16, `[${label}]`, {
          ...FONT,
          fontSize: '8px',
          color: '#90ff70'
        })
        .setInteractive({ useHandCursor: true });
      btn.on('pointerdown', fn);
      panel.add(btn);
    });

    // Item spawner: +5 per click; ship structures go to placement instead.
    panel.add(
      this.add.text(-W / 2 + 12, -H / 2 + 96, 'ADD ITEMS (+5) · SHIP PARTS PLACE ON DECK', {
        ...FONT,
        fontSize: '8px',
        color: PAPER
      })
    );
    ItemRegistry.all().forEach((def, i) => {
      const col = i % 12;
      const row = Math.floor(i / 12);
      const x = -W / 2 + 20 + col * 24;
      const y = -H / 2 + 116 + row * 24;
      const icon = this.add.image(x, y, def.icon).setInteractive({ useHandCursor: true });
      icon.on('pointerdown', () => {
        if (def.structureId) {
          // Structures never touch the inventory — straight to the deck.
          this.toggleDevPanel();
          gs.devPlaceStructure(def.structureId, def.name);
        } else {
          gs.devAddItem(def.id, 5);
        }
      });
      panel.add(icon);
      const frame = this.add
        .rectangle(x, y, 22, 22)
        .setStrokeStyle(1, Phaser.Display.Color.HexStringToColor(def.structureId ? C.uiGreen : C.uiPaperDark).color, 0.6);
      panel.add(frame);
    });
  }
}
