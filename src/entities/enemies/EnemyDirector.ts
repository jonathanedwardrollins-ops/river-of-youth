import { EnemyBase, EnemyContext } from './EnemyBase';
import { Piranha } from './Piranha';
import { Mosquito } from './Mosquito';
import { Crocodile } from './Crocodile';
import { Boar } from './Boar';
import { Fish } from './Fish';
import { Snake } from './Snake';
import { EncounterConfig, EnemyConfig, enemiesForNight, tierForNight } from '../../config/BalanceConfig';
import { Rng } from '../../core/Rng';
import { GAME_WIDTH } from '../../config/GameConfig';

/**
 * Configurable encounter director: decides what spawns each night, spaced
 * over the phase, honoring a max-alive cap. Nothing is hardcoded in the scene.
 */
export class EnemyDirector {
  enemies: EnemyBase[] = [];
  killed = 0;
  private spawnQueue: Array<{ at: number; kind: 'piranha' | 'mosquito' | 'crocodile' }> = [];
  private nightElapsed = 0;
  private active = false;
  private currentNight = 1;
  private currentDay = 1;
  private fishTimer = 3;
  private boarTimer = 6;
  private snakeTimer = 9;
  /** Difficulty multiplier on nightly spawn counts (easy mode halves them). */
  countMult = 1;
  /** Endless mode: no count caps, tiers keep climbing past striped. */
  endless = false;

  constructor(
    private ctx: EnemyContext,
    private rng: Rng
  ) {}

  setDay(day: number): void {
    this.currentDay = day;
  }

  startNight(night: number): void {
    this.active = true;
    this.currentNight = night;
    this.nightElapsed = 0;
    this.spawnQueue = [];
    const counts = enemiesForNight(night, this.endless);
    const scale = (n: number) => Math.max(n > 0 ? 1 : 0, Math.round(n * this.countMult));
    const piranhas = scale(counts.piranhas);
    const mosquitoes = scale(counts.mosquitoes);
    const crocs = scale(counts.crocodiles);
    // Piranhas arrive early in loose groups, mosquitoes trickle in,
    // the crocodile(s) show up later for the finale.
    for (let i = 0; i < piranhas; i++) {
      this.spawnQueue.push({ at: 3 + i * 2 + this.rng.range(0, 2), kind: 'piranha' });
    }
    for (let i = 0; i < mosquitoes; i++) {
      this.spawnQueue.push({ at: 8 + i * 6 + this.rng.range(0, 4), kind: 'mosquito' });
    }
    for (let i = 0; i < crocs; i++) {
      this.spawnQueue.push({ at: EncounterConfig.crocodileDelay + i * 12, kind: 'crocodile' });
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);
  }

  endNight(): void {
    this.active = false;
    this.spawnQueue = [];
    for (const e of this.enemies) e.despawn();
    this.enemies = [];
  }

  /** Dev tool: fade out everything currently alive without ending the night. */
  clearAll(): void {
    for (const e of this.enemies) e.despawn();
    this.enemies = [];
  }

