import Phaser from 'phaser';
import type { Player } from '../Player';
import type { RaftManager } from '../../raft/RaftManager';
import type { RiverChunkManager } from '../../world/RiverChunkManager';

export type EnemyState = 'spawn' | 'approach' | 'target' | 'attack' | 'recover' | 'retreat' | 'dead';

export interface EnemyContext {
  scene: Phaser.Scene;
  player: Player;
  raft: RaftManager;
  river: RiverChunkManager;
  /** Visual/audio feedback hooks provided by the scene. */
  onEnemyHitPlayer: (dmg: number, x: number, y: number) => void;
  onEnemyHitTile: (dmg: number, gx: number, gy: number) => void;
  onEnemyDied: (enemy: EnemyBase) => void;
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
  protected kx = 0;
  protected ky = 0;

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

  takeDamage(amount: number, knockback: number, fromX: number, fromY: number): void {
    if (this.dead) return;
    this.health -= amount;
    const ang = Math.atan2(this.y - fromY, this.x - fromX);
    this.kx += Math.cos(ang) * knockback;
    this.ky += Math.sin(ang) * knockback;
    this.sprite.setTintFill(0xffffff);
    this.ctx.scene.time.delayedCall(70, () => !this.dead && this.sprite.clearTint());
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
