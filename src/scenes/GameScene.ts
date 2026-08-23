import Phaser from 'phaser';
import { DEBUG_KEY, GAME_HEIGHT, GAME_WIDTH, TILE } from '../config/GameConfig';
import {
  ArmorConfig,
  BossConfig,
  BountyConfig,
  DayNightConfig,
  DeckGunConfig,
  DifficultyConfig,
  DifficultyMults,
  DropConfig,
  DynamiteConfig,
  EnemyConfig,
  MilestoneConfig,
  NightSurvivalConfig,
  OreConfig,
  PlayerConfig,
  RaftConfig,
  RockConfig,
  StartingLoadout,
  TraderConfig,
  TreeConfig,
  WeatherConfig,
  WorldGenConfig
} from '../config/BalanceConfig';
import { Rng } from '../core/Rng';
import { eventBus, GameEvent, resetEventBus } from '../core/EventBus';
import { RiverChunkManager } from '../world/RiverChunkManager';
import { DayNightSystem } from '../world/DayNightSystem';
import { RaftManager } from '../raft/RaftManager';
import { Player } from '../entities/Player';
import { InventoryManager } from '../systems/InventoryManager';
import { InventoryPiles } from '../systems/InventoryPiles';
import { CombatSystem } from '../systems/CombatSystem';
import { ProjectileManager } from '../entities/ProjectileManager';
import { PickupManager, Pickup } from '../entities/PickupManager';
import { EnemyDirector } from '../entities/enemies/EnemyDirector';
import type { EnemyContext } from '../entities/enemies/EnemyBase';
import { Piranha } from '../entities/enemies/Piranha';
import { LochNess } from '../entities/enemies/LochNess';
import { TraderSystem } from '../systems/TraderSystem';
import { SaveManager, SavedGame, SAVE_VERSION } from '../systems/SaveManager';
import { TutorialSystem } from '../systems/TutorialSystem';
import { Trade, armorUpgradePrice } from '../systems/TradeLogic';
import { RecipeRegistry, canCraft, craft } from '../items/RecipeRegistry';
import { ItemRegistry } from '../items/ItemRegistry';
import { AudioManager } from '../audio/AudioManager';
import { MusicManager } from '../audio/MusicManager';
import { C, hexInt } from '../gfx/Palette';
import { generatePlayerSet } from '../gfx/TextureFactory';

export interface RunStats {
  enemiesKilled: number;
  tilesBuilt: number;
  itemsCollected: number;
  day: number;
  miles: number;
  cause: string;
}

export class GameScene extends Phaser.Scene {
  // Systems
  river!: RiverChunkManager;
  dayNight!: DayNightSystem;
  raft!: RaftManager;
  player!: Player;
  inventory!: InventoryManager;
  piles!: InventoryPiles;
  combat!: CombatSystem;
  projectiles!: ProjectileManager;
  pickups!: PickupManager;
  enemies!: EnemyDirector;
  trader!: TraderSystem;
  tutorial!: TutorialSystem;
  rng!: Rng;
  coins = 0;

  // World visuals
  private water!: Phaser.GameObjects.TileSprite;
  /** Darkness layer with lantern light erased out of it each frame. */
  private nightRT!: Phaser.GameObjects.RenderTexture;
  private leafTimer = 0;
  private rainEmitter?: Phaser.GameObjects.Particles.ParticleEmitter;

  // Input
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  buildMode = false;
  /**
   * A just-bought (or dev-spawned) structure awaiting its deck spot. The
   * world stays frozen and the player must click a plank to set it down;
   * shop purchases reopen the shop afterwards.
   */
  placingStructure: { defId: string; label: string; reopenShop: boolean } | null = null;
  private buildPreview!: Phaser.GameObjects.Rectangle;
  /** Action loadout: 0 = hand weapon, 1 = projectile, 2 = food. */
  actionSlot: 0 | 1 | 2 = 0;
  /** Which entry each slot's cycle is resting on. */
  meleeIndex = 0;
  rangedIndex = 0;
  /** Lit dynamite bobbing in the water. */
  private dynamites: Array<{ sprite: Phaser.GameObjects.Image; fuse: number; dead: boolean }> = [];

  // State
  worldTimeScale = 1;
  /** True while the player mans the steering wheel (E to engage/release). */
  atWheel = false;
  /** The dev workbench is open; the world waits. */
  private devPaused = false;
  /** Difficulty multipliers chosen at the menu (easy halves the pain). */
  difficulty: DifficultyMults = DifficultyConfig.hard;
  /** Developer mode (toggled in menu settings; F3 opens the dev panel). */
  devMode = false;
  /** Endless mode: no fountain, the nights just keep climbing. */
  endless = false;
  /** Mile-100 boss fight state. */
  bossState: 'none' | 'active' | 'won' = 'none';
  boss: LochNess | null = null;
  private enemyCtx!: EnemyContext;
  private bossAddsTimer = 0;
  private lakeStartX = Number.POSITIVE_INFINITY;
  private gameEnded = false;
  private itemsCollected = 0;
  private pickupSpawnTimer = 0;
  private prompt = '';
  private lastHp = Infinity;
  private startXWorld = 120;
  private nextMileAt = 0;
  private raining = false;
  private rainIn = -1;
  private rainLeft = 0;
  /** Personal armor levels (hat/shirt/shoes, 0..3). */
  armor = { hat: 0, shirt: 0, shoes: 0 };
  /** A merchant's standing recommendation, shown atop the shop ('' = none). */
  traderTip = '';
  private metATrader = false;
  /** Ore shimmers beside rocks, revealed by lantern light. */
  private ores: Array<{
    x: number;
    y: number;
    type: 'copper' | 'silver' | 'gold';
    revealed: boolean;
    sprite: Phaser.GameObjects.Sprite;
    dead: boolean;
  }> = [];

  // Debug
  debugVisible = false;
  private debugText!: Phaser.GameObjects.Text;
  private debugGfx!: Phaser.GameObjects.Graphics;

  constructor() {
    super('Game');
  }

  create(): void {
    resetEventBus();
    this.gameEnded = false;
    this.worldTimeScale = 1;
    this.buildMode = false;
    this.itemsCollected = 0;
    this.coins = StartingLoadout.coins;

    const seed = this.registry.get('seed') as number;
    this.difficulty = DifficultyConfig[(this.registry.get('difficulty') as 'easy' | 'hard') ?? 'hard'];
    this.devMode = (this.registry.get('devMode') as boolean) ?? false;
    this.endless = (this.registry.get('endless') as boolean) ?? false;
    this.bossState = 'none';
    this.boss = null;
    this.rng = new Rng(seed ^ 0xabcdef);
    // Adventure mode: the river opens into the Guardian's lake at mile 100.
    this.lakeStartX = this.endless
      ? Number.POSITIVE_INFINITY
      : this.startXWorld + BossConfig.mile * MilestoneConfig.pxPerMile;
    this.river = new RiverChunkManager(this, seed, this.lakeStartX);
    // Ore sometimes shimmers beside the dangerous rocks.
    this.river.onRockSpawned = (x, y) => this.maybeSeedOre(x, y);
    this.dayNight = new DayNightSystem();
    this.raining = false;
    this.rainIn = -1;
    this.rainEmitter = undefined;
    this.armor = { hat: 0, shirt: 0, shoes: 0 };
    this.ores = [];
    this.nextMileAt = this.startXWorld + MilestoneConfig.pxPerMile;
    this.scheduleRain();

    // Animated water base layer (screen-locked, tile-scrolled).
    this.water = this.add
      .tileSprite(0, 0, GAME_WIDTH + 32, GAME_HEIGHT, 'water')
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(0);
    this.time.addEvent({
      delay: 220,
      loop: true,
      callback: () => {
        const frame = (Math.floor(this.time.now / 220) % 4).toString();
        this.water.setFrame(frame);
      }
    });

    // Raft + player (every ship starts with its steering wheel)
    const startX = 120;
    this.raft = new RaftManager(this, this.river, startX, GAME_HEIGHT / 2 - TILE);
    this.raft.rebuildSprites();
    const spawn = this.raft.cellCenter(0, 1);
    this.player = new Player(this, this.raft, this.river, spawn.x, spawn.y);
    this.atWheel = false;

    // Inventory
    this.inventory = new InventoryManager(this.raft.grid.count);
    this.inventory.add('wood', StartingLoadout.wood);
    this.inventory.add('food', StartingLoadout.food);
    this.inventory.onChanged = () => this.onInventoryChanged();
    this.piles = new InventoryPiles(this.raft, this.inventory);

    this.pickups = new PickupManager(this, this.river);

    // Enemies
    const ctx: EnemyContext = {
      scene: this,
      player: this.player,
      raft: this.raft,
      river: this.river,
      onEnemyHitPlayer: (dmg, x, y) => this.damageNumber(x, y, dmg, '#d85a4a'),
      onEnemyHitTile: (dmg, gx, gy) => {
        const scaled = Math.max(1, Math.round(dmg * this.difficulty.tileDamage));
        this.raft.damageCell(gx, gy, scaled);
        const c = this.raft.cellCenter(gx, gy);
        this.woodParticles(c.x, c.y, 4);
        this.damageNumber(c.x, c.y, scaled, '#e8bf5e');
        this.sfx('wood-crack');
      },
      onBoatShaken: (x, y) => this.onBoatShaken(x, y),
      onBossDowned: (e) => {
        this.cameras.main.flash(160, 255, 220, 140);
        eventBus.emit(GameEvent.Toast, { text: 'The Guardian is down — dynamite in its jaws, NOW!' });
        this.pickupText(e.x, e.y - 20, 'JAWS OPEN');
      },
      traderPos: () => (this.trader.stand ? { x: this.trader.stand.x, y: this.trader.stand.y } : null),
      onEnemyDied: (e) => {
        // Felled wildlife leaves meat behind.
        if (e.kind === 'fish') this.pickups.spawn('food', e.x, e.y, EnemyConfig.fish.foodDrop);
        if (e.kind === 'boar') this.pickups.spawn('food', e.x, e.y, EnemyConfig.boar.foodDrop);
        // Bounty: the night pays for the guns that fight it.
        const bounty = (BountyConfig.coins[e.kind] ?? 0) + (e.tiered ? BountyConfig.tierBonus : 0);
        if (bounty > 0) {
          this.coins += bounty;
          eventBus.emit(GameEvent.CoinsChanged, { coins: this.coins });
          this.pickupText(e.x, e.y - 8, `+${bounty}c`);
          this.sfx('coin');
        }
        // The Guardian's fall ends the expedition in glory.
        if (e.kind === 'lochness') this.onBossDefeated(e.x, e.y);
        // Random loot on top of the coins.
        const drop = DropConfig[e.kind];
        if (drop && this.rng.chance(drop.chance)) {
          let roll = this.rng.next() * drop.table.reduce((s, t) => s + t.weight, 0);
          for (const t of drop.table) {
            roll -= t.weight;
            if (roll <= 0) {
              this.pickups.spawn(t.itemId, e.x + this.rng.range(-4, 4), e.y + this.rng.range(-4, 4), t.qty);
              break;
            }
          }
        }
      },
      sfx: (n) => this.sfx(n),
      shake: (i) => this.cameras.main.shake(180, i)
    };
    this.enemyCtx = ctx;
    this.enemies = new EnemyDirector(ctx, new Rng(seed ^ 0x5eed));
    this.enemies.countMult = this.difficulty.enemyCount;
    this.enemies.endless = this.endless;
    this.player.damageTakenMult = this.difficulty.playerDamage;

    this.projectiles = new ProjectileManager(this, this.enemies, {
      onHitEnemy: (e, dmg, x, y) => this.damageNumber(x, y, dmg, '#ffffff'),
      onLanded: (x, y, recoverAs, bait) => {
        if (recoverAs) this.pickups.spawn(recoverAs, x, y, 1);
        if (bait) {
          this.pickups.spawn('food', x, y, 1, { bait: true });
          this.redirectPiranhasToBait(x, y);
        }
        if (this.river.isWater(x, y)) this.splash(x, y);
      }
    });

    this.combat = new CombatSystem(this.player, this.inventory, this.projectiles, this.enemies, {
      sfx: (n) => this.sfx(n),
      onMeleeSwing: (x, y, angle) => {
        const fx = this.add.image(x, y, 'fx-swing').setDepth(6.4).setRotation(angle);
        this.tweens.add({
          targets: fx,
          alpha: 0,
          rotation: angle + 0.7,
          duration: 160,
          onComplete: () => fx.destroy()
        });
      },
      onEnemyHit: (e, dmg) => this.damageNumber(e.x, e.y - 6, dmg, '#ffffff'),
      onMeleeChop: (x, y, angle, stats) => this.chopSwing(x, y, angle, stats),
      onDeployDynamite: (ax, ay) => this.deployDynamite(ax, ay),
      toast: (t) => eventBus.emit(GameEvent.Toast, { text: t })
    });
    this.combat.hatchetDurability = this.difficulty.hatchetDurability;
    this.actionSlot = 0;
    this.meleeIndex = 0;
    this.rangedIndex = 0;
    this.dynamites = [];

    this.trader = new TraderSystem(this, this.river, new Rng(seed ^ 0x7ade));
    // Only easy voyages are taught, and never a resumed one — anybody
    // continuing a run has already had the lessons.
    const wantsTips = this.registry.get('tutorial') !== false;
    const teachable = wantsTips && this.difficulty === DifficultyConfig.easy && !this.endless;
    this.tutorial = new TutorialSystem(this, teachable);

    // Raft callbacks
    this.raft.onChanged = () => this.onRaftChanged();
    this.raft.onTilesLost = (ev) => this.onTilesLost(ev);

    // Night darkness layer (below UI, above world). Lantern light is erased
    // out of it every frame, punching warm holes in the dark.
    this.nightRT = this.add
      .renderTexture(0, 0, GAME_WIDTH, GAME_HEIGHT)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(20);

    // Build preview
    this.buildPreview = this.add
      .rectangle(0, 0, TILE, TILE, 0x00ff00, 0.3)
      .setOrigin(0)
      .setVisible(false)
      .setDepth(7)
      .setStrokeStyle(1, 0xffffff, 0.6);

    // Continue a saved voyage? (CONTINUE on the menu sets this flag.)
    if (this.registry.get('loadSave') === true) {
      this.registry.set('loadSave', false);
      const resume = SaveManager.load();
      if (resume) {
        this.restoreFromSave(resume);
        this.tutorial.enabled = false; // a resumed captain needs no lessons
      }
    }

    this.setupInput();
    this.setupDayNight();

    // Camera: manual horizontal scroll; world is one screen tall.
    this.cameras.main.setScroll(this.raftCenterX() - GAME_WIDTH * 0.45, 0);

    eventBus.on(GameEvent.PlayerDied, ({ cause }: { cause: string }) => {
      this.lastDeathCause = cause;
    });
    // A solid hit knocks the helmsman off the wheel.
    this.lastHp = this.player.health;
    eventBus.on(GameEvent.PlayerHealthChanged, ({ health }: { health: number }) => {
      if (health < this.lastHp) this.atWheel = false;
      this.lastHp = health;
    });

    // Debug overlay
    this.debugGfx = this.add.graphics().setDepth(30).setVisible(false);
    this.debugText = this.add
      .text(4, 42, '', { fontFamily: 'monospace', fontSize: '8px', color: '#7CFC00' })
      .setScrollFactor(0)
      .setDepth(31)
      .setVisible(false);

    // UI overlay scene runs alongside.
    this.scene.launch('UI');

    // First day setup
    this.trader.spawnForDay(this.dayNight.day, this.cameras.main.scrollX);
    this.seedInitialPickups();
    // (No river ambience — rain hisses only while it rains.)
    MusicManager.init(this);
    MusicManager.play('day');
    this.onRaftChanged();
    this.onInventoryChanged();
    eventBus.emit(GameEvent.PlayerHealthChanged, { health: this.player.health, max: this.player.maxHealth });
    eventBus.emit(GameEvent.CoinsChanged, { coins: this.coins });
  }

