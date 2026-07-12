import Phaser from 'phaser';
import { EnemyBase, EnemyContext } from './EnemyBase';
import { EnemyConfig, LanternConfig } from '../../config/BalanceConfig';

const CFG = EnemyConfig.mosquito;

/**
 * Oversized bloodsucker. Flies over water and raft alike, weaves erratically
 * toward the player, and pokes for light damage. Hard to hit on purpose.
 */
export class Mosquito extends EnemyBase {
  readonly kind = 'mosquito';
  private biteTimer = 0;
  private wobbleSeed = Math.random() * 1000;

  constructor(ctx: EnemyContext, x: number, y: number) {
    super(ctx, 'mosquito', x, y, CFG.health);
    this.sprite.play('mosquito-fly');
    this.sprite.setDepth(6.5); // above the raft and player: it flies
    this.setState('approach');
  }

  protected tick(dt: number): void {
    this.biteTimer = Math.max(0, this.biteTimer - dt);
    const t = this.ctx.scene.time.now / 1000 + this.wobbleSeed;
    const player = this.ctx.player;

    switch (this.state) {
      case 'spawn':
      case 'approach':
      case 'target': {
        if (player.dead) {
          this.setState('retreat');
          break;
        }
        // Erratic weave layered on top of pursuit.
        const jx = Math.sin(t * 7.3) * CFG.jitter;
        const jy = Math.cos(t * 5.1) * CFG.jitter;
        const ang = Math.atan2(player.y - this.y, player.x - this.x);
        this.sprite.x += (Math.cos(ang) * CFG.speed + jx * 0.4) * dt;
        this.sprite.y += (Math.sin(ang) * CFG.speed + jy * 0.4) * dt;
        // Bugs hate lantern light: shy away from lit decks.
        for (const inst of this.ctx.raft.structures.all()) {
          if (inst.def.ability !== 'light') continue;
          const [lgx, lgy] = inst.cellKey.split(',').map(Number);
          const lc = this.ctx.raft.cellCenter(lgx, lgy);
          const ld = Phaser.Math.Distance.Between(this.x, this.y, lc.x, lc.y);
          const shy = LanternConfig.radius * LanternConfig.mosquitoShyRadius;
          if (ld < shy && ld > 0.01) {
            const away = Math.atan2(this.y - lc.y, this.x - lc.x);
            const push = CFG.speed * 1.4 * (1 - ld / shy);
            this.sprite.x += Math.cos(away) * push * dt;
            this.sprite.y += Math.sin(away) * push * dt;
          }
        }
        this.sprite.setFlipX(Math.cos(ang) < 0);
        const d = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
        if (d < 8 && this.biteTimer <= 0) {
          this.biteTimer = CFG.biteCooldown;
          player.takeDamage(CFG.damage, this.x, this.y, 'drained by a mosquito');
          this.ctx.sfx('mosquito-buzz');
          this.setState('recover');
        }
        break;
      }
      case 'recover': {
        // Dart away after a bite.
        const away = Math.atan2(this.y - player.y, this.x - player.x);
        this.sprite.x += Math.cos(away) * CFG.speed * 1.6 * dt;
        this.sprite.y += Math.sin(away) * CFG.speed * 1.6 * dt;
        if (this.stateTime > 0.8) this.setState('approach');
        break;
      }
      case 'retreat':
        this.sprite.y -= CFG.speed * dt;
        break;
      case 'attack':
      case 'dead':
        break;
    }
  }
}
