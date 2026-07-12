import Phaser from 'phaser';
import { EnemyBase, EnemyContext } from './EnemyBase';
import { EnemyConfig } from '../../config/BalanceConfig';

const CFG = EnemyConfig.fish;

/**
 * Neutral river fish. Meanders with the current, darts away from swimmers.
 * Spear one (or shoot it) for food. Never attacks; doesn't count as a kill.
 */
export class Fish extends EnemyBase {
  readonly kind = 'fish';
  private wanderAngle = Math.random() * Math.PI * 2;

  constructor(ctx: EnemyContext, x: number, y: number) {
    super(ctx, 'fish', x, y, CFG.health);
    this.sprite.play('fish-swim');
    this.sprite.setDepth(4.2); // just under floating pickups
    this.setState('approach');
  }

  protected tick(dt: number): void {
    const player = this.ctx.player;
    const pd = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);

    if (pd < CFG.fleeRadius && player.state === 'swim') {
      const away = Math.atan2(this.y - player.y, this.x - player.x);
      this.sprite.x += Math.cos(away) * CFG.fleeSpeed * dt;
      this.sprite.y += Math.sin(away) * CFG.fleeSpeed * dt;
      this.sprite.setFlipX(Math.cos(away) < 0);
    } else {
      this.wanderAngle += (Math.random() - 0.5) * 1.5 * dt;
      this.sprite.x += Math.cos(this.wanderAngle) * CFG.speed * dt;
      this.sprite.y += Math.sin(this.wanderAngle) * CFG.speed * dt;
      this.sprite.setFlipX(Math.cos(this.wanderAngle) < 0);
    }
    this.clampToWater(8);
  }
}
