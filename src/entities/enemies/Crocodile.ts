import Phaser from 'phaser';
import { EnemyBase, EnemyContext } from './EnemyBase';
import { EnemyConfig } from '../../config/BalanceConfig';

const CFG = EnemyConfig.crocodile;

/**
 * The night's heavyweight, fighting in passes: charge the hull, take one
 * bite, then back well off before wheeling around for the next run.
 */
export class Crocodile extends EnemyBase {
  readonly kind = 'crocodile';
  private targetCell: { gx: number; gy: number } | null = null;
  private latchedCell: { gx: number; gy: number } | null = null;
  private retreatAngle = 0;

  constructor(ctx: EnemyContext, x: number, y: number) {
    super(ctx, 'croc', x, y, CFG.health);
    this.sprite.play('croc-swim');
    this.setState('approach');
  }

  protected tick(dt: number): void {
    const player = this.ctx.player;
    const playerVulnerable = (player.state === 'swim' || player.state === 'land') && !player.dead;

    switch (this.state) {
      case 'spawn':
      case 'approach': {
        // Charge: prefer a swimming player within reach, otherwise a raft edge.
        if (playerVulnerable && player.state === 'swim') {
          const d = this.moveToward(player.x, player.y, CFG.speed, dt);
          if (d < 14) this.strikePlayer();
          break;
        }
        const edge = this.ctx.raft.nearestEdgeCell(this.x, this.y);
        if (!edge) break;
        this.targetCell = { gx: edge.gx, gy: edge.gy };
        const d = this.moveToward(edge.x, edge.y, CFG.speed, dt);
        if (d < 14) {
          this.latchedCell = this.targetCell;
          this.setState('target'); // brief wind-up against the hull
          this.sprite.play('croc-swim');
          this.ctx.sfx('croc-latch');
        }
        break;
      }
      case 'target': {
        // Short telegraph pressed against the tile, then the bite.
        if (this.latchedCell) {
          const c = this.ctx.raft.cellCenter(this.latchedCell.gx, this.latchedCell.gy);
          this.sprite.x = Phaser.Math.Linear(this.sprite.x, c.x + (this.x < c.x ? -14 : 14), 0.25);
          this.sprite.y = Phaser.Math.Linear(this.sprite.y, c.y, 0.25);
        }
        this.sprite.x += Math.sin(this.stateTime * 40) * 0.3;
        if (this.stateTime >= CFG.latchSeconds) this.strikeTile();
        break;
      }
      case 'attack':
        if (this.stateTime > 0.4) {
          this.sprite.play('croc-swim');
          this.beginRetreat();
        }
        break;
      case 'retreat': {
        // Back off from the boat before wheeling around again.
        this.sprite.x += Math.cos(this.retreatAngle) * CFG.retreatSpeed * dt;
        this.sprite.y += Math.sin(this.retreatAngle) * CFG.retreatSpeed * dt;
        this.sprite.setFlipX(Math.cos(this.retreatAngle) < 0);
        if (this.stateTime > CFG.retreatSeconds) this.setState('approach');
        break;
      }
      case 'recover':
        if (this.stateTime > 0.6) this.setState('approach');
        break;
      case 'dead':
        break;
    }
    if (this.state !== 'target') this.clampToWater(8);
  }

  /** Turn tail: swim away from the raft's center. */
  private beginRetreat(): void {
    const b = this.ctx.raft.grid.count > 0 ? this.ctx.raft.grid.bounds() : null;
    const cx = b ? this.ctx.raft.x + ((b.minX + b.maxX + 1) / 2) * 16 : this.x - 40;
    const cy = b ? this.ctx.raft.y + ((b.minY + b.maxY + 1) / 2) * 16 : this.y;
    this.retreatAngle = Math.atan2(this.y - cy, this.x - cx);
    this.setState('retreat');
  }

  private strikePlayer(): void {
    this.sprite.play('croc-bite');
    this.ctx.player.takeDamage(CFG.damage, this.x, this.y, 'caught by a crocodile');
    this.ctx.sfx('croc-strike');
    this.ctx.shake(0.012);
    this.setState('attack');
  }

  private strikeTile(): void {
    if (!this.latchedCell) return;
    this.sprite.play('croc-bite');
    // A near-swimming player caught beside the bite also takes damage.
    const c = this.ctx.raft.cellCenter(this.latchedCell.gx, this.latchedCell.gy);
    const pd = Phaser.Math.Distance.Between(c.x, c.y, this.ctx.player.x, this.ctx.player.y);
    if (pd < 14 && this.ctx.player.state !== 'raft') {
      this.ctx.player.takeDamage(CFG.damage, this.x, this.y, 'caught by a crocodile');
    }
    this.ctx.onEnemyHitTile(CFG.tileDamage, this.latchedCell.gx, this.latchedCell.gy);
    // The whole boat rocks: deckhands get hurt and hurled into the river.
    this.ctx.onBoatShaken(c.x, c.y);
    this.ctx.sfx('croc-strike');
    this.ctx.shake(0.02);
    this.latchedCell = null;
    this.setState('attack');
  }

  /** Gators flinch hard when struck: extra recoil, and a wind-up is broken. */
  takeDamage(amount: number, knockback: number, fromX: number, fromY: number): void {
    super.takeDamage(amount, knockback * CFG.hitRecoilMult, fromX, fromY);
    if (!this.dead && this.state === 'target') {
      this.latchedCell = null;
      this.beginRetreat();
    }
  }
}
