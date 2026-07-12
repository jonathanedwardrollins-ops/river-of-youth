import Phaser from 'phaser';
import { EnemyBase, EnemyContext } from './EnemyBase';
import { EnemyConfig } from '../../config/BalanceConfig';

const CFG = EnemyConfig.snake;

/**
 * Coiled by the trees, guarding the timber. Ignores everything until a
 * landed player steps close — then a fast, short strike and a slither back.
 */
export class Snake extends EnemyBase {
  readonly kind = 'snake';
  private homeX: number;
  private homeY: number;
  private strikeDirX = 0;
  private strikeDirY = 0;

  constructor(ctx: EnemyContext, x: number, y: number) {
    super(ctx, 'snake', x, y, CFG.health);
    this.homeX = x;
    this.homeY = y;
    this.sprite.play('snake-coil');
    this.setState('approach');
  }

  protected tick(dt: number): void {
    const player = this.ctx.player;
    const pd = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
    const playerAshore = player.state === 'land' && !player.dead;

    switch (this.state) {
      case 'spawn':
      case 'approach': {
        // Coiled at home; the faintest sway.
        this.sprite.x = this.homeX + Math.sin(this.stateTime * 2) * 0.5;
        if (playerAshore && pd < CFG.aggroRadius) {
          const ang = Math.atan2(player.y - this.y, player.x - this.x);
          this.strikeDirX = Math.cos(ang);
          this.strikeDirY = Math.sin(ang);
          this.sprite.setFlipX(this.strikeDirX < 0);
          this.setState('attack');
          this.ctx.sfx('mosquito-buzz');
        }
        break;
      }
      case 'attack': {
        this.sprite.x += this.strikeDirX * CFG.strikeSpeed * dt;
        this.sprite.y += this.strikeDirY * CFG.strikeSpeed * dt;
        if (pd < 8 && playerAshore) {
          player.takeDamage(CFG.damage, this.x, this.y, 'bitten by a snake');
          this.setState('recover');
        } else if (this.stateTime > CFG.strikeSeconds) {
          this.setState('recover');
        }
        break;
      }
      case 'recover': {
        // Slither back to its tree.
        const d = this.moveToward(this.homeX, this.homeY, CFG.strikeSpeed * 0.5, dt);
        if (d < 3 || this.stateTime > CFG.recoverSeconds) this.setState('approach');
        break;
      }
      case 'target':
      case 'retreat':
      case 'dead':
        break;
    }
  }
}
