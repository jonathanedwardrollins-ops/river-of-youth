import Phaser from 'phaser';
import type { WeaponStats } from '../items/ItemRegistry';
import type { EnemyDirector } from './enemies/EnemyDirector';
import type { EnemyBase } from './enemies/EnemyBase';

interface Projectile {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  traveled: number;
  stats: WeaponStats;
  /** Item id restored when a recoverable projectile lands. */
  recoverAs?: string;
  /** Thrown food becomes bait where it lands. */
  baitOnLand?: boolean;
  /** Enemies already skewered by a piercing shot (hit once each). */
  pierced: Set<EnemyBase>;
  dead: boolean;
}

export interface ProjectileHooks {
  onHitEnemy: (enemy: EnemyBase, dmg: number, x: number, y: number) => void;
  onLanded: (x: number, y: number, recoverAs?: string, bait?: boolean) => void;
}

/** Manually integrated projectiles with radial hit tests against enemies. */
export class ProjectileManager {
  private list: Projectile[] = [];

  constructor(
    private scene: Phaser.Scene,
    private enemies: EnemyDirector,
    private hooks: ProjectileHooks
  ) {}

  fire(
    x: number,
    y: number,
    angle: number,
    stats: WeaponStats,
    opts: { recoverAs?: string; baitOnLand?: boolean } = {}
  ): void {
    const speed = stats.projectileSpeed ?? 180;
    const sprite = this.scene.add
      .image(x, y, stats.projectileTexture ?? 'proj-arrow')
      .setDepth(6.2)
      .setRotation(angle);
    this.list.push({
      sprite,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      traveled: 0,
      stats,
      recoverAs: opts.recoverAs,
      baitOnLand: opts.baitOnLand,
      pierced: new Set(),
      dead: false
    });
  }

  update(dt: number): void {
    for (const p of this.list) {
      if (p.dead) continue;
      const dx = p.vx * dt;
      const dy = p.vy * dt;
      p.sprite.x += dx;
      p.sprite.y += dy;
      p.traveled += Math.hypot(dx, dy);
      // Hit test
      let hit: EnemyBase | null = null;
      this.enemies.each((e) => {
        if (hit || p.pierced.has(e)) return;
        const r = e.kind === 'crocodile' ? 14 : e.kind === 'mosquito' ? 6 : 7;
        if (Phaser.Math.Distance.Between(p.sprite.x, p.sprite.y, e.x, e.y) < r) hit = e;
      });
      if (hit) {
        this.hooks.onHitEnemy(hit, p.stats.damage, p.sprite.x, p.sprite.y);
        (hit as EnemyBase).takeDamage(p.stats.damage, p.stats.knockback, p.sprite.x - dx, p.sprite.y - dy);
        if (p.stats.piercing) {
          // Arrows and bolts run clean through and keep flying.
          p.pierced.add(hit);
        } else {
          this.land(p, false);
          continue;
        }
      }
      if (p.traveled >= p.stats.range) this.land(p, true);
    }
    this.list = this.list.filter((p) => !p.dead);
  }

  private land(p: Projectile, intact: boolean): void {
    p.dead = true;
    this.hooks.onLanded(p.sprite.x, p.sprite.y, intact ? p.recoverAs : undefined, p.baitOnLand);
    p.sprite.destroy();
  }

  destroy(): void {
    for (const p of this.list) p.sprite.destroy();
    this.list = [];
  }
}
