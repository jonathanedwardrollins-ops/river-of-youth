import Phaser from 'phaser';
import { EnemyBase, EnemyContext } from './EnemyBase';
import { EnemyConfig } from '../../config/BalanceConfig';

const CFG = EnemyConfig.piranha;

/**
 * Fast pack fish. Swims to an exposed raft edge and gnaws individual tiles;
 * takes a bite at a swimming player who gets close.
 */
export class Piranha extends EnemyBase {
  readonly kind = 'piranha';
  private targetCell: { gx: number; gy: number } | null = null;
  private biteTimer = 0;
  /** Optional bait position (thrown food); overrides other targets briefly. */
  baitUntil = 0;
  baitX = 0;
  baitY = 0;

  constructor(ctx: EnemyContext, x: number, y: number) {
    super(ctx, 'piranha', x, y, CFG.health);
    this.sprite.play('piranha-swim');
    this.setState('approach');
  }

  protected tick(dt: number): void {
    this.biteTimer = Math.max(0, this.biteTimer - dt);
    const now = this.ctx.scene.time.now;
    const playerSwimming = this.ctx.player.state === 'swim' && !this.ctx.player.dead;

    switch (this.state) {
      case 'spawn':
      case 'approach':
      case 'target': {
        // Priority: bait > nearby swimming player > raft edge tile.
        if (now < this.baitUntil) {
          const d = this.moveToward(this.baitX, this.baitY, CFG.speed, dt);
          if (d < 8) this.baitUntil = 0;
          break;
        }
        const pd = Phaser.Math.Distance.Between(this.x, this.y, this.ctx.player.x, this.ctx.player.y);
        if (playerSwimming && pd < 70) {
          const d = this.moveToward(this.ctx.player.x, this.ctx.player.y, CFG.speed, dt);
          if (d < 9 && this.biteTimer <= 0) this.bitePlayer();
          break;
        }
        const edge = this.ctx.raft.nearestEdgeCell(this.x, this.y);
        if (!edge) break;
        this.targetCell = { gx: edge.gx, gy: edge.gy };
        const d = this.moveToward(edge.x, edge.y, CFG.speed, dt);
        if (d < 11 && this.biteTimer <= 0) this.biteTile();
        break;
      }
      case 'attack':
        // Bites are instantaneous; attack state is just the chomp animation.
        if (this.stateTime > 0.3) {
          this.sprite.play('piranha-swim');
          this.setState('recover');
        }
        break;
      case 'recover':
        // Drift back a touch, then re-approach.
        this.sprite.x -= 20 * dt;
        if (this.stateTime > 0.6) this.setState('approach');
        break;
      case 'retreat':
        this.sprite.x -= CFG.speed * dt;
        break;
      case 'dead':
        break;
    }
    this.clampToWater();
  }

  private bitePlayer(): void {
    this.biteTimer = CFG.biteCooldown;
    this.sprite.play('piranha-bite');
    this.ctx.player.takeDamage(CFG.damage, this.x, this.y, 'eaten by piranhas');
    this.ctx.sfx('piranha-bite');
    this.setState('attack');
  }

  private biteTile(): void {
    if (!this.targetCell) return;
    this.biteTimer = CFG.biteCooldown;
    this.sprite.play('piranha-bite');
    this.ctx.onEnemyHitTile(CFG.tileDamage, this.targetCell.gx, this.targetCell.gy);
    this.ctx.sfx('piranha-bite');
    this.setState('attack');
  }
}
