import Phaser from 'phaser';
import { EnemyBase, EnemyContext } from './EnemyBase';
import { BossConfig } from '../../config/BalanceConfig';

/**
 * The Guardian of the Fountain — a loch monster ruling the lake at mile 100.
 * Fights in long arcs: circle, lunge, bite the hull, back off, and now and
 * then dive under (untouchable) to resurface on your flank. Small arms
 * barely dent it; cannon fire is what brings it down.
 */
export class LochNess extends EnemyBase {
  readonly kind = 'lochness';
  maxHealth: number;
  private diveTimer: number;
  private targetCell: { gx: number; gy: number } | null = null;
  private retreatAngle = 0;
  private surfaceAt: { x: number; y: number } | null = null;
  private ripple?: Phaser.GameObjects.Sprite;

  constructor(ctx: EnemyContext, x: number, y: number, health: number) {
    super(ctx, 'nessie', x, y, health);
    this.maxHealth = health;
    this.cullable = false;
    this.sprite.play('nessie-swim');
    this.sprite.setDepth(5.9);
    this.diveTimer = this.rngRange(BossConfig.diveIntervalRange);
    this.setState('approach');
  }

  private rngRange([a, b]: [number, number]): number {
    return a + Math.random() * (b - a);
  }

  get diving(): boolean {
    return this.state === 'spawn'; // 'spawn' doubles as the underwater state
  }

  protected tick(dt: number): void {
    const player = this.ctx.player;
    if (this.state !== 'spawn') this.diveTimer -= dt;

    switch (this.state) {
      case 'approach': {
        // Time to vanish beneath the surface?
        if (this.diveTimer <= 0) {
          this.beginDive();
          break;
        }
        // Prefer a swimming player, otherwise circle in on a hull edge.
        if (player.state === 'swim' && !player.dead) {
          const d = this.moveToward(player.x, player.y, BossConfig.lungeSpeed, dt);
          if (d < 18) {
            player.takeDamage(BossConfig.contactDamage, this.x, this.y, 'swallowed by the Guardian');
            this.beginRetreat();
          }
          break;
        }
        const edge = this.ctx.raft.nearestEdgeCell(this.x, this.y);
        if (!edge) break;
        this.targetCell = { gx: edge.gx, gy: edge.gy };
        const d = this.moveToward(edge.x, edge.y, BossConfig.swimSpeed, dt);
        if (d < 60) this.moveToward(edge.x, edge.y, BossConfig.lungeSpeed - BossConfig.swimSpeed, dt);
        if (d < 20) {
          this.setState('target'); // wind-up against the hull
          this.ctx.sfx('croc-latch');
        }
        break;
      }
      case 'target': {
        this.sprite.x += Math.sin(this.stateTime * 40) * 0.4;
        if (this.stateTime >= BossConfig.biteTelegraph) this.strikeTile();
        break;
      }
      case 'attack':
        if (this.stateTime > 0.4) this.beginRetreat();
        break;
      case 'retreat': {
        this.sprite.x += Math.cos(this.retreatAngle) * BossConfig.swimSpeed * 1.3 * dt;
        this.sprite.y += Math.sin(this.retreatAngle) * BossConfig.swimSpeed * 1.3 * dt;
        this.sprite.setFlipX(Math.cos(this.retreatAngle) < 0);
        if (this.stateTime > BossConfig.retreatSeconds) this.setState('recover'); // circle warily
        break;
      }
      case 'recover': {
        // Circling: keeps its distance, strafes around the ship, and shies
        // away from the player's side of the deck before the next charge.
        const ship = this.shipCenter();
        const away = Math.atan2(this.y - ship.y, this.x - ship.x);
        const orbit = away + Math.PI / 2;
        const d = Phaser.Math.Distance.Between(this.x, this.y, ship.x, ship.y);
        const radial = d < BossConfig.circleRadius ? 1 : -0.4; // hold the radius
        this.sprite.x += (Math.cos(away) * radial * 20 + Math.cos(orbit) * BossConfig.swimSpeed) * dt;
        this.sprite.y += (Math.sin(away) * radial * 20 + Math.sin(orbit) * BossConfig.swimSpeed) * dt;
        // Avoidance: drift extra distance from the player specifically.
        const pd = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
        if (pd < BossConfig.circleRadius * 0.8) {
          const flee = Math.atan2(this.y - player.y, this.x - player.x);
          this.sprite.x += Math.cos(flee) * 26 * dt;
          this.sprite.y += Math.sin(flee) * 26 * dt;
        }
        this.sprite.setFlipX(Math.cos(orbit) < 0);
        if (this.diveTimer <= 0) {
          this.beginDive();
        } else if (this.stateTime > BossConfig.circleSeconds) {
          this.setState('approach');
        }
        break;
      }
      case 'spawn': {
        // Underwater: only the ripple shows, gliding toward the ambush point.
        if (this.surfaceAt && this.ripple) {
          const d = Phaser.Math.Distance.Between(this.ripple.x, this.ripple.y, this.surfaceAt.x, this.surfaceAt.y);
          if (d > 4) {
            const ang = Math.atan2(this.surfaceAt.y - this.ripple.y, this.surfaceAt.x - this.ripple.x);
            this.ripple.x += Math.cos(ang) * BossConfig.lungeSpeed * dt;
            this.ripple.y += Math.sin(ang) * BossConfig.lungeSpeed * dt;
          }
        }
        if (this.stateTime >= BossConfig.diveSeconds) this.surface();
        break;
      }
      case 'dead':
        break;
    }
    if (this.state !== 'spawn') this.clampToWater(16);
  }