  // ------------------------------------------------------------ input

  private setupInput(): void {
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,E,B,Q,M,TAB,SHIFT,ONE,TWO,THREE,FOUR,FIVE,SIX,SEVEN,EIGHT,NINE,ZERO') as Record<
      string,
      Phaser.Input.Keyboard.Key
    >;

    kb.on('keydown-ESC', () => {
      // Esc closes the dev workbench first, if it is open.
      const ui = this.scene.get('UI') as { devPanelOpen?: boolean; closeDevPanel?: () => void } | null;
      if (ui?.devPanelOpen) {
        ui.closeDevPanel?.();
        return;
      }
      // Esc during a lesson dismisses the whole course.
      if (this.tutorial.showing) {
        this.tutorial.skipAll();
        eventBus.emit(GameEvent.Toast, { text: 'Tutorial skipped' });
        return;
      }
      if (this.placingStructure) {
        // The purchase is committed — it has to go somewhere.
        eventBus.emit(GameEvent.Toast, { text: `Choose a plank for the ${this.placingStructure.label} first` });
        this.sfx('invalid');
      } else if (this.trader.open) {
        const ui = this.scene.get('UI') as { shipyardLocked?: boolean } | null;
        if (ui?.shipyardLocked) {
          eventBus.emit(GameEvent.Toast, { text: 'Place your new fitting first' });
          this.sfx('invalid');
        } else {
          this.closeTrader();
        }
      } else if (this.buildMode) {
        this.setBuildMode(false);
      } else if (!this.gameEnded) {
        this.scene.launch('Pause');
        this.scene.pause();
        this.scene.pause('UI');
      }
    });
    kb.on('keydown-B', () => {
      if (this.trader.open || this.placingStructure) return;
      this.setBuildMode(!this.buildMode);
    });
    kb.on('keydown-Q', () => this.selectActionSlot(0));
    kb.on('keydown-TAB', (ev: KeyboardEvent) => {
      ev.preventDefault?.();
      this.selectActionSlot(0);
    });
    kb.on('keydown-M', () => {
      const muted = AudioManager.instance.toggleMute();
      eventBus.emit(GameEvent.Toast, { text: muted ? 'Audio muted' : 'Audio on' });
    });
    kb.on(`keydown-${DEBUG_KEY}`, () => this.toggleDebug());
    kb.on('keydown-E', () => this.interact());
    kb.on('keydown-F', () => this.eatFood());
    kb.on('keydown-SPACE', (ev: KeyboardEvent) => {
      ev.preventDefault?.();
      this.fireDeckGuns();
    });

    // Three action slots: 1 = oar, 2 = weapon (press again to cycle), 3 = food.
    kb.on('keydown-ONE', () => this.selectActionSlot(0));
    kb.on('keydown-TWO', () => this.selectActionSlot(1));
    kb.on('keydown-THREE', () => this.selectActionSlot(2));

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.gameEnded) return;
      if (pointer.leftButtonDown() && this.placingStructure) {
        const wp = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
        this.tryPlaceStructure(wp.x, wp.y);
        return;
      }
      if (this.trader.open) return;
      if (pointer.leftButtonDown()) {
        const wp = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
        if (this.buildMode) this.tryPlaceTile(wp.x, wp.y);
        else this.combat.attack(wp.x, wp.y);
      }
    });

    // UI-driven events
    eventBus.on(GameEvent.HotbarSelected, ({ slot }: { slot: number }) => {
      this.selectActionSlot(Math.max(0, Math.min(2, slot)) as 0 | 1 | 2);
    });
    eventBus.on(GameEvent.DropRequested, ({ slot, all }: { slot: number; all: boolean }) => {
      this.dropFromSlot(slot, all);
    });
    // The tutorial's NEXT button.
    eventBus.on(GameEvent.TutorialAck, () => {
      this.tutorial.acknowledge();
      this.sfx('click');
    });
    eventBus.on(
      GameEvent.TradeAction,
      (payload: { kind: 'buy' | 'sell' | 'craft'; itemId?: string; price?: number; recipeId?: string }) => {
        this.handleTrade(payload);
      }
    );
  }

  /**
   * Slot 1: hand weapons. The oar is always in hand, so it heads the cycle
   * and a sword or hatchet joins it once you own one.
   */
  meleeCycle(): string[] {
    return ['oar', 'sword', 'hatchet'].filter((id) => id === 'oar' || this.inventory.countOf(id) > 0);
  }

  /** Slot 2: things that leave your hand — bow, crossbow, sticks of dynamite. */
  rangedCycle(): string[] {
    return ['bow', 'crossbow', 'dynamite'].filter((id) => this.inventory.countOf(id) > 0);
  }

  /** The cycle behind a given slot ([] for food). */
  cycleForSlot(slot: 0 | 1 | 2): string[] {
    if (slot === 0) return this.meleeCycle();
    if (slot === 1) return this.rangedCycle();
    return [];
  }

  /** The weapon a slot currently holds ('oar' for the bare oar, null if empty). */
  weaponIdForSlot(slot: 0 | 1 | 2): string | null {
    const cycle = this.cycleForSlot(slot);
    if (cycle.length === 0) return null;
    const idx = slot === 0 ? this.meleeIndex : this.rangedIndex;
    return cycle[idx % cycle.length];
  }

  /** The weapon in the active slot. */
  currentWeaponId(): string | null {
    return this.weaponIdForSlot(this.actionSlot);
  }

  selectActionSlot(slot: 0 | 1 | 2): void {
    if (slot === this.actionSlot && slot !== 2) {
      // Pressing the same slot again cycles what it holds.
      const cycle = this.cycleForSlot(slot);
      if (cycle.length > 1) {
        if (slot === 0) this.meleeIndex = (this.meleeIndex + 1) % cycle.length;
        else this.rangedIndex = (this.rangedIndex + 1) % cycle.length;
      }
    }
    this.actionSlot = slot;
    this.syncCombatWeapon();
    this.onInventoryChanged();
    this.sfx('click');
  }

  /** Keeps the combat system pointed at the active loadout. */
  private syncCombatWeapon(): void {
    const id = this.actionSlot === 2 ? null : this.currentWeaponId();
    // The bare oar is the fallback weapon, represented as "nothing carried".
    this.combat.activeWeaponId = id === 'oar' ? null : id;
  }

  // ------------------------------------------------------------ day/night

  private setupDayNight(): void {
    this.dayNight.onPhaseChanged = (phase, day) => {
      eventBus.emit(GameEvent.PhaseChanged, { phase, day });
      if (phase === 'night') {
        this.sfx('night');
        MusicManager.play('night');
        this.closeTrader(); // never leave the shop flag stuck when the stand goes
        this.trader.despawn();
        this.enemies.startNight(day);
        eventBus.emit(GameEvent.Toast, { text: 'Night falls… something stirs in the water.' });
        // Dusk checkpoint — the day's work is banked before the dark.
        SaveManager.save(this.buildSaveData());
      } else {
        this.sfx('day');
        MusicManager.play('day');
        this.enemies.endNight();
        this.enemies.setDay(day);
        this.trader.spawnForDay(day, this.cameras.main.scrollX);
        this.scheduleRain();
        // Dawn pay: you lived through the night.
        const survived = day - 1;
        const reward = NightSurvivalConfig.baseCoins + NightSurvivalConfig.coinsPerNight * (survived - 1);
        this.coins += reward;
        eventBus.emit(GameEvent.CoinsChanged, { coins: this.coins });
        this.sfx('coin');
        eventBus.emit(GameEvent.DayStarted, { day });
        eventBus.emit(GameEvent.Toast, { text: `Survived night ${survived}! +${reward} coins — Day ${day} dawns.` });
        // Dawn autosave: the voyage can be resumed from here.
        SaveManager.save(this.buildSaveData());
      }
    };
  }

  // ------------------------------------------------------------ update

  update(_time: number, deltaMs: number): void {
    if (this.gameEnded) return;
    // Music fades run on real time, even while the world is frozen.
    MusicManager.update(Math.min(0.1, deltaMs / 1000));
    const dt = Math.min(0.05, deltaMs / 1000) * this.worldTimeScale;
    if (dt <= 0) {
      // World frozen (shop / structure placement) — the placement preview
      // still follows the pointer so the player can pick a plank.
      if (this.placingStructure) {
        const frozenAim = this.input.activePointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
        this.updateBuildPreview(frozenAim);
        this.updatePrompt();
      }
      return;
    }

    // A tutorial card holds the whole world still until it is read.
    this.tutorial.update(dt);
    if (this.tutorial.showing) return;

    // The clock stops for the Guardian: no dawn until it's settled.
    if (this.bossState !== 'active') this.dayNight.update(dt);
    this.updateBoss(dt);
    this.updateRain(dt);
    const currentMult = this.raining ? WeatherConfig.rainCurrentMult : 1;

    const moveX = (this.keys.A.isDown ? -1 : 0) + (this.keys.D.isDown ? 1 : 0);
    const moveY = (this.keys.W.isDown ? -1 : 0) + (this.keys.S.isDown ? 1 : 0);

    // Moving your feet means you're done building (unless a bought
    // structure still needs its spot — that placement is committed).
    if (this.buildMode && !this.placingStructure && (moveX !== 0 || moveY !== 0)) this.setBuildMode(false);

    // Helm: steering happens only while the player mans the wheel (E).
    const wheelPos = this.raft.wheelCenter();
    if (!wheelPos) this.atWheel = false; // wheel adrift with a lost ship
    const steering = this.atWheel && !this.player.dead;
    const prevRaftX = this.raft.x;
    const prevRaftY = this.raft.y;
    this.raft.update(dt, steering ? moveX : 0, steering ? moveY : 0, currentMult);
    const raftDx = this.raft.x - prevRaftX;
    const raftDy = this.raft.y - prevRaftY;

    const pointer = this.input.activePointer;
    const aim = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    const wasState = this.player.state;
    this.player.update(dt, { moveX, moveY, aimX: aim.x, aimY: aim.y }, raftDx, raftDy, steering ? wheelPos : null);
    this.updateDeckGuns(dt);
    this.updateDynamites(dt);
    this.updateRocks(dt);
    this.updateMilestones();
    if (wasState !== 'swim' && this.player.state === 'swim') {
      this.splash(this.player.x, this.player.y);
      this.sfx('splash');
    }

    // Held mouse button keeps attacking.
    if (pointer.leftButtonDown() && !this.buildMode && !this.trader.open) {
      this.combat.attack(aim.x, aim.y);
    }

    this.combat.update(dt);
    this.projectiles.update(dt);
    this.pickups.update(dt, this.cameras.main.scrollX, currentMult);
    this.enemies.update(dt, this.cameras.main.scrollX, this.dayNight.phase === 'day');
    this.trader.update(this.player.x, this.player.y);
    this.updateOres();
    this.renderNight();

    this.updateCamera(dt);
    this.river.update(this.cameras.main.scrollX);
    this.water.tilePositionX = this.cameras.main.scrollX;

    this.collectPickups();
    this.spawnDriftingPickups(dt);
    this.updateBuildPreview(aim);
    this.updatePrompt();
    this.updateAmbient(dt);
    if (this.debugVisible) this.updateDebug();

    // Lose conditions
    if (this.player.dead) {
      this.endGame(this.lastDeathCause || 'succumbed to the river');
    } else if (this.raft.grid.count === 0) {
      this.endGame('the raft was torn apart');
    }
  }

  private raftCenterX(): number {
    const b = this.raft.grid.count > 0 ? this.raft.grid.bounds() : { minX: 0, maxX: 0, minY: 0, maxY: 0 };
    return this.raft.x + ((b.minX + b.maxX + 1) / 2) * TILE;
  }

  private updateCamera(dt: number): void {
    const cam = this.cameras.main;
    // Keep the raft ~45% across the screen; ease toward it.
    let target = this.raftCenterX() - GAME_WIDTH * 0.45;
    // Never let the player leave the frame.
    const margin = 30;
    target = Phaser.Math.Clamp(
      target,
      this.player.x + margin - GAME_WIDTH,
      this.player.x - margin
    );
    cam.scrollX += (target - cam.scrollX) * Math.min(1, dt * 3);
  }

  private updateAmbient(dt: number): void {
    // Drifting leaves on the water.
    this.leafTimer -= dt;
    if (this.leafTimer <= 0) {
      this.leafTimer = 1.2 + Math.random() * 2;
      const cam = this.cameras.main;
      const wp = this.river.randomWaterPoint(this.rng, cam.scrollX + GAME_WIDTH, cam.scrollX + GAME_WIDTH + 40);
      const leaf = this.add.image(wp.x, wp.y, 'p-leaf').setDepth(3).setAlpha(0.9);
      this.tweens.add({
        targets: leaf,
        x: wp.x - GAME_WIDTH - 80,
        y: wp.y + (Math.random() - 0.5) * 30,
        angle: 360,
        duration: 26000,
        onComplete: () => leaf.destroy()
      });
    }
  }

  // ------------------------------------------------------------ pickups

  private seedInitialPickups(): void {
    const cam = this.cameras.main;
    for (let i = 0; i < 5; i++) {
      const wp = this.river.randomWaterPoint(this.rng, cam.scrollX + 100, cam.scrollX + GAME_WIDTH + 300);
      this.pickups.spawn(this.rng.chance(0.25) ? 'wood' : this.rng.pick(['food', 'cloth', 'coconut']), wp.x, wp.y);
    }
  }

  private spawnDriftingPickups(dt: number): void {
    if (this.dayNight.phase !== 'day' || this.bossState !== 'none') return;
    this.pickupSpawnTimer -= dt;
    if (this.pickupSpawnTimer > 0) return;
    // Average pickups-per-chunk over the time a chunk takes to drift past
    // (hard mode leaves the river nearly bare — hunt and chop instead).
    const chunkSeconds = (WorldGenConfig.chunkTiles * TILE) / Math.max(8, RaftConfig.currentSpeed);
    this.pickupSpawnTimer = chunkSeconds / this.difficulty.pickupsPerChunk;
    const cam = this.cameras.main;
    const x0 = cam.scrollX + GAME_WIDTH + 20;
    const x1 = x0 + 120;
    let roll = this.rng.next();
    let itemId = WorldGenConfig.pickupWeights[0].itemId;
    for (const w of WorldGenConfig.pickupWeights) {
      roll -= w.weight;
      if (roll <= 0) {
        itemId = w.itemId;
        break;
      }
    }
    // Most goods wash up on the banks; only some float mid-channel.
    if (this.rng.chance(WorldGenConfig.waterSpawnFraction)) {
      const wp = this.river.randomWaterPoint(this.rng, x0, x1);
      this.pickups.spawn(itemId, wp.x, wp.y);
    } else {
      const bp = this.river.randomBankPoint(this.rng, x0, x1, 10);
      this.pickups.spawn(itemId, bp.x, bp.y);
    }
  }

  private collectPickups(): void {
    // Player touch
    const p = this.pickups.collectAt(this.player.x, this.player.y, 10);
    if (p) this.collect(p);
    // Raft sweep: floating items touching any tile edge
    for (const t of this.raft.grid.all()) {
      const c = this.raft.cellCenter(t.x, t.y);
      const q = this.pickups.collectAt(c.x, c.y, TILE * 0.75);
      if (q && q.floating) this.collect(q);
    }
  }

  private collect(p: Pickup): void {
    const added = this.inventory.add(p.itemId, p.qty);
    if (added <= 0) {
      eventBus.emit(GameEvent.Toast, { text: 'Inventory full' });
      return;
    }
    p.qty -= added;
    if (p.qty <= 0) this.pickups.remove(p);
    this.itemsCollected += added;
    this.sfx('pickup');
    const def = ItemRegistry.get(p.itemId);
    eventBus.emit(GameEvent.ItemPickedUp, { itemId: p.itemId, qty: added });
    this.pickupText(this.player.x, this.player.y - 12, `+${added} ${def.name}`);
  }

  private dropFromSlot(slot: number, all: boolean): void {
    const stack = this.inventory.slots[slot];
    if (!stack) return;
    const qty = all ? stack.qty : 1;
    const removed = this.inventory.removeFromSlot(slot, qty);
    if (!removed) return;
    const dropX = this.player.x + (this.player.facing === 'left' ? -14 : 14);
    this.pickups.spawnDropped(removed.itemId, dropX, this.player.y, removed.qty);
    this.sfx('throw');
  }

  // ------------------------------------------------------------ build mode

  setBuildMode(on: boolean): void {
    this.buildMode = on;
    this.buildPreview.setVisible(on);
    eventBus.emit(GameEvent.BuildModeChanged, { on });
    this.sfx('click');
  }

  /**
   * What clicking a cell in build mode would do. 'short-wood' means the
   * spot itself is legal but the timber or coin isn't there yet — shown
   * distinctly so it never reads as "building is broken".
   */
  private buildActionAt(gx: number, gy: number): 'place' | 'repair' | 'upgrade' | 'short-wood' | null {
    const wood = this.inventory.countOf('wood');
    const tile = this.raft.grid.get(gx, gy);
    if (tile) {
      if (tile.health < tile.maxHealth) {
        const ok = wood >= RaftConfig.repairWoodCost && this.coins >= RaftConfig.repairCoinCost;
        return ok ? 'repair' : 'short-wood';
      }
      if (tile.level === 0) {
        const ok = wood >= RaftConfig.upgradeWoodCost && this.coins >= RaftConfig.upgradeCoinCost;
        return ok ? 'upgrade' : 'short-wood';
      }
      return null;
    }
    // Spot legality first (adjacency, water, ship cap), lumber second.
    if (!this.raft.canPlaceAt(gx, gy, true)) return null;
    return wood >= RaftConfig.woodPerTile ? 'place' : 'short-wood';
  }

  private updateBuildPreview(aim: Phaser.Math.Vector2): void {
    if (!this.buildMode && !this.placingStructure) return;
    const { gx, gy } = this.raft.worldToCell(aim.x, aim.y);
    const pos = this.raft.cellToWorld(gx, gy);
    this.buildPreview.setPosition(Math.round(pos.x), Math.round(pos.y));
    if (this.placingStructure) {
      const ok = this.raft.canPlaceStructureAt(this.placingStructure.defId, gx, gy);
      this.buildPreview.setFillStyle(ok ? 0x50c040 : 0xc04040, 0.35);
      this.buildPreview.setStrokeStyle(1, ok ? 0x90ff70 : 0xff7070, 0.8);
      return;
    }
    const action = this.buildActionAt(gx, gy);
    const color =
      action === 'place'
        ? 0x50c040
        : action === 'repair'
          ? 0xd8c24d
          : action === 'upgrade'
            ? 0x5da0d8
            : action === 'short-wood'
              ? 0xd88a2e // legal spot, not enough lumber
              : 0xc04040;
    this.buildPreview.setFillStyle(color, 0.35);
    this.buildPreview.setStrokeStyle(1, action && action !== 'short-wood' ? 0xffffff : 0xff9a50, 0.8);
  }

  private tryPlaceTile(wx: number, wy: number): void {
    const { gx, gy } = this.raft.worldToCell(wx, wy);
    const action = this.buildActionAt(gx, gy);
    const wood = this.inventory.countOf('wood');
    if (!action || action === 'short-wood') {
      this.sfx('invalid');
      if (action === 'short-wood') {
        const tile = this.raft.grid.get(gx, gy);
        const [needWood, needCoin] = !tile
          ? [RaftConfig.woodPerTile, 0]
          : tile.health < tile.maxHealth
            ? [RaftConfig.repairWoodCost, RaftConfig.repairCoinCost]
            : [RaftConfig.upgradeWoodCost, RaftConfig.upgradeCoinCost];
        const price = needCoin > 0 ? `${needWood} wood + ${needCoin} coins` : `${needWood} wood`;
        eventBus.emit(GameEvent.Toast, { text: `Need ${price} — you have ${wood} wood, ${this.coins} coins` });
      } else if (this.raft.grid.count >= RaftConfig.maxTiles && !this.raft.grid.has(gx, gy)) {
        eventBus.emit(GameEvent.Toast, { text: `Ship is at max size (${RaftConfig.maxTiles}) — upgrade planks instead` });
      } else if (!this.raft.grid.has(gx, gy) && !this.raft.grid.hasAdjacent(gx, gy)) {
        eventBus.emit(GameEvent.Toast, { text: 'Planks must touch the ship (no diagonals)' });
      }
      return;
    }
    const c = this.raft.cellCenter(gx, gy);
    if (action === 'repair') {
      if (!this.chargeForHullWork(RaftConfig.repairWoodCost, RaftConfig.repairCoinCost)) return;
      this.raft.repairTile(gx, gy);
      this.pickupText(c.x, c.y - 8, 'Repaired');
    } else if (action === 'upgrade') {
      if (!this.chargeForHullWork(RaftConfig.upgradeWoodCost, RaftConfig.upgradeCoinCost)) return;
      this.raft.upgradeTile(gx, gy);
      this.pickupText(c.x, c.y - 8, 'Plated!');
    } else {
      this.inventory.remove('wood', RaftConfig.woodPerTile);
      this.raft.placeTile(gx, gy);
      this.splash(c.x, c.y + 6);
    }
    this.woodParticles(c.x, c.y, 6);
    this.sfx('place');
  }

  // ------------------------------------------------------------ structure placement

  /**
   * Enters forced-placement mode for a structure. The world stays frozen
   * until it's set down; shop purchases reopen the shop afterwards.
   */
  beginStructurePlacement(defId: string, label: string, reopenShop: boolean): void {
    this.placingStructure = { defId, label, reopenShop };
    this.buildMode = true;
    this.buildPreview.setVisible(true);
    this.worldTimeScale = 0;
    eventBus.emit(GameEvent.BuildModeChanged, { on: true });
    eventBus.emit(GameEvent.Toast, { text: `Click a plank to place the ${label}` });
    this.sfx('click');
  }

  private tryPlaceStructure(wx: number, wy: number): void {
    if (!this.placingStructure) return;
    const { gx, gy } = this.raft.worldToCell(wx, wy);
    const { defId, label, reopenShop } = this.placingStructure;
    if (!this.raft.canPlaceStructureAt(defId, gx, gy)) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, {
        text: defId === 'sailRig' ? 'The sail must hang on the mast' : `The ${label} needs an empty plank`
      });
      return;
    }
    this.raft.placeStructure(defId, gx, gy);
    const c = this.raft.cellCenter(gx, gy);
    this.woodParticles(c.x, c.y, 6);
    this.sfx('place');
    if (defId === 'sailRig') {
      eventBus.emit(GameEvent.Toast, { text: 'Sail rigged! A/D at the wheel to trim speed.' });
    }
    this.placingStructure = null;
    this.buildMode = false;
    this.buildPreview.setVisible(false);
    eventBus.emit(GameEvent.BuildModeChanged, { on: false });
    if (reopenShop && this.trader.stand) {
      this.trader.openShop(); // world stays frozen; back to browsing
    } else {
      this.worldTimeScale = 1;
      MusicManager.leaveShop(); // dev placement or trader gone: back to the river
    }
  }

  // ------------------------------------------------------------ shipyard (Upgrade Boat menu)

  /** Shipyard: lay a fresh plank (3 wood). Returns success. */
  editorPlacePlank(gx: number, gy: number): boolean {
    const wood = this.inventory.countOf('wood');
    if (!this.raft.canPlaceAt(gx, gy, true)) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, {
        text:
          this.raft.grid.count >= RaftConfig.maxTiles
            ? `Ship is at max size (${RaftConfig.maxTiles})`
            : 'Planks must touch the ship (no diagonals)'
      });
      return false;
    }
    if (wood < RaftConfig.woodPerTile) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, { text: `Need ${RaftConfig.woodPerTile} wood — you have ${wood}` });
      return false;
    }
    this.inventory.remove('wood', RaftConfig.woodPerTile);
    this.raft.placeTile(gx, gy);
    this.sfx('place');
    return true;
  }

  /** Pure check: could this plank legally move there? (for green highlights) */
  editorCanMovePlankTo(fx: number, fy: number, tx: number, ty: number): boolean {
    if (this.raft.grid.has(tx, ty)) return false;
    if (!this.raft.grid.canRemoveWithoutSplit(fx, fy)) return false;
    const touchesOther = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ].some(([dx, dy]) => {
      const nx = tx + dx;
      const ny = ty + dy;
      return this.raft.grid.has(nx, ny) && !(nx === fx && ny === fy);
    });
    if (!touchesOther) return false;
    const c = this.raft.cellCenter(tx, ty);
    return this.river.isWater(c.x - 7, c.y - 7) && this.river.isWater(c.x + 7, c.y + 7);
  }

  /** Shipyard tool: patch a damaged plank (wood + the shipwright's fee). */
  editorRepairPlank(gx: number, gy: number): boolean {
    const tile = this.raft.grid.get(gx, gy);
    if (!tile || tile.health >= tile.maxHealth) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, { text: 'That plank is sound' });
      return false;
    }
    if (!this.chargeForHullWork(RaftConfig.repairWoodCost, RaftConfig.repairCoinCost)) return false;
    this.raft.repairTile(gx, gy);
    this.sfx('place');
    return true;
  }

  /** Shipyard tool: plate one plank with iron-strapped timber (wood + coins). */
  editorReinforcePlank(gx: number, gy: number): boolean {
    const tile = this.raft.grid.get(gx, gy);
    if (!tile || tile.level >= 1) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, { text: tile ? 'Already plated' : 'No plank there' });
      return false;
    }
    if (!this.chargeForHullWork(RaftConfig.upgradeWoodCost, RaftConfig.upgradeCoinCost)) return false;
    this.raft.upgradeTile(gx, gy);
    this.sfx('place');
    return true;
  }

  /** Both hull jobs are paid in timber and coin. Returns false if short. */
  private chargeForHullWork(wood: number, coins: number): boolean {
    if (this.inventory.countOf('wood') < wood) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, { text: `Need ${wood} wood` });
      return false;
    }
    if (this.coins < coins) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, { text: `Need ${coins} coins` });
      return false;
    }
    this.inventory.remove('wood', wood);
    this.coins -= coins;
    eventBus.emit(GameEvent.CoinsChanged, { coins: this.coins });
    return true;
  }

  /** Shipyard: lift a plank (cargo, structure and all) to a new spot. */
  editorMovePlank(fx: number, fy: number, tx: number, ty: number): boolean {
    if (!this.raft.grid.canRemoveWithoutSplit(fx, fy)) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, { text: 'Moving that plank would split the ship' });
      return false;
    }
    if (!this.raft.movePlank(fx, fy, tx, ty)) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, { text: 'It must land in water, touching the ship' });
      return false;
    }
    this.piles.refresh();
    this.sfx('place');
    return true;
  }

  /** Shipyard: re-seat a cannon/lantern/mast on another plank. */
  editorMoveStructure(fromKey: string, toKey: string): boolean {
    const inst = this.raft.structures.at(fromKey);
    if (!inst) return false;
    if (!this.raft.moveStructure(fromKey, toKey)) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, {
        text: inst.def.id === 'sailRig' ? 'The sail must hang on a mast' : 'That plank is taken'
      });
      return false;
    }
    this.sfx('place');
    return true;
  }

  /** Shipyard: buy a structure straight onto a chosen plank. */
  purchaseStructureAt(defId: string, label: string, price: number, gx: number, gy: number): boolean {
    if (this.coins < price) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, { text: 'Not enough coins' });
      return false;
    }
    if (!this.raft.canPlaceStructureAt(defId, gx, gy)) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, {
        text: defId === 'sailRig' ? 'The sail must hang on a mast' : `The ${label} needs an empty plank`
      });
      return false;
    }
    this.coins -= price;
    this.raft.placeStructure(defId, gx, gy);
    eventBus.emit(GameEvent.CoinsChanged, { coins: this.coins });
    this.sfx('place');
    eventBus.emit(GameEvent.Toast, { text: `${label} fitted!` });
    return true;
  }

  /** Dev tool: conjure a structure and place it (no shop involved). */
  devPlaceStructure(defId: string, label: string): void {
    if (!this.devMode || this.placingStructure) return;
    const canFit = this.raft.grid.all().some((t) => this.raft.canPlaceStructureAt(defId, t.x, t.y));
    if (!canFit) {
      eventBus.emit(GameEvent.Toast, { text: defId === 'sailRig' ? 'You need a mast first' : 'No open deck space' });
      return;
    }
    this.beginStructurePlacement(defId, label, false);
  }

  // ------------------------------------------------------------ interact / eat

  private interact(): void {
    if (this.gameEnded || this.placingStructure) return;
    // Recover from a stale shop flag (stand gone while "open").
    if (this.trader.open && !this.trader.stand) this.closeTrader();
    if (this.trader.open) return;
    if (this.trader.playerInRange(this.player.x, this.player.y)) {
      this.openTrader();
      return;
    }
    // Release the wheel.
    if (this.atWheel) {
      this.atWheel = false;
      this.sfx('click');
      return;
    }
    // Take the wheel.
    const wheel = this.raft.wheelCenter();
    if (
      wheel &&
      this.player.state === 'raft' &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, wheel.x, wheel.y) < RaftConfig.wheelReach
    ) {
      this.atWheel = true;
      this.setBuildMode(false);
      this.sfx('click');
      return;
    }
  }

  /** F: eat from the food stores (best morsel first). */
  private eatFood(): void {
    if (this.gameEnded || this.player.dead || this.trader.open || this.placingStructure) return;
    if (this.player.health >= this.player.maxHealth) {
      eventBus.emit(GameEvent.Toast, { text: 'Already at full health' });
      return;
    }
    const morsel = ['food', 'coconut'].find((id) => this.inventory.countOf(id) > 0);
    if (!morsel) {
      eventBus.emit(GameEvent.Toast, { text: 'No food aboard' });
      this.sfx('invalid');
      return;
    }
    const def = ItemRegistry.get(morsel);
    this.inventory.remove(morsel, 1);
    this.player.heal(def.food ?? PlayerConfig.eatHeal);
    this.sfx('eat');
    this.pickupText(this.player.x, this.player.y - 12, `+${def.food} HP`);
  }

  private openTrader(): void {
    this.tutorial?.noteAction('trade');
    // A word of advice on your first visit to a counter.
    if (!this.metATrader) {
      this.metATrader = true;
      if (this.inventory.countOf('hatchet') === 0) {
        this.traderTip = "First things first — buy a hatchet. Trees fall in three swings with one, ten without.";
      }
    } else if (this.inventory.countOf('hatchet') > 0) {
      this.traderTip = '';
    }
    this.trader.openShop();
    this.worldTimeScale = TraderConfig.shopTimescale;
    this.sfx('trader');
    // The shop song takes over; the phase song holds its place. It keeps
    // playing through structure placement (trader.closeShop alone doesn't
    // end the shopping session — only this scene's closeTrader does).
    MusicManager.enterShop();
  }

  closeTrader(): void {
    this.trader.closeShop();
    this.worldTimeScale = this.devPaused ? 0 : 1;
    MusicManager.leaveShop();
  }

  /** The dev workbench freezes the river while it is open. */
  setDevPaused(paused: boolean): void {
    this.devPaused = paused;
    // Don't stomp on the shop's own freeze if trading is in progress.
    if (!this.trader.open && !this.placingStructure) this.worldTimeScale = paused ? 0 : 1;
  }

  /** Coins to raise an armor piece from its current level (UI + purchase). */
  armorPrice(slot: 'hat' | 'shirt' | 'shoes'): number {
    return armorUpgradePrice(this.armor[slot]);
  }

  /** Regenerates + applies the explorer's armored look for current levels. */
  private applyArmorVisuals(): void {
    const { hat, shirt, shoes } = this.armor;
    const suffix = hat || shirt || shoes ? `-a${hat}${shirt}${shoes}` : '';
    if (suffix) {
      generatePlayerSet(this, suffix, {
        hat: ArmorConfig.looks.hat[hat],
        shirt: ArmorConfig.looks.shirt[shirt],
        boots: ArmorConfig.looks.shoes[shoes]
      });
    }
    this.player.setSkin(suffix);
  }

  /** The player's current sprite-set suffix (armor menu preview uses it). */
  get playerLookSuffix(): string {
    const { hat, shirt, shoes } = this.armor;
    return hat || shirt || shoes ? `-a${hat}${shirt}${shoes}` : '';
  }

  buyArmor(slot: 'hat' | 'shirt' | 'shoes'): void {
    if (this.armor[slot] >= ArmorConfig.maxLevel) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, { text: `Your ${slot === 'shirt' ? 'shirt' : slot} is already the finest made` });
      return;
    }
    const price = this.armorPrice(slot);
    if (this.coins < price) {
      this.sfx('invalid');
      eventBus.emit(GameEvent.Toast, { text: 'Not enough coins' });
      return;
    }
    this.coins -= price;
    this.armor[slot] += 1;
    this.player.applyArmor(this.armor.hat, this.armor.shirt, this.armor.shoes);
    this.applyArmorVisuals();
    eventBus.emit(GameEvent.CoinsChanged, { coins: this.coins });
    this.sfx('coin');
    const perk =
      slot === 'hat' ? '+1 max health' : slot === 'shirt' ? 'sturdier against bites' : 'quicker on your feet';
    eventBus.emit(GameEvent.Toast, { text: `${slot[0].toUpperCase()}${slot.slice(1)} Lv${this.armor[slot]} — ${perk}` });
  }

  private handleTrade(payload: {
    kind: 'buy' | 'sell' | 'craft';
    stockKey?: string;
    itemId?: string;
    recipeId?: string;
  }): void {
    if (payload.kind === 'buy' && payload.stockKey) {
      const entry = this.trader.stock.find((s) => s.key === payload.stockKey);
      if (!entry) return;
      if (entry.special === 'armor-hat' || entry.special === 'armor-shirt' || entry.special === 'armor-shoes') {
        this.buyArmor(entry.special.slice(6) as 'hat' | 'shirt' | 'shoes');
      } else if (entry.itemId) {
        const def = ItemRegistry.get(entry.itemId);
        // Ship upgrades never enter the inventory: the moment they're
        // bought, the shop steps aside and the player places them.
        if (def.structureId) {
          if (this.coins < entry.price) {
            this.sfx('invalid');
            eventBus.emit(GameEvent.Toast, { text: 'Not enough coins' });
            return;
          }
          const canFit = this.raft.grid
            .all()
            .some((t) => this.raft.canPlaceStructureAt(def.structureId!, t.x, t.y));
          if (!canFit) {
            this.sfx('invalid');
            eventBus.emit(GameEvent.Toast, {
              text: def.structureId === 'sailRig' ? 'You need a mast first' : 'No open deck space'
            });
            return;
          }
          this.coins -= entry.price;
          eventBus.emit(GameEvent.CoinsChanged, { coins: this.coins });
          this.trader.closeShop(); // panel steps aside; world stays frozen
          this.beginStructurePlacement(def.structureId, def.name, true);
          return;
        } else {
          const result = Trade.buy(this.inventory, this.coins, entry.itemId, entry.price, entry.qty ?? 1);
          if (result === null) {
            this.sfx('invalid');
            eventBus.emit(GameEvent.Toast, { text: this.coins < entry.price ? 'Not enough coins' : 'No room' });
            return;
          }
          this.coins = result;
          this.sfx('coin');
        }
      }
    } else if (payload.kind === 'sell' && payload.itemId !== undefined) {
      const result = Trade.sell(this.inventory, this.coins, payload.itemId);
      if (result === null) {
        this.sfx('invalid');
        return;
      }
      this.coins = result;
      this.sfx('coin');
    } else if (payload.kind === 'craft' && payload.recipeId) {
      const recipe = RecipeRegistry.get(payload.recipeId);
      if (!recipe) return;
      if (!canCraft(recipe, this.inventory, this.coins)) {
        this.sfx('invalid');
        eventBus.emit(GameEvent.Toast, { text: 'Missing materials' });
        return;
      }
      const outDef = ItemRegistry.get(recipe.output.itemId);
      // Crafted ship parts also go straight to placement.
      if (outDef.structureId) {
        // Check there's room before consuming materials.
        const canFit = this.raft.grid
          .all()
          .some((t) => this.raft.canPlaceStructureAt(outDef.structureId!, t.x, t.y));
        if (!canFit) {
          this.sfx('invalid');
          eventBus.emit(GameEvent.Toast, {
            text: outDef.structureId === 'sailRig' ? 'You need a mast first' : 'No open deck space'
          });
          return;
        }
        const res = craft(recipe, this.inventory, this.coins);
        if (!res.ok) return;
        this.coins = res.coins;
        this.inventory.remove(recipe.output.itemId, recipe.output.qty);
        eventBus.emit(GameEvent.CoinsChanged, { coins: this.coins });
        this.trader.closeShop();
        this.beginStructurePlacement(outDef.structureId, outDef.name, true);
        return;
      } else {
        const res = craft(recipe, this.inventory, this.coins);
        if (res.ok) {
          this.coins = res.coins;
          this.sfx('coin');
          eventBus.emit(GameEvent.Toast, { text: `Crafted ${outDef.name}!` });
        }
      }
    }
    eventBus.emit(GameEvent.CoinsChanged, { coins: this.coins });
  }

  // ------------------------------------------------------------ raft/inventory sync

  private onRaftChanged(): void {
    eventBus.emit(GameEvent.RaftChanged, {
      tiles: this.raft.grid.count,
      maxTiles: this.raft.maxTilesEver
    });
    // Capacity may shrink; evicted stacks fall in the water near the raft.
    const evicted = this.inventory.setCapacityForTiles(this.raft.grid.count);
    for (const stack of evicted) {
      const c = this.raftCenterX();
      this.pickups.spawnDropped(stack.itemId, c, this.raft.y + TILE, stack.qty);
    }
    if (evicted.length > 0) {
      eventBus.emit(GameEvent.Toast, { text: 'Cargo lost overboard!' });
    }
    this.piles.refresh();
  }

  private onTilesLost(ev: { worldX: number; worldY: number; cellKeys: string[]; reason: string }): void {
    this.woodParticles(ev.worldX, ev.worldY, 12);
    this.splash(ev.worldX, ev.worldY);
    this.sfx('tile-destroyed');
    this.cameras.main.shake(150, 0.008);
    // Stacks stored on lost tiles tumble into the river.
    const lostSlots = this.piles.slotsOnCells(ev.cellKeys);
    for (const slot of lostSlots) {
      const stack = this.inventory.removeFromSlot(slot, 999);
      if (stack) this.pickups.spawnDropped(stack.itemId, ev.worldX, ev.worldY, stack.qty);
    }
    this.onRaftChanged();
  }

  private onInventoryChanged(): void {
    // Keep both cycles pointing at something that still exists.
    const melee = this.meleeCycle();
    this.meleeIndex = melee.length > 0 ? this.meleeIndex % melee.length : 0;
    const ranged = this.rangedCycle();
    this.rangedIndex = ranged.length > 0 ? this.rangedIndex % ranged.length : 0;
    this.syncCombatWeapon();
    eventBus.emit(GameEvent.InventoryChanged, this.inventory.snapshot());
    this.piles.refresh();
  }

  // ------------------------------------------------------------ prompts

  private updatePrompt(): void {
    let text = '';
    const wheel = this.raft.wheelCenter();
    if (this.placingStructure) {
      text = `Click a plank to place the ${this.placingStructure.label}`;
    } else if (this.trader.playerInRange(this.player.x, this.player.y) && !this.trader.open) {
      text = `E — trade with ${this.trader.name}`;
    } else if (this.atWheel) {
      text = this.raft.hasSailRig
        ? 'W/S steer · A/D trim sail · E — release the wheel'
        : 'W/S steer · E — release the wheel';
    } else if (
      wheel &&
      this.player.state === 'raft' &&
      Phaser.Math.Distance.Between(this.player.x, this.player.y, wheel.x, wheel.y) < RaftConfig.wheelReach
    ) {
      text = 'E — take the wheel';
    } else if (this.buildMode) {
      const wood = this.inventory.countOf('wood');
      text =
        `Build (${wood}w ${this.coins}c): plank ${RaftConfig.woodPerTile}w · ` +
        `patch ${RaftConfig.repairWoodCost}w+${RaftConfig.repairCoinCost}c · ` +
        `plate ${RaftConfig.upgradeWoodCost}w+${RaftConfig.upgradeCoinCost}c`;
    } else if (this.actionSlot === 2 && this.inventory.countOf('food') + this.inventory.countOf('coconut') > 0) {
      text = 'F — eat';
    } else if (this.actionSlot === 1 && this.combat.activeWeaponId === 'dynamite') {
      text = this.boss?.mouthOpen
        ? 'Click the open jaws — throw the dynamite in!'
        : 'Click anywhere in the water — the stick lands there';
    }
    if (text !== this.prompt) {
      this.prompt = text;
      eventBus.emit(GameEvent.Prompt, { text });
    }
  }

  // ------------------------------------------------------------ helpers

  /** Melee swings fell trees: 10 oar chops or 3 hatchet chops per trunk. */
  private chopSwing(
    x: number,
    y: number,
    angle: number,
    stats: { range: number; treeDamage?: number }
  ): boolean {
    const dmg = stats.treeDamage ?? 0;
    if (dmg <= 0) return false;
    const reach = stats.range + TreeConfig.hitRadius;
    for (const tree of this.river.treesNear(x, y, reach)) {
      const toTree = Math.atan2(tree.y - y, tree.x - x);
      if (Math.abs(Phaser.Math.Angle.Wrap(toTree - angle)) > Phaser.Math.DegToRad(75)) continue;
      this.tutorial?.noteAction('chop');
      this.sfx('wood-crack');
      this.woodParticles(tree.x, tree.y - 6, 3);
      this.damageNumber(tree.x, tree.y - 14, dmg, '#b08c52');
      if (this.river.damageTree(tree, dmg)) {
        this.sfx('tile-destroyed');
        this.woodParticles(tree.x, tree.y - 4, 10);
        this.pickups.spawn('wood', tree.x + 6, tree.y, TreeConfig.woodDrop);
        this.pickupText(tree.x, tree.y - 10, 'Timber!');
      }
      return true; // one trunk per swing
    }
    return false;
  }

  /** Pulls one round for a cannon: real cannonballs first, then coconuts. */
  private takeCannonAmmo(): 'cannonball' | 'coconut' | null {
    if (this.inventory.remove('cannonball', 1) >= 1) return 'cannonball';
    if (this.inventory.remove('coconut', 1) >= 1) return 'coconut';
    return null;
  }

  /**
   * The boat took a rocking blow. Deckhands keep their footing (crocs only
   * gnaw the hull while you're aboard) — this is feedback, not punishment.
   */
  private onBoatShaken(fromX: number, fromY: number): void {
    this.splash(fromX, fromY);
    this.cameras.main.shake(120, 0.006);
  }

  /**
   * Hull vs mid-river rocks. The water around each rock is treacherous:
   * the current quickens on approach and drags the ship toward the stone —
   * the skillful line is to steer wide early. Touching one shatters a tile.
   */
  private updateRocks(dt: number): void {
    const now = this.time.now;
    const b = this.raft.grid.count > 0 ? this.raft.grid.bounds() : null;
    const cx = this.raftCenterX();
    const cy = b ? this.raft.y + ((b.minY + b.maxY + 1) / 2) * TILE : this.raft.y + TILE;
    for (const rock of this.river.rocksNear(cx, cy, 160)) {
      const d = Phaser.Math.Distance.Between(cx, cy, rock.x, rock.y);
      // Suction: a slow "black hole" pull toward the stone.
      if (d < RockConfig.suctionRadius && d > 1) {
        const pull = this.difficulty.rockSuction * (1 - d / RockConfig.suctionRadius);
        const ang = Math.atan2(rock.y - cy, rock.x - cx);
        this.raft.vx += Math.cos(ang) * pull * dt;
        this.raft.vy += Math.sin(ang) * pull * dt;
      }
      // Approach boost: the current speeds up just upstream of the rock.
      if (rock.x > cx && rock.x - cx < RockConfig.approachRange && Math.abs(rock.y - cy) < 30) {
        this.raft.vx += RockConfig.approachBoost * dt;
      }
      // A swimmer feels the pull too, gently.
      if (this.player.state === 'swim') {
        const pdist = Phaser.Math.Distance.Between(this.player.x, this.player.y, rock.x, rock.y);
        if (pdist < RockConfig.suctionRadius && pdist > 1) {
          const pang = Math.atan2(rock.y - this.player.y, rock.x - this.player.x);
          const ppull = this.difficulty.rockSuction * 0.5 * (1 - pdist / RockConfig.suctionRadius);
          this.player.sprite.x += Math.cos(pang) * ppull * dt;
          this.player.sprite.y += Math.sin(pang) * ppull * dt;
        }
      }
      // Contact: the stone wins. One tile, gone.
      if (now < rock.cooldownUntil) continue;
      const { gx, gy } = this.raft.worldToCell(rock.x, rock.y);
      if (!this.raft.grid.has(gx, gy)) continue;
      rock.cooldownUntil = now + RockConfig.hitCooldown * 1000;
      this.raft.damageCell(gx, gy, Math.max(1, Math.round(RockConfig.tileDamage * this.difficulty.tileDamage)));
      this.woodParticles(rock.x, rock.y - 4, 8);
      this.splash(rock.x, rock.y);
      this.sfx('tile-destroyed');
      this.cameras.main.shake(140, 0.008);
      // Shove the hull away and scrub some speed.
      this.raft.vy += Math.sign(cy - rock.y || 1) * RockConfig.repulse;
      this.raft.vx *= 0.4;
    }
  }

  // ------------------------------------------------------------ ore shimmers

  /** Rolls for an ore deposit beside a freshly spawned rock. */
  private maybeSeedOre(rockX: number, rockY: number): void {
    if (!this.rng.chance(OreConfig.chancePerRock)) return;
    const weights = this.dayNight.day >= OreConfig.goldFromDay ? OreConfig.weightsLate : OreConfig.weightsEarly;
    let roll = this.rng.next();
    let type: 'copper' | 'silver' | 'gold' = 'copper';
    for (const t of ['copper', 'silver', 'gold'] as const) {
      roll -= weights[t];
      if (roll <= 0) {
        type = t;
        break;
      }
    }
    const x = rockX + this.rng.range(-16, 16);
    const y = rockY + this.rng.pick([-1, 1]) * this.rng.range(10, 16);
    const sprite = this.add.sprite(x, y, 'shimmer').setDepth(4.4).setAlpha(0.9);
    sprite.play('shimmer-sparkle');
    this.ores.push({ x, y, type, revealed: false, sprite, dead: false });
  }

  /**
   * Shimmers stay anonymous glints until lantern light falls on them —
   * then they resolve into copper, silver or gold and can be picked up.
   */
  private updateOres(): void {
    const scrollX = this.cameras.main.scrollX;
    const lanterns: Array<{ x: number; y: number }> = [];
    for (const inst of this.raft.structures.all()) {
      if (inst.def.ability !== 'light') continue;
      const [gx, gy] = inst.cellKey.split(',').map(Number);
      lanterns.push(this.raft.cellCenter(gx, gy));
    }
    for (const ore of this.ores) {
      if (ore.dead) continue;
      if (ore.x < scrollX - 80) {
        ore.dead = true;
        ore.sprite.destroy();
        continue;
      }
      if (!ore.revealed) {
        const lit = lanterns.some(
          (l) => Phaser.Math.Distance.Between(l.x, l.y, ore.x, ore.y) < OreConfig.revealRadius
        );
        if (lit) {
          ore.revealed = true;
          ore.sprite.stop();
          ore.sprite.setTexture(`item-${ore.type}`).setAlpha(1);
          this.pickupText(ore.x, ore.y - 10, `${ore.type}!`);
          this.sfx('pickup');
        }
        continue;
      }
      // Revealed: collected by touch — the player's, or any part of the hull.
      const playerTouch = Phaser.Math.Distance.Between(this.player.x, this.player.y, ore.x, ore.y) < 10;
      const hullTouch = this.raft.grid.all().some((t) => {
        const c = this.raft.cellCenter(t.x, t.y);
        return Phaser.Math.Distance.Between(c.x, c.y, ore.x, ore.y) < TILE * 0.85;
      });
      if (playerTouch || hullTouch) {
        if (this.inventory.add(ore.type, 1) > 0) {
          ore.dead = true;
          ore.sprite.destroy();
          this.itemsCollected += 1;
          this.sfx('coin');
          this.pickupText(ore.x, ore.y - 12, `+1 ${ore.type}`);
        } else {
          eventBus.emit(GameEvent.Toast, { text: 'Inventory full' });
        }
      }
    }
    this.ores = this.ores.filter((o) => !o.dead);
  }

  /** River miles travelled so far (world distance from the start). */
  get milesTraveled(): number {
    return Math.max(0, (this.raftCenterX() - this.startXWorld) / MilestoneConfig.pxPerMile);
  }

  private updateMilestones(): void {
    if (this.raftCenterX() < this.nextMileAt) return;
    const mile = Math.round((this.nextMileAt - this.startXWorld) / MilestoneConfig.pxPerMile);
    this.nextMileAt += MilestoneConfig.pxPerMile;
    if (mile % MilestoneConfig.toastEveryMiles === 0 && (this.endless || mile < BossConfig.mile)) {
      eventBus.emit(GameEvent.Toast, { text: `Mile ${mile} — the river runs on.` });
    }
  }

  // ------------------------------------------------------------ the Guardian

  private updateBoss(dt: number): void {
    if (this.endless || this.gameEnded) return;
    if (this.bossState === 'none' && this.milesTraveled >= BossConfig.mile) {
      this.enterBossFight();
      return;
    }
    if (this.bossState !== 'active' || !this.boss) return;
    // Piranha escorts keep the deck guns honest.
    this.bossAddsTimer -= dt;
    if (this.bossAddsTimer <= 0 && !this.boss.dead) {
      this.bossAddsTimer = BossConfig.addsInterval;
      this.enemies.spawnPiranhasAt(this.boss.x, this.boss.y, BossConfig.addsCount);
    }
  }

  private enterBossFight(): void {
    this.bossState = 'active';
    this.closeTrader();
    this.trader.despawn();
    this.enemies.endNight();
    this.setBuildMode(false);
    // Free maneuvering in the lake arena.
    this.raft.lakeMode = true;
    this.raft.lakeMinX = this.lakeStartX + 40;
    this.raft.lakeMaxX = this.lakeStartX + 940;
    const midY = (this.river.bankY(this.lakeStartX + 400, 'top') + this.river.bankY(this.lakeStartX + 400, 'bottom')) / 2;
    // Health counts stages: each one is a stick of dynamite down the throat.
    this.boss = new LochNess(this.enemyCtx, this.lakeStartX + 520, midY, BossConfig.stages);
    this.enemies.add(this.boss);
    this.bossAddsTimer = BossConfig.addsInterval * 0.6;
    this.sfx('night');
    this.cameras.main.shake(400, 0.008);
    // A checkpoint at the lake's edge: the Guardian can be tried again.
    SaveManager.save(this.buildSaveData());
    eventBus.emit(GameEvent.Toast, { text: 'The river opens into a still, dark lake…' });
    this.time.delayedCall(1600, () =>
      eventBus.emit(GameEvent.Toast, { text: 'THE GUARDIAN OF THE FOUNTAIN RISES' })
    );
    this.time.delayedCall(3200, () =>
      eventBus.emit(GameEvent.Toast, {
        text: `${BossConfig.cannonHitsToStun} cannonballs will down it — then throw dynamite in its jaws!`
      })
    );
  }

  private onBossDefeated(x: number, y: number): void {
    this.bossState = 'won';
    this.boss = null;
    this.enemies.clearAll();
    // The Fountain of Youth springs up where the Guardian sank.
    this.time.delayedCall(1800, () => {
      const fountain = this.add.sprite(x, y, 'fountain').setDepth(5.9);
      fountain.play('fountain-flow');
      for (let i = 0; i < 14; i++) {
        this.time.delayedCall(i * 120, () => this.splash(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 24));
      }
      this.sfx('day');
      eventBus.emit(GameEvent.Toast, { text: 'The Fountain of Youth springs from the deep!' });
    });
    this.time.delayedCall(5200, () => {
      if (this.gameEnded) return;
      this.gameEnded = true;
      SaveManager.clear();
      AudioManager.instance.stopRain();
      MusicManager.stopAll();
      const stats: RunStats = {
        enemiesKilled: this.enemies.killed,
        tilesBuilt: this.raft.tilesBuiltTotal,
        itemsCollected: this.itemsCollected,
        day: this.dayNight.day,
        miles: Math.floor(this.milesTraveled * 10) / 10,
        cause: 'found the Fountain of Youth'
      };
      this.scene.stop('UI');
      this.scene.start('Victory', stats);
    });
  }

  // ------------------------------------------------------------ weather

  private scheduleRain(): void {
    if (this.rng.chance(WeatherConfig.rainChancePerDay)) {
      this.rainIn = this.rng.range(WeatherConfig.rainDelayRange[0], WeatherConfig.rainDelayRange[1]);
    } else {
      this.rainIn = -1;
    }
  }

  private updateRain(dt: number): void {
    if (!this.raining && this.rainIn > 0) {
      this.rainIn -= dt;
      if (this.rainIn <= 0) {
        this.raining = true;
        AudioManager.instance.startRain();
        this.rainLeft = this.rng.range(WeatherConfig.rainDurationRange[0], WeatherConfig.rainDurationRange[1]);
        this.rainEmitter = this.add
          .particles(0, 0, 'p-rain', {
            x: { min: 0, max: GAME_WIDTH + 40 },
            y: -6,
            lifespan: 700,
            speedY: { min: 230, max: 300 },
            speedX: { min: -50, max: -30 },
            quantity: 2,
            frequency: 14,
            alpha: 0.55
          })
          .setScrollFactor(0)
          .setDepth(19);
        eventBus.emit(GameEvent.Toast, { text: 'Rain sweeps the valley — the current quickens.' });
      }
    } else if (this.raining) {
      this.rainLeft -= dt;
      if (this.rainLeft <= 0) {
        this.raining = false;
        AudioManager.instance.stopRain();
        this.rainEmitter?.destroy();
        this.rainEmitter = undefined;
        eventBus.emit(GameEvent.Toast, { text: 'The rain lets up.' });
      }
    }
  }

  /** Fills the darkness layer, then erases lantern glow out of it. */
  private renderNight(): void {
    const alpha = this.dayNight.darkness * DayNightConfig.nightOverlayAlpha;
    this.nightRT.clear();
    if (alpha < 0.02) return;
    this.nightRT.fill(hexInt(C.night), alpha);
    const scrollX = this.cameras.main.scrollX;
    for (const inst of this.raft.structures.all()) {
      if (inst.def.ability !== 'light') continue;
      const [gx, gy] = inst.cellKey.split(',').map(Number);
      const c = this.raft.cellCenter(gx, gy);
      this.nightRT.erase('light-glow', c.x - scrollX - 60, c.y - 60);
    }
  }

  /** Deck-gun cooldowns tick down; firing is the gunner's job (Space). */
  private updateDeckGuns(dt: number): void {
    for (const inst of this.raft.structures.all()) {
      if (inst.def.ability !== 'cannon-shot' && inst.def.ability !== 'bolt-shot') continue;
      inst.cooldown = Math.max(0, inst.cooldown - dt);
    }
  }

  /**
   * SPACE: every deck gun off cooldown fires at its nearest water target.
   * Short reach, never at the shore, cannons eat cannonballs (or coconuts).
   */
  fireDeckGuns(): void {
    if (this.gameEnded || this.trader.open || this.placingStructure || this.worldTimeScale <= 0) return;
    let fired = 0;
    let hadGun = false;
    for (const inst of this.raft.structures.all()) {
      if (inst.def.ability !== 'cannon-shot' && inst.def.ability !== 'bolt-shot') continue;
      hadGun = true;
      if (inst.cooldown > 0) continue;
      const [gx, gy] = inst.cellKey.split(',').map(Number);
      const origin = this.raft.cellCenter(gx, gy);
      const isCannon = inst.def.ability === 'cannon-shot';
      const range = isCannon ? DeckGunConfig.cannonRange : DeckGunConfig.crossbowRange;
      let target: { x: number; y: number } | null = null;
      let best = range;
      this.enemies.each((e) => {
        if (e.kind === 'fish') return;
        if (this.river.isLand(e.x, e.y)) return; // no shelling the county
        const d = Phaser.Math.Distance.Between(origin.x, origin.y, e.x, e.y);
        if (d < best) {
          best = d;
          target = { x: e.x, y: e.y };
        }
      });
      // No quarry in reach? The gun still speaks — it fires where you are
      // aiming, so pressing Space always does something.
      if (!target) {
        const aim = this.input.activePointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
        const ax = aim.x - origin.x;
        const ay = aim.y - origin.y;
        const len = Math.hypot(ax, ay);
        target = len > 1 ? { x: origin.x + (ax / len) * range, y: origin.y + (ay / len) * range } : null;
        if (!target) continue;
      }
      let dmg = 3;
      let texture = 'proj-bolt';
      if (isCannon) {
        const ammo = this.takeCannonAmmo();
        if (!ammo) {
          eventBus.emit(GameEvent.Toast, { text: 'Cannons are dry — cannonballs or coconuts!' });
          this.sfx('empty');
          inst.cooldown = 0.4;
          continue;
        }
        dmg = ammo === 'cannonball' ? 8 : 5; // coconuts fly, but lighter
        texture = ammo === 'cannonball' ? 'item-cannonball' : 'item-coconut';
      }
      const t = target as { x: number; y: number };
      const angle = Math.atan2(t.y - origin.y, t.x - origin.x);
      this.projectiles.fire(origin.x, origin.y, angle, {
        kind: 'ranged',
        damage: dmg,
        knockback: isCannon ? 160 : 60,
        cooldown: 0,
        range: range + 30,
        projectileSpeed: isCannon ? 200 : 240,
        projectileTexture: texture
      });
      inst.cooldown = isCannon ? 2.6 : 1.6;
      this.sfx(isCannon ? 'croc-strike' : 'shoot');
      if (isCannon) this.cameras.main.shake(90, 0.004);
      fired++;
    }
    if (hadGun && fired === 0) this.sfx('empty');
  }

  // ------------------------------------------------------------ dynamite

  /** Lobs a lit stick toward the cursor (short range, water only). */
  private deployDynamite(aimX: number, aimY: number): boolean {
    if (this.inventory.countOf('dynamite') <= 0) return false;
    // A stick lands exactly where you clicked — any direction, any distance.
    const tx = aimX;
    const ty = aimY;
    if (!this.river.isWater(tx, ty)) {
      eventBus.emit(GameEvent.Toast, { text: 'Dynamite wants water' });
      this.sfx('invalid');
      return false;
    }
    this.inventory.remove('dynamite', 1);
    const sprite = this.add.image(tx, ty, 'item-dynamite').setDepth(4.6);
    this.dynamites.push({ sprite, fuse: DynamiteConfig.fuseSeconds, dead: false });
    this.sfx('throw');
    return true;
  }

  private updateDynamites(dt: number): void {
    for (const d of this.dynamites) {
      if (d.dead) continue;
      d.fuse -= dt;
      d.sprite.x += 6 * dt; // drifts a touch with the current
      d.sprite.setTintFill(Math.floor(d.fuse * 8) % 2 === 0 ? 0xffffff : 0xff6644);
      if (d.fuse <= 0) {
        d.dead = true;
        const { x, y } = d.sprite;
        d.sprite.destroy();
        // Down the Guardian's throat? That is the one blow it truly feels.
        const boss = this.boss;
        if (
          boss &&
          !boss.dead &&
          boss.mouthOpen &&
          Phaser.Math.Distance.Between(x, y, boss.x, boss.y) <= DynamiteConfig.radius
        ) {
          const killed = boss.swallowDynamite();
          this.pickupText(boss.x, boss.y - 18, killed ? 'SLAIN!' : `${boss.health} to go!`);
        }
        // The blast: water hostiles (and fish — chum!) in radius take it.
        this.enemies.each((e) => {
          if (e === boss) return; // its hide shrugs off the shockwave
          if (this.river.isLand(e.x, e.y)) return;
          if (Phaser.Math.Distance.Between(x, y, e.x, e.y) <= DynamiteConfig.radius) {
            e.takeDamage(DynamiteConfig.damage, 120, x, y);
            this.damageNumber(e.x, e.y - 6, DynamiteConfig.damage, '#ffffff');
          }
        });
        // Powder does not pick sides. Stand too close and it is your blood
        // and your planks that pay for it.
        const pd = Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y);
        if (pd <= DynamiteConfig.radius) {
          const falloff = 1 - pd / DynamiteConfig.radius;
          const hurt = Math.max(1, Math.round(DynamiteConfig.selfDamage * falloff));
          this.player.takeDamage(hurt, x, y, 'caught in their own blast');
        }
        for (const tile of this.raft.grid.all()) {
          const c = this.raft.cellCenter(tile.x, tile.y);
          const td = Phaser.Math.Distance.Between(x, y, c.x, c.y);
          if (td > DynamiteConfig.radius) continue;
          const falloff = 1 - td / DynamiteConfig.radius;
          const dmg = Math.max(1, Math.round(DynamiteConfig.selfTileDamage * falloff));
          this.raft.damageCell(tile.x, tile.y, dmg);
          this.woodParticles(c.x, c.y, 3);
          this.damageNumber(c.x, c.y, dmg, '#e8bf5e');
        }
        for (let i = 0; i < 3; i++) {
          this.splash(x + this.rng.range(-14, 14), y + this.rng.range(-10, 10));
        }
        this.sfx('croc-strike');
        this.cameras.main.shake(140, 0.008);
      }
    }
    this.dynamites = this.dynamites.filter((d) => !d.dead);
  }

  private redirectPiranhasToBait(x: number, y: number): void {
    this.enemies.each((e) => {
      if (e instanceof Piranha) {
        e.baitUntil = this.time.now + 4000;
        e.baitX = x;
        e.baitY = y;
      }
    });
  }

  private lastDeathCause = '';

  sfx(name: string): void {
    AudioManager.instance.play(name as Parameters<AudioManager['play']>[0]);
  }

  damageNumber(x: number, y: number, n: number, color: string): void {
    const t = this.add
      .text(x, y, `${n}`, {
        fontFamily: 'monospace',
        fontSize: '8px',
        color,
        stroke: '#241c12',
        strokeThickness: 2
      })
      .setOrigin(0.5)
      .setDepth(15);
    this.tweens.add({
      targets: t,
      y: y - 12,
      alpha: 0,
      duration: 600,
      onComplete: () => t.destroy()
    });
  }

  pickupText(x: number, y: number, text: string): void {
    const t = this.add
      .text(x, y, text, {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: '#d8cdae',
        stroke: '#241c12',
        strokeThickness: 2
      })
      .setOrigin(0.5)
      .setDepth(15);
    this.tweens.add({ targets: t, y: y - 10, alpha: 0, duration: 800, onComplete: () => t.destroy() });
  }

  woodParticles(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.add.image(x, y, 'p-wood').setDepth(8);
      const ang = Math.random() * Math.PI * 2;
      const dist = 8 + Math.random() * 14;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        alpha: 0,
        angle: Math.random() * 180,
        duration: 350 + Math.random() * 250,
        onComplete: () => p.destroy()
      });
    }
  }

  splash(x: number, y: number): void {
    for (let i = 0; i < 6; i++) {
      const p = this.add.image(x, y, 'p-splash').setDepth(8);
      const ang = Math.PI + Math.random() * Math.PI; // upward fan
      this.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * (4 + Math.random() * 8),
        y: y + Math.sin(ang) * (4 + Math.random() * 8) + 6,
        alpha: 0,
        duration: 300 + Math.random() * 200,
        onComplete: () => p.destroy()
      });
    }
  }

  // ------------------------------------------------------------ dev mode

  /** Dev cheats (enabled from menu settings; driven by the F3 panel in UI). */
  devAddItem(itemId: string, qty = 5): void {
    if (!this.devMode) return;
    const added = this.inventory.add(itemId, qty);
    eventBus.emit(GameEvent.Toast, { text: added > 0 ? `+${added} ${itemId}` : 'No room' });
  }

  devSkipPhase(): void {
    if (!this.devMode) return;
    this.dayNight.elapsed = this.dayNight.phaseLength;
  }

  devToggleWeather(): void {
    if (!this.devMode) return;
    if (this.raining) {
      this.rainLeft = 0.01;
    } else {
      this.rainIn = 0.01;
    }
  }

  devSpawnWave(): void {
    if (!this.devMode) return;
    this.enemies.startNight(this.dayNight.day);
    eventBus.emit(GameEvent.Toast, { text: 'Dev: wave incoming' });
  }

  devClearEnemies(): void {
    if (!this.devMode) return;
    this.enemies.clearAll();
    eventBus.emit(GameEvent.Toast, { text: 'Dev: enemies cleared' });
  }

  devToggleWalkOnWater(): void {
    if (!this.devMode) return;
    this.player.walkOnWater = !this.player.walkOnWater;
    eventBus.emit(GameEvent.Toast, {
      text: this.player.walkOnWater ? 'Dev: walking on water' : 'Dev: swimming like a mortal'
    });
  }

  devAddCoins(n: number): void {
    if (!this.devMode) return;
    this.coins += n;
    eventBus.emit(GameEvent.CoinsChanged, { coins: this.coins });
  }

  /** Dev: leap the whole expedition forward N miles. */
  devSkipMiles(miles: number): void {
    if (!this.devMode || this.bossState !== 'none') return;
    const dist = miles * MilestoneConfig.pxPerMile;
    // In adventure mode, land just short of the lake at most.
    let target = this.raft.x + dist;
    if (!this.endless) {
      target = Math.min(target, this.lakeStartX - 220);
    }
    const applied = target - this.raft.x;
    if (applied <= 0) {
      eventBus.emit(GameEvent.Toast, { text: 'The lake is just ahead…' });
      return;
    }
    this.raft.x = target;
    this.player.sprite.x += applied;
    this.cameras.main.scrollX += applied;
    this.nextMileAt = this.startXWorld + (Math.floor(this.milesTraveled) + 1) * MilestoneConfig.pxPerMile;
    this.river.update(this.cameras.main.scrollX);
    eventBus.emit(GameEvent.Toast, { text: `Dev: mile ${this.milesTraveled.toFixed(1)}` });
  }

  // ------------------------------------------------------------ debug

  private toggleDebug(): void {
    this.debugVisible = !this.debugVisible;
    this.debugText.setVisible(this.debugVisible);
    this.debugGfx.setVisible(this.debugVisible);
  }

  private updateDebug(): void {
    const cam = this.cameras.main;
    this.debugText.setText(
      [
        `FPS ${Math.round(this.game.loop.actualFps)}`,
        `seed ${this.registry.get('seed')}`,
        `player ${this.player.state} (${Math.round(this.player.x)},${Math.round(this.player.y)})`,
        `raft v(${this.raft.vx.toFixed(1)},${this.raft.vy.toFixed(1)}) tiles ${this.raft.grid.count}`,
        `phase ${this.dayNight.phase} d${this.dayNight.day} rem ${this.dayNight.remaining.toFixed(0)}s`,
        `enemies ${this.enemies.aliveCount()} pickups ${this.pickups.list.length}`
      ].join('\n')
    );
    const g = this.debugGfx;
    g.clear();
    // Bank lines
    g.lineStyle(1, 0x00ffff, 0.8);
    g.beginPath();
    for (let x = 0; x <= GAME_WIDTH; x += 8) {
      const wx = cam.scrollX + x;
      const y = this.river.bankY(wx, 'top');
      if (x === 0) g.moveTo(wx, y);
      else g.lineTo(wx, y);
    }
    g.strokePath();
    g.beginPath();
    for (let x = 0; x <= GAME_WIDTH; x += 8) {
      const wx = cam.scrollX + x;
      const y = this.river.bankY(wx, 'bottom');
      if (x === 0) g.moveTo(wx, y);
      else g.lineTo(wx, y);
    }
    g.strokePath();
    // Raft grid cells
    g.lineStyle(1, 0xffff00, 0.7);
    for (const t of this.raft.grid.all()) {
      const p = this.raft.cellToWorld(t.x, t.y);
      g.strokeRect(p.x, p.y, TILE, TILE);
    }
    // Player marker
    g.lineStyle(1, 0xff00ff, 0.9);
    g.strokeCircle(this.player.x, this.player.y, 6);
    // Enemies
    g.lineStyle(1, 0xff0000, 0.8);
    this.enemies.each((e) => g.strokeCircle(e.x, e.y, e.kind === 'crocodile' ? 14 : 7));
  }

  // ------------------------------------------------------------ save states

  /** Snapshot the voyage (written at each dawn). */
  private buildSaveData(): SavedGame {
    return {
      version: SAVE_VERSION,
      seed: this.registry.get('seed') as number,
      difficulty: (this.registry.get('difficulty') as 'easy' | 'hard') ?? 'hard',
      endless: this.endless,
      devMode: this.devMode,
      day: this.dayNight.day,
      coins: this.coins,
      itemsCollected: this.itemsCollected,
      raftX: this.raft.x,
      core: { x: this.raft.grid.core.x, y: this.raft.grid.core.y },
      tiles: this.raft.grid.all().map((t) => ({ x: t.x, y: t.y, health: t.health, maxHealth: t.maxHealth, level: t.level })),
      structures: this.raft.structures.all().map((s) => ({ defId: s.def.id, cellKey: s.cellKey, health: s.health })),
      inventory: this.inventory.slots.map((s) => (s ? { itemId: s.itemId, qty: s.qty } : null)),
      armor: { ...this.armor },
      playerHealth: this.player.health,
      savedAt: Date.now()
    };
  }

  /** Rebuild a dawn from the autosave (menu CONTINUE). */
  private restoreFromSave(data: SavedGame): void {
    this.coins = data.coins;
    this.itemsCollected = data.itemsCollected;
    this.dayNight.day = data.day;
    this.armor = { ...data.armor };
    this.raft.loadLayout(data.core, data.tiles, data.structures);
    this.raft.x = data.raftX;
    // Stand the explorer on a clear plank.
    const spot =
      this.raft.grid.all().find((t) => {
        const s = this.raft.structures.at(`${t.x},${t.y}`);
        return !s || !s.def.collides;
      }) ?? this.raft.grid.all()[0];
    const c = this.raft.cellCenter(spot.x, spot.y);
    this.player.sprite.setPosition(c.x, c.y);
    this.player.health = Math.min(data.playerHealth, this.player.maxHealth);
    // Cargo, exactly as it was stowed.
    this.inventory.slots.fill(null);
    data.inventory.forEach((s, i) => {
      if (s && i < this.inventory.slots.length) this.inventory.slots[i] = { itemId: s.itemId, qty: s.qty };
    });
    this.applyArmorVisuals();
    this.nextMileAt = this.startXWorld + (Math.floor(this.milesTraveled) + 1) * MilestoneConfig.pxPerMile;
    eventBus.emit(GameEvent.Toast, { text: `Voyage resumed — dawn of day ${data.day}.` });
  }

  // ------------------------------------------------------------ end

  private endGame(cause: string): void {
    if (this.gameEnded) return;
    this.gameEnded = true;
    // Falling to the Guardian is not the end of the expedition: the lake
    // checkpoint stands, so the fight can be taken up again. Any other
    // death closes the book on the voyage.
    if (this.bossState !== 'active') SaveManager.clear();
    this.sfx('game-over');
    AudioManager.instance.stopRain();
    MusicManager.stopAll();
    const stats: RunStats = {
      enemiesKilled: this.enemies.killed,
      tilesBuilt: this.raft.tilesBuiltTotal,
      itemsCollected: this.itemsCollected,
      day: this.dayNight.day,
      miles: Math.floor(this.milesTraveled * 10) / 10,
      cause
    };
    this.time.delayedCall(900, () => {
      this.scene.stop('UI');
      this.scene.start('GameOver', stats);
    });
  }
}