  update(dt: number, cameraScrollX: number, isDay = false): void {
    if (this.active) {
      this.nightElapsed += dt;
      while (
        this.spawnQueue.length > 0 &&
        this.spawnQueue[0].at <= this.nightElapsed &&
        this.aliveCount() < EncounterConfig.maxAlive
      ) {
        const job = this.spawnQueue.shift()!;
        this.spawn(job.kind, cameraScrollX);
      }
    }
    if (isDay) this.updateDaytime(dt, cameraScrollX);
    for (const e of this.enemies) {
      e.update(dt);
      // Cull anything left far behind the camera (bosses are exempt).
      if (!e.dead && e.cullable && e.x < cameraScrollX - 150) e.despawn();
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  /** Daytime wildlife: neutral fish in the water, boars rooting on the banks. */
  private updateDaytime(dt: number, scrollX: number): void {
    this.fishTimer -= dt;
    this.boarTimer -= dt;
    const fishAlive = this.enemies.filter((e) => e.kind === 'fish' && !e.dead).length;
    if (this.fishTimer <= 0 && fishAlive < EnemyConfig.fish.maxAlive) {
      this.fishTimer = EnemyConfig.fish.spawnInterval;
      const wp = this.ctx.river.randomWaterPoint(this.rng, scrollX + GAME_WIDTH + 20, scrollX + GAME_WIDTH + 120, 14);
      this.track(new Fish(this.ctx, wp.x, wp.y));
    }
    // Boars sit out day 1, and never root around near a trading post.
    const boarsAlive = this.enemies.filter((e) => e.kind === 'boar' && !e.dead).length;
    if (this.boarTimer <= 0 && boarsAlive < EnemyConfig.boar.maxAlive && this.currentDay >= EnemyConfig.boar.fromDay) {
      this.boarTimer = EnemyConfig.boar.spawnInterval;
      const bp = this.ctx.river.randomBankPoint(this.rng, scrollX + GAME_WIDTH + 40, scrollX + GAME_WIDTH + 200, 20);
      const trader = this.ctx.traderPos();
      const nearTrader =
        trader && Math.hypot(bp.x - trader.x, bp.y - trader.y) < EnemyConfig.boar.traderAvoidRadius;
      if (!nearTrader) this.track(new Boar(this.ctx, bp.x, bp.y));
    }
    // Snakes coil up beside trees ahead, guarding the timber.
    this.snakeTimer -= dt;
    const snakesAlive = this.enemies.filter((e) => e.kind === 'snake' && !e.dead).length;
    if (this.snakeTimer <= 0 && snakesAlive < EnemyConfig.snake.maxAlive) {
      this.snakeTimer = EnemyConfig.snake.spawnInterval;
      const trees = this.ctx.river.treesNear(scrollX + GAME_WIDTH + 140, 135, 160).filter((t) => t.alive);
      if (trees.length > 0) {
        const tree = this.rng.pick(trees);
        this.track(new Snake(this.ctx, tree.x + this.rng.range(-14, 14), tree.y + this.rng.range(2, 8)));
      }
    }
  }

  /** Adds an externally built enemy (the boss, its escorts) to the roster. */
  add(e: EnemyBase): void {
    this.track(e);
  }

  /** Piranha escorts for the boss fight. */
  spawnPiranhasAt(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = new Piranha(this.ctx, x + this.rng.range(-30, 30), y + this.rng.range(-24, 24));
      const tier = tierForNight(this.currentNight);
      p.applyTier(tier.healthMult, tier.tint);
      this.track(p);
    }
  }

  private track(e: EnemyBase): void {
    const original = e.die.bind(e);
    e.die = () => {
      // Neutral fish don't count toward the tally.
      if (!e.dead && e.kind !== 'fish') this.killed += 1;
      original();
    };
    this.enemies.push(e);
  }

  aliveCount(): number {
    return this.enemies.length;
  }

  /** Enemies within melee arc test / projectile hit tests. */
  each(cb: (e: EnemyBase) => void): void {
    for (const e of this.enemies) if (!e.dead) cb(e);
  }

  private spawn(kind: 'piranha' | 'mosquito' | 'crocodile', scrollX: number): void {
    // Spawn just off-screen, biased ahead of the raft (enemies come at you).
    const ahead = this.rng.chance(0.65);
    const x = ahead ? scrollX + GAME_WIDTH + 20 : scrollX - 30;
    const wp = this.ctx.river.randomWaterPoint(this.rng, x, x + 10, 12);
    let e: EnemyBase;
    if (kind === 'piranha') e = new Piranha(this.ctx, wp.x, wp.y);
    else if (kind === 'mosquito') e = new Mosquito(this.ctx, wp.x, wp.y);
    else e = new Crocodile(this.ctx, wp.x, wp.y);
    // Later nights breed tougher stock: red-eyed, then purple, then striped
    // (and in endless mode, ever tougher beyond that).
    const tier = tierForNight(this.currentNight, this.endless);
    e.applyTier(tier.healthMult, tier.tint);
    this.track(e);
  }

  destroy(): void {
    for (const e of this.enemies) e.sprite.destroy();
    this.enemies = [];
  }
}
