import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/GameConfig';
import { ArmorConfig, LowHealthConfig, RaftConfig } from '../config/BalanceConfig';
import { AudioManager } from '../audio/AudioManager';
import { BOAT_STOCK } from '../systems/TradeLogic';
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
    cycle: Phaser.GameObjects.Text;
  }> = [];
  private cargoStrip: Phaser.GameObjects.GameObject[] = [];
  /** Warm halo painted behind the hearts so they read in the dark. */
  private heartGlow?: Phaser.GameObjects.Graphics;
  private heartPulse?: Phaser.Tweens.Tween;
  private toastY = 60;
  private shopPanel?: Phaser.GameObjects.Container;
  /** Which page of the shop is showing. */
  private shopView: 'main' | 'boat' | 'armor' = 'main';
  /** Shipyard selection: a plank or structure picked up to move. */
  private boatSel: { kind: 'plank' | 'structure'; gx: number; gy: number } | null = null;
  /** Shipyard pending purchase awaiting a target plank. */
  private boatBuying: { defId: string; label: string; price: number } | null = null;
  /** Shipyard click tool: lay/move pieces, or patch/reinforce planks. */
  private boatTool: 'move' | 'repair' | 'reinforce' = 'move';
  private devPanel?: Phaser.GameObjects.Container;
  private tutBanner?: Phaser.GameObjects.Container;
  private warnGfx!: Phaser.GameObjects.Graphics;
  private bossBar?: { bg: Phaser.GameObjects.Rectangle; fill: Phaser.GameObjects.Rectangle; label: Phaser.GameObjects.Text };

  constructor() {
    super('UI');
  }

  create(): void {
    // Scenes are reused across restarts — clear stale references.
    this.hearts = [];
    this.heartGlow = undefined;
    this.heartPulse = undefined;
    this.hotbar = [];
    this.cargoStrip = [];
    this.shopPanel = undefined;
    this.devPanel = undefined;
    this.bossBar = undefined;
    this.tutBanner = undefined;

    this.game_ = this.scene.get('Game') as GameScene;

    // Developer panel (menu settings gate it; F3 toggles it in-game).
    this.input.keyboard!.on('keydown-F3', () => this.toggleDevPanel());

    // Hearts (top-left) — room for armor-boosted max health. The glow layer
    // goes down first so it sits behind the pips.
    this.heartGlow = this.add.graphics().setDepth(-1);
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
    on<{ tiles: number }>(GameEvent.RaftChanged, () => this.refreshShop());
    on<InventorySnapshot & { oarSelected: boolean }>(GameEvent.InventoryChanged, (snap) => {
      this.refreshHotbar(snap);
      this.refreshShop();
    });
    on<{ text: string }>(GameEvent.Toast, ({ text }) => this.toast(text));
    on<{ text: string }>(GameEvent.Prompt, ({ text }) => this.promptText.setText(text));
    on<{ on: boolean }>(GameEvent.BuildModeChanged, ({ on: enabled }) => this.buildText.setVisible(enabled));
    on<{ name: string }>(GameEvent.TraderOpen, ({ name }) => this.openShop(name));
    on<void>(GameEvent.TraderClose, () => this.closeShop());
    on<{ title: string; text: string; done: boolean }>(GameEvent.TutorialHint, (card) => {
      if (card.done) this.clearTutorialCard();
      else this.showTutorialCard(card.title, card.text);
    });
    this.events.once('shutdown', () => {
      for (const [event, fn] of listeners) eventBus.off(event, fn);
      AudioManager.instance.stopLowHealthAlarm();
    });

    // Initial sync: Game's create() emitted its first events before this
    // scene was listening, so pull current state directly.
    this.refreshHearts(this.game_.player.health, this.game_.player.maxHealth);
    this.raftText.setText(`Raft: ${this.game_.raft.grid.count} / ${this.game_.raft.maxTilesEver} tiles`);
    this.coinText.setText(`⛁ ${this.game_.coins} coins`);
    this.refreshHotbar();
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
    this.bossBar.label.setAlpha(boss.diving ? 0.5 : 1);
    // Tell the captain what the fight actually wants of them.
    if (boss.mouthOpen) {
      this.bossBar.label.setText('JAWS OPEN — THROW DYNAMITE IN!').setColor('#90ff70');
    } else if (boss.diving) {
      this.bossBar.label.setText('THE GUARDIAN IS BELOW…').setColor('#7fa3b0');
    } else {
      const left = boss.hitsUntilStun;
      this.bossBar.label
        .setText(`THE GUARDIAN — ${left} cannonball${left === 1 ? '' : 's'} to bring it down`)
        .setColor('#d85a4a');
    }
  }

  // ------------------------------------------------------------ hearts

  private refreshHearts(health: number, max: number): void {
    this.hearts.forEach((h, i) => {
      h.setVisible(i < max);
      h.setTexture(i < health ? 'ui-heart' : 'ui-heart-empty');
    });
    this.updateHeartGlow(health);
  }

  /**
   * Hearts carry their own lantern: a warm halo behind them so they stay
   * readable against deep night, and a slow pulse plus an audible alarm
   * once the explorer is badly hurt.
   */
  private updateHeartGlow(health: number): void {
    if (!this.heartGlow) return;
    const critical = health > 0 && health <= LowHealthConfig.hearts;
    this.heartGlow.clear();
    const lit = Math.max(0, health);
    for (let i = 0; i < lit; i++) {
      const x = 8 + i * 9 + 4;
      // Two soft rings make a cheap bloom without a shader.
      this.heartGlow.fillStyle(critical ? 0xff4030 : 0xff6a5a, critical ? 0.3 : 0.18);
      this.heartGlow.fillCircle(x, 12, 7);
      this.heartGlow.fillStyle(critical ? 0xffa090 : 0xffb0a0, 0.22);
      this.heartGlow.fillCircle(x, 12, 4);
    }
    // Pulse + alarm only while genuinely in danger.
    if (critical && !this.heartPulse) {
      this.heartPulse = this.tweens.add({
        targets: this.heartGlow,
        alpha: { from: 1, to: 0.25 },
        duration: 560,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut'
      });
      AudioManager.instance.startLowHealthAlarm();
    } else if (!critical && this.heartPulse) {
      this.heartPulse.stop();
      this.heartPulse = undefined;
      this.heartGlow.setAlpha(1);
      AudioManager.instance.stopLowHealthAlarm();
    }
  }

  // ------------------------------------------------------------ hotbar

  /**
   * The loadout bar: three big action slots (1 oar / 2 weapon / 3 food)
   * with a cargo strip beside them (materials collect on the boat; right-
   * click a cargo icon to drop one, shift+right-click the whole stack).
   */
  private createHotbar(): void {
    const y = GAME_HEIGHT - 16;
    const x0 = 14;
    const labels = ['1', '2', '3'];
    for (let i = 0; i < 3; i++) {
      const x = x0 + i * 26;
      const bg = this.add
        .rectangle(x, y, 24, 24, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.92)
        .setOrigin(0, 0.5)
        .setStrokeStyle(1, Phaser.Display.Color.HexStringToColor(C.outline).color)
        .setInteractive();
      const icon = this.add.image(x + 12, y, 'item-oar');
      const qty = this.add
        .text(x + 22, y + 4, '', { ...FONT, fontSize: '7px', color: PAPER, stroke: INK, strokeThickness: 2 })
        .setOrigin(1, 0);
      const key = this.add.text(x + 2, y - 12, labels[i], { ...FONT, fontSize: '7px', color: '#b3a686' });
      // Dots hint at how many things this slot cycles through.
      const cycle = this.add
        .text(x + 12, y - 12, '', { ...FONT, fontSize: '8px', color: '#e8bf5e' })
        .setOrigin(0.5, 0);
      bg.on('pointerdown', () => eventBus.emit(GameEvent.HotbarSelected, { slot: i }));
      this.hotbar.push({ bg, icon, qty, key, cycle });
    }
    this.input.mouse?.disableContextMenu();
  }

  /** Rebuilds the action slots + cargo strip from the game's state. */
  private refreshHotbar(_snap?: InventorySnapshot): void {
    const gs = this.game_;
    if (!gs.inventory) return;
    const outline = Phaser.Display.Color.HexStringToColor(C.outline).color;
    const melee = gs.weaponIdForSlot(0);
    const ranged = gs.weaponIdForSlot(1);
    const foodCount = gs.inventory.countOf('food') + gs.inventory.countOf('coconut');
    const slotViews: Array<{ icon: string | null; qty: string; extra: number }> = [
      { icon: melee ? this.weaponIcon(melee) : null, qty: this.weaponQty(melee), extra: gs.meleeCycle().length },
      { icon: ranged ? this.weaponIcon(ranged) : null, qty: this.weaponQty(ranged), extra: gs.rangedCycle().length },
      { icon: foodCount > 0 ? 'item-food' : null, qty: foodCount > 0 ? `${foodCount}` : '', extra: 0 }
    ];
    this.hotbar.forEach((slot, i) => {
      const view = slotViews[i];
      if (view.icon) slot.icon.setTexture(view.icon).setVisible(true);
      else slot.icon.setVisible(false);
      slot.qty.setText(view.qty);
      const selected = gs.actionSlot === i;
      slot.bg.setStrokeStyle(selected ? 2 : 1, selected ? 0xe8bf5e : outline);
      // A dot per alternative in this slot's cycle, so it's obvious the key
      // can be tapped again for something else.
      slot.cycle.setText(view.extra > 1 ? '·'.repeat(view.extra) : '');
    });
    this.refreshCargoStrip();
  }

  /** The oar is a bare hand weapon, not an inventory stack. */
  private weaponIcon(weaponId: string): string {
    return weaponId === 'oar' ? 'item-oar' : ItemRegistry.get(weaponId).icon;
  }

  private weaponQty(weaponId: string | null): string {
    if (!weaponId || weaponId === 'oar') return '';
    const gs = this.game_;
    if (weaponId === 'bow' || weaponId === 'crossbow') return `${gs.inventory.countOf('arrow')}`;
    return `${gs.inventory.countOf(weaponId)}`;
  }

  /** Cargo: everything else aboard, as small icons with counts. */
  private refreshCargoStrip(): void {
    for (const o of this.cargoStrip) o.destroy();
    this.cargoStrip = [];
    const gs = this.game_;
    const y = GAME_HEIGHT - 16;
    let x = 14 + 3 * 26 + 12;
    gs.inventory.slots.forEach((stack, slotIdx) => {
      if (!stack) return;
      const def = ItemRegistry.get(stack.itemId);
      const bg = this.add
        .rectangle(x, y, 18, 18, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.6)
        .setOrigin(0, 0.5)
        .setStrokeStyle(1, Phaser.Display.Color.HexStringToColor(C.uiPaperDark).color, 0.4)
        .setInteractive();
      const icon = this.add.image(x + 9, y, def.icon).setScale(0.85);
      const qty = this.add
        .text(x + 17, y + 2, `${stack.qty}`, { ...FONT, fontSize: '6px', color: PAPER, stroke: INK, strokeThickness: 2 })
        .setOrigin(1, 0);
      bg.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (pointer.rightButtonDown()) {
          eventBus.emit(GameEvent.DropRequested, { slot: slotIdx, all: pointer.event.shiftKey });
        }
      });
      this.cargoStrip.push(bg, icon, qty);
      x += 21;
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

  /**
   * Tutorial card: the world stands still behind it until NEXT is pressed,
   * so no lesson can scroll past unread. Esc dismisses the whole course.
   */
  private showTutorialCard(title: string, text: string): void {
    this.tutBanner?.destroy();
    const c = this.add.container(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 10).setDepth(34);
    const body = this.add
      .text(0, 6, text, { ...FONT, fontSize: '8px', color: PAPER, align: 'center', lineSpacing: 3 })
      .setOrigin(0.5);
    const heading = this.add
      .text(0, -body.height / 2 - 12, title, { ...FONT, fontSize: '10px', color: '#e8bf5e' })
      .setOrigin(0.5);
    const W = Math.max(body.width, heading.width) + 34;
    const H = body.height + 62;
    const bg = this.add
      .rectangle(0, 0, W, H, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.98)
      .setStrokeStyle(2, 0xe8bf5e, 0.9);
    const tag = this.add
      .text(-W / 2 + 8, -H / 2 - 4, ' TUTORIAL ', {
        ...FONT,
        fontSize: '7px',
        color: '#241c12',
        backgroundColor: '#e8bf5e'
      })
      .setOrigin(0, 0.5);
    const next = this.add
      .text(0, H / 2 - 15, 'NEXT ▶', {
        ...FONT,
        fontSize: '9px',
        color: '#241c12',
        backgroundColor: '#90ff70',
        padding: { x: 10, y: 4 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    next.on('pointerover', () => next.setStyle({ backgroundColor: '#b6ff9a' }));
    next.on('pointerout', () => next.setStyle({ backgroundColor: '#90ff70' }));
    next.on('pointerdown', () => eventBus.emit(GameEvent.TutorialAck, {}));
    const escHint = this.add
      .text(0, H / 2 + 10, 'Esc — skip the tutorial', { ...FONT, fontSize: '7px', color: '#b3a686' })
      .setOrigin(0.5);
    c.add([bg, tag, heading, body, next, escHint]);
    c.setScale(0.9).setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, scale: 1, duration: 180, ease: 'Back.Out' });
    this.tutBanner = c;
  }

  private clearTutorialCard(): void {
    const c = this.tutBanner;
    if (!c) return;
    this.tutBanner = undefined;
    this.tweens.add({ targets: c, alpha: 0, scale: 0.92, duration: 140, onComplete: () => c.destroy() });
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

  /** True while a shipyard purchase is waiting to be placed — the shop must not close. */
  get shipyardLocked(): boolean {
    return !!this.boatBuying;
  }

  private openShop(name: string): void {
    this.closeShop();
    this.shopView = 'main';
    this.boatSel = null;
    this.boatBuying = null;
    this.boatTool = 'move';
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

  private switchShopView(view: 'main' | 'boat' | 'armor'): void {
    this.shopView = view;
    this.boatSel = null;
    this.boatBuying = null;
    this.boatTool = 'move';
    this.game_.sfx('click');
    this.refreshShop();
  }

  private buildShopContents(panel: Phaser.GameObjects.Container, name: string): void {
    const W = 460;
    const H = 250;
    const bg = this.add
      .rectangle(0, 0, W, H, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.97)
      .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(C.outline).color);
    panel.add(bg);
    const title =
      this.shopView === 'boat'
        ? `${name.toUpperCase()}'S SHIPYARD — UPGRADE BOAT`
        : this.shopView === 'armor'
          ? `${name.toUpperCase()}'S OUTFITTING — UPGRADE ARMOR`
          : `${name.toUpperCase()}'S RIVERSIDE GOODS`;
    panel.add(this.add.text(0, -H / 2 + 10, title, { ...FONT, fontSize: '10px', color: PAPER }).setOrigin(0.5));
    panel.add(
      this.add
        .text(0, -H / 2 + 22, this.game_.trader.greeting(), { ...FONT, fontSize: '7px', color: '#b3a686' })
        .setOrigin(0.5)
    );
    // A standing recommendation from the merchant, when he has one.
    if (this.shopView === 'main' && this.game_.traderTip) {
      panel.add(
        this.add
          .text(0, H / 2 - 25, `※ ${this.game_.traderTip}`, { ...FONT, fontSize: '7px', color: '#e8bf5e' })
          .setOrigin(0.5)
      );
    }
    if (this.shopView !== 'main' && !this.boatBuying) {
      const back = this.add
        .text(-W / 2 + 12, -H / 2 + 9, '< BACK', {
          ...FONT,
          fontSize: '9px',
          color: '#e8bf5e'
        })
        .setInteractive({ useHandCursor: true });
      back.on('pointerdown', () => this.switchShopView('main'));
      panel.add(back);
    }

    if (this.shopView === 'boat') this.buildBoatView(panel, W, H);
    else if (this.shopView === 'armor') this.buildArmorView(panel, W, H);
    else this.buildMainView(panel, W, H);

    // Coins + close, shared across views.
    panel.add(
      this.add
        .text(0, H / 2 - 12, `coins: ${this.game_.coins}`, { ...FONT, fontSize: '8px', color: '#e8bf5e' })
        .setOrigin(0.5)
    );
    const locked = !!this.boatBuying;
    const close = this.add
      .text(W / 2 - 12, -H / 2 + 10, 'X', {
        ...FONT,
        fontSize: '10px',
        color: locked ? '#777' : PAPER,
        backgroundColor: locked ? '#4a3a2a' : '#a83a2e',
        padding: { x: 3, y: 1 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: !locked });
    close.on('pointerdown', () => {
      if (this.boatBuying) {
        this.game_.sfx('invalid');
        eventBus.emit(GameEvent.Toast, { text: `Choose a green plank for the ${this.boatBuying.label} first` });
        return;
      }
      this.game_.closeTrader();
    });
    panel.add(close);
  }

  /**
   * A price is the button: green parentheses when you can pay for it, greyed
   * when you cannot. Nothing says "[buy]" anywhere in the shop.
   */
  private priceTag(x: number, y: number, price: number, affordable: boolean, override?: string): Phaser.GameObjects.Text {
    const label = override ?? `(${price}c)`;
    const t = this.add
      .text(x, y, label, {
        ...FONT,
        fontSize: '8px',
        color: override ? '#e8bf5e' : affordable ? '#5ad24a' : '#41603c'
      })
      .setInteractive({ useHandCursor: affordable });
    if (affordable && !override) {
      t.on('pointerover', () => t.setStyle({ color: '#90ff70' }));
      t.on('pointerout', () => t.setStyle({ color: '#5ad24a' }));
    }
    return t;
  }

  /** Main counter: consumables, weapons, ammo, selling, crafting, menus. */
  private buildMainView(panel: Phaser.GameObjects.Container, W: number, H: number): void {
    const ROW = 13;
    const inv = this.game_.inventory;
    const coins = this.game_.coins;

    // BUY: single column of goods.
    panel.add(this.add.text(-W / 2 + 12, -H / 2 + 36, 'BUY', { ...FONT, fontSize: '8px', color: '#90ff70' }));
    this.game_.trader.stock.forEach((s, i) => {
      const y = -H / 2 + 48 + i * ROW;
      panel.add(this.add.image(-W / 2 + 18, y, s.icon).setScale(0.9));
      panel.add(this.add.text(-W / 2 + 28, y - 4, s.label, { ...FONT, fontSize: '7px', color: PAPER }));
      const canBuy = coins >= s.price;
      const btn = this.priceTag(-W / 2 + 124, y - 5, s.price, canBuy);
      btn.on('pointerdown', () => {
        if (canBuy) eventBus.emit(GameEvent.TradeAction, { kind: 'buy', stockKey: s.key });
      });
      panel.add(btn);
    });

    // The two upgrade parlors.
    const mkDoor = (y: number, label: string, color: string, view: 'boat' | 'armor') => {
      const door = this.add
        .text(W / 2 - 100, y, label, {
          ...FONT,
          fontSize: '9px',
          color: '#241c12',
          backgroundColor: color,
          padding: { x: 8, y: 4 }
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      door.on('pointerdown', () => this.switchShopView(view));
      panel.add(door);
    };
    mkDoor(-H / 2 + 44, '⚓ UPGRADE BOAT', '#7fa3b0', 'boat');
    mkDoor(-H / 2 + 68, '🛡 UPGRADE ARMOR', '#c9942e', 'armor');

    // SELL column (middle)
    const SELL_X = -W / 2 + 160;
    panel.add(this.add.text(SELL_X, -H / 2 + 36, 'SELL', { ...FONT, fontSize: '8px', color: '#e8bf5e' }));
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
      panel.add(
        this.add.text(-W / 2 + 12, y - 4, `${recipe.name} — ${needs}`, {
          ...FONT,
          fontSize: '7px',
          color: PAPER
        })
      );
      const btn = this.priceTag(-W / 2 + 168, y - 5, recipe.coinCost, haveAll);
      btn.on('pointerdown', () => {
        if (haveAll) eventBus.emit(GameEvent.TradeAction, { kind: 'craft', recipeId: recipe.id });
      });
      panel.add(btn);
    });
  }

  /** Upgrade Boat: a live shipyard grid — place, move, patch, and buy fittings. */
  private buildBoatView(panel: Phaser.GameObjects.Container, W: number, H: number): void {
    const gs = this.game_;
    const grid = gs.raft.grid;
    const b = grid.bounds();
    const cols = b.maxX - b.minX + 3;
    const rows = b.maxY - b.minY + 3;
    const cell = Math.max(12, Math.min(22, Math.floor(280 / cols), Math.floor(150 / rows)));
    const gridW = cols * cell;
    const gridH = rows * cell;
    const ox = -W / 2 + 24 + Math.max(0, (300 - gridW) / 2);
    const oy = -H / 2 + 44 + Math.max(0, (156 - gridH) / 2);

    // Every cell a click would succeed on right now glows green.
    const wood = gs.inventory.countOf('wood');
    const selInst =
      this.boatSel?.kind === 'structure' ? gs.raft.structures.at(`${this.boatSel.gx},${this.boatSel.gy}`) : null;
    const isTarget = (gx: number, gy: number): boolean => {
      const tile = grid.get(gx, gy);
      const inst = gs.raft.structures.at(`${gx},${gy}`);
      if (this.boatBuying) return !!tile && !inst && gs.raft.canPlaceStructureAt(this.boatBuying.defId, gx, gy);
      if (this.boatSel) {
        if (this.boatSel.gx === gx && this.boatSel.gy === gy) return false;
        if (this.boatSel.kind === 'structure')
          return !!selInst && gs.raft.canPlaceStructureAt(selInst.def.id, gx, gy);
        return !tile && gs.editorCanMovePlankTo(this.boatSel.gx, this.boatSel.gy, gx, gy);
      }
      if (this.boatTool === 'repair')
        return (
          !!tile &&
          tile.health < tile.maxHealth &&
          wood >= RaftConfig.repairWoodCost &&
          gs.coins >= RaftConfig.repairCoinCost
        );
      if (this.boatTool === 'reinforce')
        return (
          !!tile && tile.level < 1 && wood >= RaftConfig.upgradeWoodCost && gs.coins >= RaftConfig.upgradeCoinCost
        );
      return !tile && gs.raft.canPlaceAt(gx, gy, wood >= RaftConfig.woodPerTile);
    };

    for (let gx = b.minX - 1; gx <= b.maxX + 1; gx++) {
      for (let gy = b.minY - 1; gy <= b.maxY + 1; gy++) {
        const px = ox + (gx - b.minX + 1) * cell + cell / 2;
        const py = oy + (gy - b.minY + 1) * cell + cell / 2;
        const tile = grid.get(gx, gy);
        const key = `${gx},${gy}`;
        const inst = gs.raft.structures.at(key);
        const selected = this.boatSel && this.boatSel.gx === gx && this.boatSel.gy === gy;
        const target = isTarget(gx, gy);
        // Cell backing (water or plank)
        const backing = this.add
          .rectangle(px, py, cell - 1, cell - 1, tile ? 0x000000 : 0x1b3a50, tile ? 0 : 0.55)
          .setStrokeStyle(1, selected ? 0xe8bf5e : 0x241c12, selected ? 1 : 0.5)
          .setInteractive({ useHandCursor: true });
        backing.on('pointerdown', () => this.onBoatCellClick(gx, gy));
        panel.add(backing);
        if (tile) {
          const frame = tile.health / tile.maxHealth > 0.75 ? 0 : tile.health / tile.maxHealth > 0.5 ? 1 : tile.health / tile.maxHealth > 0.25 ? 2 : 3;
          const img = this.add
            .image(px, py, tile.level >= 1 ? 'raft-tile-strong' : 'raft-tile', frame)
            .setDisplaySize(cell - 2, cell - 2);
          panel.add(img);
          if (inst) {
            const s = this.add.image(px, py, inst.def.sprite);
            const scale = Math.min((cell - 4) / s.width, (cell - 4) / s.height);
            s.setScale(scale);
            panel.add(s);
          }
          if (selected) {
            panel.add(this.add.rectangle(px, py, cell - 1, cell - 1).setStrokeStyle(2, 0xe8bf5e, 1));
          }
          // Re-add a click layer above the art.
          const hit = this.add.rectangle(px, py, cell - 1, cell - 1, 0, 0).setInteractive({ useHandCursor: true });
          hit.on('pointerdown', () => this.onBoatCellClick(gx, gy));
          panel.add(hit);
        }
        if (target) {
          panel.add(
            this.add
              .rectangle(px, py, cell - 1, cell - 1, 0x50c040, tile ? 0.22 : 0.3)
              .setStrokeStyle(1, 0x90ff70, 0.95)
          );
        }
      }
    }

    // Hull jobs. With neither selected, clicks lay and move planks.
    if (!this.boatBuying && !this.boatSel) {
      const tools: Array<{ label: string; tool: 'repair' | 'reinforce' }> = [
        { label: `PATCH PLANK (${RaftConfig.repairWoodCost}w ${RaftConfig.repairCoinCost}c)`, tool: 'repair' },
        { label: `PLATE PLANK (${RaftConfig.upgradeWoodCost}w ${RaftConfig.upgradeCoinCost}c)`, tool: 'reinforce' }
      ];
      tools.forEach((t, i) => {
        const on = this.boatTool === t.tool;
        const btn = this.add
          .text(-W / 2 + 24 + i * 132, H / 2 - 40, t.label, {
            ...FONT,
            fontSize: '7px',
            color: on ? '#241c12' : PAPER,
            backgroundColor: on ? '#90ff70' : '#4a3a2a',
            padding: { x: 4, y: 2 }
          })
          .setInteractive({ useHandCursor: true });
        // Clicking the active tool puts it away, back to laying planks.
        btn.on('pointerdown', () => {
          this.boatTool = on ? 'move' : t.tool;
          gs.sfx('click');
          this.refreshShop();
        });
        panel.add(btn);
      });
    }

    // Stores on hand, stated plainly — every job here is priced in both.
    const stores = this.add
      .text(-W / 2 + 24, -H / 2 + 38, `WOOD ${wood}    COINS ${gs.coins}`, {
        ...FONT,
        fontSize: '9px',
        color: '#e8bf5e',
        backgroundColor: '#3b2f1e',
        padding: { x: 6, y: 3 }
      });
    panel.add(stores);

    // Fittings for sale, right column.
    const SHOP_X = W / 2 - 138;
    panel.add(this.add.text(SHOP_X, -H / 2 + 36, 'FITTINGS', { ...FONT, fontSize: '8px', color: '#90ff70' }));
    BOAT_STOCK.forEach((s, i) => {
      const y = -H / 2 + 50 + i * 15;
      panel.add(this.add.image(SHOP_X + 6, y, s.icon).setScale(0.9));
      const pending = this.boatBuying?.defId === s.structureId;
      panel.add(
        this.add.text(SHOP_X + 16, y - 4, s.label, {
          ...FONT,
          fontSize: '7px',
          color: pending ? '#e8bf5e' : PAPER
        })
      );
      const canBuy = gs.coins >= s.price && !this.boatBuying;
      const btn = this.priceTag(SHOP_X + 104, y - 5, s.price, canBuy, pending ? 'place it!' : undefined);
      btn.on('pointerdown', () => {
        if (this.boatBuying) return; // finish placing first
        if (!canBuy) return;
        if (!gs.raft.grid.all().some((t) => gs.raft.canPlaceStructureAt(s.structureId, t.x, t.y))) {
          gs.sfx('invalid');
          eventBus.emit(GameEvent.Toast, {
            text:
              s.structureId === 'sailRig'
                ? 'A sail needs a mast to hang from — raise one first'
                : 'No open plank for it — lay one first'
          });
          return;
        }
        this.boatSel = null;
        this.boatTool = 'move';
        this.boatBuying = { defId: s.structureId, label: s.label, price: s.price };
        this.refreshShop();
      });
      panel.add(btn);
    });

    // Status line: what a click will do right now.
    const hint = this.boatBuying
      ? `Click a green plank to fit the ${this.boatBuying.label}`
      : this.boatSel
        ? this.boatSel.kind === 'structure'
          ? 'Click a green plank to move it there (click again to put down)'
          : 'Click green water beside the ship to re-lay the plank'
        : this.boatTool === 'repair'
          ? `Click a damaged plank to patch it — ${RaftConfig.repairWoodCost}w + ${RaftConfig.repairCoinCost}c each (you have ${wood}w, ${gs.coins}c)`
          : this.boatTool === 'reinforce'
            ? `Click a plank to plate it — ${RaftConfig.upgradeWoodCost}w + ${RaftConfig.upgradeCoinCost}c each, one at a time (you have ${wood}w, ${gs.coins}c)`
            : `Click green water to lay a plank (${RaftConfig.woodPerTile} wood, have ${wood}) · click a fitting or plank to pick it up`;
    panel.add(
      this.add.text(0, H / 2 - 26, hint, { ...FONT, fontSize: '7px', color: '#e8bf5e' }).setOrigin(0.5)
    );
  }

  private onBoatCellClick(gx: number, gy: number): void {
    const gs = this.game_;
    const key = `${gx},${gy}`;
    if (this.boatBuying) {
      if (gs.purchaseStructureAt(this.boatBuying.defId, this.boatBuying.label, this.boatBuying.price, gx, gy)) {
        this.boatBuying = null;
      }
      this.refreshShop();
      return;
    }
    if (this.boatSel) {
      const sel = this.boatSel;
      if (sel.gx === gx && sel.gy === gy) {
        this.boatSel = null; // put it back down
      } else if (sel.kind === 'structure') {
        if (gs.editorMoveStructure(`${sel.gx},${sel.gy}`, key)) this.boatSel = null;
      } else {
        if (gs.editorMovePlank(sel.gx, sel.gy, gx, gy)) this.boatSel = null;
      }
      this.refreshShop();
      return;
    }
    if (this.boatTool === 'repair') {
      gs.editorRepairPlank(gx, gy);
      this.refreshShop();
      return;
    }
    if (this.boatTool === 'reinforce') {
      gs.editorReinforcePlank(gx, gy);
      this.refreshShop();
      return;
    }
    if (gs.raft.structures.at(key)) {
      this.boatSel = { kind: 'structure', gx, gy };
    } else if (gs.raft.grid.has(gx, gy)) {
      this.boatSel = { kind: 'plank', gx, gy };
    } else {
      gs.editorPlacePlank(gx, gy);
    }
    this.refreshShop();
  }

  /** Upgrade Armor: the fitting room, with the explorer modeling the gear. */
  private buildArmorView(panel: Phaser.GameObjects.Container, W: number, H: number): void {
    const gs = this.game_;
    // The model: your current look, big.
    panel.add(
      this.add
        .rectangle(-W / 2 + 70, 8, 96, 130, Phaser.Display.Color.HexStringToColor(C.uiWoodLight).color, 0.4)
        .setStrokeStyle(1, Phaser.Display.Color.HexStringToColor(C.outline).color)
    );
    panel.add(this.add.image(-W / 2 + 70, 0, `player-down${gs.playerLookSuffix}`, 0).setScale(5));
    panel.add(
      this.add.text(-W / 2 + 70, 62, 'the explorer', { ...FONT, fontSize: '7px', color: '#b3a686' }).setOrigin(0.5)
    );

    const slots: Array<{ slot: 'hat' | 'shirt' | 'shoes'; icon: string; effect: string }> = [
      { slot: 'hat', icon: 'armor-hat', effect: '+1 max health / level' },
      { slot: 'shirt', icon: 'armor-shirt', effect: '-10% damage taken / level' },
      { slot: 'shoes', icon: 'armor-shoes', effect: '+8% move speed / level' }
    ];
    slots.forEach(({ slot, icon, effect }, i) => {
      const y = -H / 2 + 64 + i * 46;
      const X = -W / 2 + 160;
      const lvl = gs.armor[slot];
      const look = ArmorConfig.looks[slot][lvl];
      panel.add(this.add.image(X + 8, y, icon));
      panel.add(
        this.add.text(X + 22, y - 12, `${slot.toUpperCase()} — ${look.name}`, { ...FONT, fontSize: '8px', color: PAPER })
      );
      // Level pips
      for (let p = 0; p < ArmorConfig.maxLevel; p++) {
        panel.add(
          this.add
            .rectangle(X + 26 + p * 12, y + 2, 9, 5, p < lvl ? 0xc9942e : 0x241c12, 1)
            .setStrokeStyle(1, 0x241c12)
        );
      }
      panel.add(this.add.text(X + 22, y + 9, effect, { ...FONT, fontSize: '7px', color: '#b3a686' }));
      const maxed = lvl >= ArmorConfig.maxLevel;
      const price = maxed ? 0 : gs.armorPrice(slot);
      const next = maxed ? null : ArmorConfig.looks[slot][lvl + 1];
      const canBuy = !maxed && gs.coins >= price;
      if (maxed) {
        panel.add(
          this.add.text(W / 2 - 32, y - 2, 'finest made', { ...FONT, fontSize: '8px', color: '#666' }).setOrigin(1, 0.5)
        );
      } else {
        panel.add(
          this.add
            .text(W / 2 - 74, y - 2, next!.name, { ...FONT, fontSize: '8px', color: PAPER })
            .setOrigin(1, 0.5)
        );
        const btn = this.priceTag(W / 2 - 70, y - 6, price, canBuy);
        btn.on('pointerdown', () => {
          if (canBuy) gs.buyArmor(slot);
        });
        panel.add(btn);
      }
    });
  }

  private closeShop(): void {
    this.shopPanel?.destroy();
    this.shopPanel = undefined;
  }

  // ------------------------------------------------------------ dev panel

  /** True while the dev workbench is open (it holds the world still). */
  get devPanelOpen(): boolean {
    return !!this.devPanel;
  }

  /** Shuts the dev workbench and lets the river run again. */
  closeDevPanel(): void {
    if (!this.devPanel) return;
    this.devPanel.destroy();
    this.devPanel = undefined;
    this.game_.setDevPaused(false);
  }

  private toggleDevPanel(): void {
    if (!this.game_.devMode) return;
    if (this.devPanel) {
      this.closeDevPanel();
      return;
    }
    // The workbench holds the world still, the way the shop does.
    this.game_.setDevPaused(true);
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
          this.closeDevPanel();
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
