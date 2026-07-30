import Phaser from 'phaser';
import type { Player } from '../Player';
import type { RaftManager } from '../../raft/RaftManager';
import type { RiverChunkManager } from '../../world/RiverChunkManager';

export type EnemyState =
  | 'spawn'
  | 'approach'
  | 'target'
  | 'attack'
  | 'recover'
  | 'retreat'
  /** Downed and reeling — used by the Guardian while its jaws hang open. */
  | 'stunned'
  | 'dead';

export interface EnemyContext {
  scene: Phaser.Scene;
  player: Player;
  raft: RaftManager;
  river: RiverChunkManager;
  /** Visual/audio feedback hooks provided by the scene. */
  onEnemyHitPlayer: (dmg: number, x: number, y: number) => void;
  onEnemyHitTile: (dmg: number, gx: number, gy: number) => void;
  /** A heavy strike rocked the whole boat (gator bite): scene reacts (FX). */
  onBoatShaken: (x: number, y: number) => void;
  onEnemyDied: (enemy: EnemyBase) => void;
  /** The Guardian was knocked down by cannon fire — its jaws are open. */
  onBossDowned?: (enemy: EnemyBase) => void;
  /** Today's trading post, if one stands (wildlife keeps its distance). */
  traderPos: () => { x: number; y: number } | null;
  sfx: (name: string) => void;
  shake: (intensity: number) => void;
}

/**
 * Shared enemy plumbing: health, FSM state, knockback, hit flash, death.
 * Subclasses implement per-state behavior in tick().
 */
export abstract class EnemyBase {
  sprite: Phaser.GameObjects.Sprite;
  state: EnemyState = 'spawn';
  health: number;
  stateTime = 0;
  dead = false;
  abstract readonly kind: string;
  /** True for tier-tinted (tougher) stock — worth a bounty bonus. */
  tiered = false;
  /** Regular enemies fade when left far behind; bosses do not. */
  cullable = true;
  protected kx = 0;
  protected ky = 0;
  /** Tier tint (1 color, or 4 corner colors for the striped tier). */
  private baseTint: number[] | null = null;

  constructor(
    protected ctx: EnemyContext,
    texture: string,
    x: number,
    y: number,
    health: number
  ) {
    this.health = health;
    this.sprite = ctx.scene.add.sprite(x, y, texture).setDepth(5.8);
  }

  get x(): number {
    return this.sprite.x;
  }
  get y(): number {
    return this.sprite.y;
  }

  setState(s: EnemyState): void {
    this.state = s;
    this.stateTime = 0;
  }

  update(dt: number): void {
    if (this.dead) return;
    this.stateTime += dt;
    this.sprite.x += this.kx * dt;
    this.sprite.y += this.ky * dt;
    this.kx *= Math.exp(-6 * dt);
    this.ky *= Math.exp(-6 * dt);
    this.tick(dt);
  }

  protected abstract tick(dt: number): void;

  /** Applies (or clears) the night-tier toughness tint and health multiplier. */
  applyTier(healthMult: number, tint: number[] | null): void {
    this.health = Math.round(this.health * healthMult);
    this.baseTint = tint;
    this.tiered = tint !== null;
    this.restoreTint();
  }

  protected restoreTint(): void {
    if (!this.baseTint) this.sprite.clearTint();
    else if (this.baseTint.length >= 4) {
      this.sprite.setTint(this.baseTint[0], this.baseTint[1], this.baseTint[2], this.baseTint[3]);
    } else {
      this.sprite.setTint(this.baseTint[0]);
    }
  }

  /** Shoves the creature away from a point (shared by hits and blasts). */
  protected knock(knockback: number, fromX: number, fromY: number): void {
    const ang = Math.atan2(this.y - fromY, this.x - fromX);
    this.kx += Math.cos(ang) * knockback;
    this.ky += Math.sin(ang) * knockback;
  }

  takeDamage(amount: number, knockback: number, fromX: number, fromY: number): void {
    if (this.dead) return;
    this.health -= amount;
    this.knock(knockback, fromX, fromY);
    this.sprite.setTintFill(0xffffff);
    this.ctx.scene.time.delayedCall(70, () => !this.dead && this.restoreTint());
    this.ctx.sfx('enemy-hit');
    if (this.health <= 0) this.die();
  }

  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.setState('dead');
    this.ctx.onEnemyDied(this);
    this.ctx.scene.tweens.add({
      targets: this.sprite,
      alpha: 0,
      angle: this.sprite.angle + 180,
      scaleY: 0.6,
      duration: 500,
      onComplete: () => this.sprite.destroy()
    });
  }

  /** Removes without death effects (day cleanup). */
  despawn(): void {
    if (this.dead) return;
    this.dead = true;
    this.ctx.scene.tweens.add({
      targets: this.sprite,
      alpha: 0,
      duration: 800,
      onComplete: () => this.sprite.destroy()
    });
  }

  protected moveToward(tx: number, ty: number, speed: number, dt: number): number {
    const ang = Math.atan2(ty - this.y, tx - this.x);
    this.sprite.x += Math.cos(ang) * speed * dt;
    this.sprite.y += Math.sin(ang) * speed * dt;
    this.sprite.setFlipX(Math.cos(ang) < 0);
    return Phaser.Math.Distance.Between(this.x, this.y, tx, ty);
  }

  /** Keeps aquatic enemies inside the water channel. */
  protected clampToWater(margin = 6): void {
    const top = this.ctx.river.bankY(this.x, 'top') + margin;
    const bot = this.ctx.river.bankY(this.x, 'bottom') - margin;
    this.sprite.y = Phaser.Math.Clamp(this.sprite.y, top, bot);
  }
}
