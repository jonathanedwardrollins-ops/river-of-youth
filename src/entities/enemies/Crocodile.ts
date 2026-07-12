import Phaser from 'phaser';
import { EnemyBase, EnemyContext } from './EnemyBase';
import { EnemyConfig } from '../../config/BalanceConfig';

const CFG = EnemyConfig.crocodile;

/**
 * The night's heavyweight. Approaches in plain sight, latches onto a raft
 * edge tile (or a swimming player), then strikes hard with screen shake.
 */
export class Crocodile extends EnemyBase {
  readonly kind = 'crocodile';
  private targetCell: { gx: number; gy: number } | null = null;
  private latchedCell: { gx: number; gy: number } | null = null;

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
        // Prefer a swimming player within reach, otherwise a raft edge.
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
          this.setState('target'); // latched, winding up
          this.sprite.play('croc-swim');
          this.ctx.sfx('croc-latch');
        }
        break;
      }
      case 'target': {
        // Latched to the tile: hold position against the raft, then strike.
        if (this.latchedCell) {
          const c = this.ctx.raft.cellCenter(this.latchedCell.gx, this.latchedCell.gy);
          this.sprite.x = Phaser.Math.Linear(this.sprite.x, c.x + (this.x < c.x ? -14 : 14), 0.2);
          this.sprite.y = Phaser.Math.Linear(this.sprite.y, c.y, 0.2);
        }
        // Telegraph: shiver slightly.
        this.sprite.x += Math.sin(this.stateTime * 40) * 0.3;
        if (this.stateTime >= CFG.latchSeconds) this.strikeTile();
        break;
      }
      case 'attack':
        if (this.stateTime > 0.5) {
          this.sprite.play('croc-swim');
          this.setState('recover');
        }
        break;
      case 'recover':
        // Sink back and circle before the next lunge.
        this.sprite.x -= CFG.speed * 0.8 * dt;
        this.sprite.y += Math.sin(this.stateTime * 2) * 10 * dt;
        if (this.stateTime > 2.2) this.setState('approach');
        break;
      case 'retreat':
        this.sprite.x -= CFG.speed * 1.2 * dt;
        break;
      case 'dead':
        break;
    }
    if (this.state !== 'target') this.clampToWater(8);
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

  /** Gators flinch hard when struck: extra recoil, and a latch is broken. */
  takeDamage(amount: number, knockback: number, fromX: number, fromY: number): void {
    super.takeDamage(amount, knockback * CFG.hitRecoilMult, fromX, fromY);
    if (!this.dead && this.state === 'target') {
      this.latchedCell = null;
      this.setState('recover');
    }
  }
}
