import Phaser from 'phaser';
import { EnemyBase, EnemyContext } from './EnemyBase';
import { EnemyConfig } from '../../config/BalanceConfig';

const CFG = EnemyConfig.boar;

/**
 * Shore predator. Roots around near the trees by day; charges anyone who
 * wanders ashore. Never enters the water — the banks are its turf.
 */
export class Boar extends EnemyBase {
  readonly kind = 'boar';
  private homeX: number;
  private homeY: number;
  private wanderAngle = Math.random() * Math.PI * 2;
  private chargeTimer = 0;
  private chargeDirX = 0;
  private chargeDirY = 0;

  constructor(ctx: EnemyContext, x: number, y: number) {
    super(ctx, 'boar', x, y, CFG.health);
    this.homeX = x;
    this.homeY = y;
    this.sprite.play('boar-walk');
    this.setState('approach');
  }

  protected tick(dt: number): void {
    this.chargeTimer = Math.max(0, this.chargeTimer - dt);
    const player = this.ctx.player;
    const playerAshore = player.state === 'land' && !player.dead;
    const pd = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);

    switch (this.state) {
      case 'spawn':
      case 'approach': {
        // Rooting around near home.
        this.wanderAngle += (Math.random() - 0.5) * 2 * dt;
        // Drift back toward home if it strays.
        const homeDist = Phaser.Math.Distance.Between(this.x, this.y, this.homeX, this.homeY);
        if (homeDist > 40) {
          this.wanderAngle = Math.atan2(this.homeY - this.y, this.homeX - this.x);
        }
        this.moveOnLand(Math.cos(this.wanderAngle), Math.sin(this.wanderAngle), CFG.wanderSpeed, dt);
        if (playerAshore && pd < CFG.aggroRadius && this.chargeTimer <= 0) {
          const ang = Math.atan2(player.y - this.y, player.x - this.x);
          this.chargeDirX = Math.cos(ang);
          this.chargeDirY = Math.sin(ang);
          this.setState('attack');
          this.ctx.sfx('croc-latch');
        }
        break;
      }
      case 'attack': {
        // Committed charge — but it bends toward the prey as it runs.
        // Sidestepping still works; standing on the line does not.
        if (playerAshore) {
          const want = Math.atan2(player.y - this.y, player.x - this.x);
          const cur = Math.atan2(this.chargeDirY, this.chargeDirX);
          const turned = Phaser.Math.Angle.RotateTo(cur, want, CFG.chargeTurnRate * dt);
          this.chargeDirX = Math.cos(turned);
          this.chargeDirY = Math.sin(turned);
        }
        this.moveOnLand(this.chargeDirX, this.chargeDirY, CFG.chargeSpeed, dt);
        if (pd < 10 && !player.dead && player.state === 'land') {
          player.takeDamage(CFG.damage, this.x, this.y, 'gored by a boar');
          this.chargeTimer = CFG.chargeCooldown;
          this.setState('recover');
        } else if (this.stateTime > 1.2) {
          this.chargeTimer = CFG.chargeCooldown;
          this.setState('recover');
        }
        break;
      }
      case 'recover':
        // Quick snort and wheel-around — it stays on task.
        if (this.stateTime > 0.35) this.setState('approach');
        break;
      case 'target':
      case 'retreat':
      case 'dead':
        break;
    }
  }

  /** Moves, refusing to step into the river. */
  private moveOnLand(dx: number, dy: number, speed: number, dt: number): void {
    const nx = this.x + dx * speed * dt;
    const ny = this.y + dy * speed * dt;
    if (this.ctx.river.isLand(nx, ny)) {
      this.sprite.setPosition(nx, ny);
    } else if (this.ctx.river.isLand(this.x, ny)) {
      this.sprite.setPosition(this.x, ny);
    } else if (this.ctx.river.isLand(nx, this.y)) {
      this.sprite.setPosition(nx, this.y);
    } else {
      this.wanderAngle += Math.PI / 2;
    }
    this.sprite.setFlipX(dx < 0);
  }
}