  private shipCenter(): { x: number; y: number } {
    const b = this.ctx.raft.grid.count > 0 ? this.ctx.raft.grid.bounds() : null;
    return {
      x: b ? this.ctx.raft.x + ((b.minX + b.maxX + 1) / 2) * 16 : this.x - 60,
      y: b ? this.ctx.raft.y + ((b.minY + b.maxY + 1) / 2) * 16 : this.y
    };
  }

  private strikeTile(): void {
    if (this.targetCell) {
      this.ctx.onEnemyHitTile(BossConfig.tileDamage, this.targetCell.gx, this.targetCell.gy);
      const c = this.ctx.raft.cellCenter(this.targetCell.gx, this.targetCell.gy);
      this.ctx.onBoatShaken(c.x, c.y);
    }
    this.ctx.sfx('croc-strike');
    this.ctx.shake(0.02);
    this.setState('attack');
  }

  private beginRetreat(): void {
    const b = this.ctx.raft.grid.count > 0 ? this.ctx.raft.grid.bounds() : null;
    const cx = b ? this.ctx.raft.x + ((b.minX + b.maxX + 1) / 2) * 16 : this.x - 60;
    const cy = b ? this.ctx.raft.y + ((b.minY + b.maxY + 1) / 2) * 16 : this.y;
    this.retreatAngle = Math.atan2(this.y - cy, this.x - cx);
    this.setState('retreat');
  }

  /** Slip under: untouchable, only a ripple betrays the approach. */
  private beginDive(): void {
    this.setState('spawn');
    this.sprite.setVisible(false);
    this.ctx.sfx('splash');
    // Ambush point: the far side of the ship.
    const b = this.ctx.raft.grid.count > 0 ? this.ctx.raft.grid.bounds() : null;
    const cx = b ? this.ctx.raft.x + ((b.minX + b.maxX + 1) / 2) * 16 : this.x;
    const cy = b ? this.ctx.raft.y + ((b.minY + b.maxY + 1) / 2) * 16 : this.y;
    const ang = Math.random() * Math.PI * 2;
    this.surfaceAt = { x: cx + Math.cos(ang) * 90, y: Phaser.Math.Clamp(cy + Math.sin(ang) * 60, 40, 230) };
    this.ripple = this.ctx.scene.add.sprite(this.x, this.y, 'rapids').setDepth(3.6).setAlpha(0.8);
    this.ripple.play('rapids-churn');
  }

  private surface(): void {
    if (this.ripple) {
      this.sprite.setPosition(this.ripple.x, this.ripple.y);
      this.ripple.destroy();
      this.ripple = undefined;
    }
    this.sprite.setVisible(true);
    this.surfaceAt = null;
    this.diveTimer = this.rngRange(BossConfig.diveIntervalRange);
    this.ctx.sfx('splash');
    this.ctx.shake(0.006);
    this.setState('approach');
  }

  /** Ancient hide: small arms are shrugged to a scratch; cannons hurt. */
  takeDamage(amount: number, knockback: number, fromX: number, fromY: number): void {
    if (this.diving) return; // untouchable below the surface
    const dealt = amount >= BossConfig.heavyHitThreshold ? amount : Math.min(amount, BossConfig.smallArmsCap);
    super.takeDamage(dealt, knockback * 0.1, fromX, fromY);
  }

  /** Death: the Guardian sinks, and something wonderful rises. */
  die(): void {
    if (this.dead) return;
    this.dead = true;
    this.setState('dead');
    this.ripple?.destroy();
    this.ctx.sfx('game-over');
    this.ctx.shake(0.02);
    this.ctx.onEnemyDied(this);
    this.ctx.scene.tweens.add({
      targets: this.sprite,
      y: this.sprite.y + 14,
      alpha: 0,
      scaleY: 0.5,
      duration: 1800,
      ease: 'Sine.In',
      onComplete: () => this.sprite.destroy()
    });
  }
}
