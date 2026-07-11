import { EnemyBase, EnemyContext } from './EnemyBase';
import { Piranha } from './Piranha';
import { Mosquito } from './Mosquito';
import { Crocodile } from './Crocodile';
import { EncounterConfig } from '../../config/BalanceConfig';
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

  constructor(
    private ctx: EnemyContext,
    private rng: Rng
  ) {}

  startNight(night: number): void {
    this.active = true;
    this.nightElapsed = 0;
    this.spawnQueue = [];
    const bonus = EncounterConfig.perNightBonus;
    const base = EncounterConfig.night1;
    const n = night - 1;
    const piranhas = base.piranhas + Math.floor(bonus.piranhas * n);
    const mosquitoes = base.mosquitoes + Math.floor(bonus.mosquitoes * n);
    const crocs = base.crocodiles + Math.floor(bonus.crocodiles * n);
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

  update(dt: number, cameraScrollX: number): void {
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
    for (const e of this.enemies) e.update(dt);
    this.enemies = this.enemies.filter((e) => {
      if (e.dead && e.state === 'dead') return false;
      return !e.dead;
    });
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
    const original = e.die.bind(e);
    e.die = () => {
      if (!e.dead) this.killed += 1;
      original();
    };
    this.enemies.push(e);
  }

  destroy(): void {
    for (const e of this.enemies) e.sprite.destroy();
    this.enemies = [];
  }
}
