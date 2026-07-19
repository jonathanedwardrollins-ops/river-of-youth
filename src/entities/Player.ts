import Phaser from 'phaser';
import { ArmorConfig, CurrentConfig, PlayerConfig } from '../config/BalanceConfig';
import { GAME_HEIGHT } from '../config/GameConfig';
import { eventBus, GameEvent } from '../core/EventBus';
import type { RaftManager } from '../raft/RaftManager';
import type { RiverChunkManager } from '../world/RiverChunkManager';

export type MoveState = 'raft' | 'swim' | 'land';

export interface PlayerInput {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
}

/**
 * The expedition explorer. Moves independently of the raft, rides it while
 * standing on it, swims in the channel, and walks the banks.
 */
export class Player {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  state: MoveState = 'raft';
  health = PlayerConfig.maxHealth;
  maxHealth = PlayerConfig.maxHealth;
  invuln = 0;
  dead = false;
  facing: 'up' | 'down' | 'left' | 'right' = 'down';
  /** Difficulty scaling on incoming damage (easy mode halves it). */
  damageTakenMult = 1;
  /** Dev-mode cheat: treat water as solid ground. */
  walkOnWater = false;
  /** Armor look suffix ('' = unarmored); selects the recolored sprite set. */
  private skinSuffix = '';
  /** Armor effects (set via applyArmor). */
  private armorReduction = 0;
  private armorSpeedMult = 1;
  /** Knockback velocity decays quickly. */
  private kx = 0;
  private ky = 0;

  constructor(
    private scene: Phaser.Scene,
    private raft: RaftManager,
    private river: RiverChunkManager,
    x: number,
    y: number
  ) {
    this.shadow = scene.add.image(x, y + 6, 'shadow').setDepth(5.5);
    this.sprite = scene.add.sprite(x, y, 'player-down', 0).setDepth(6);
  }

  get x(): number {
    return this.sprite.x;
  }
  get y(): number {
    return this.sprite.y;
  }

  /**
   * @param raftDx raft movement this frame (applied while standing on it)
   * @param wheelPos when set, the player is at the helm: pinned to the wheel,
   *                 WASD goes to the ship instead of their feet.
   */
  update(
    dt: number,
    input: PlayerInput,
    raftDx: number,
    raftDy: number,
    wheelPos: { x: number; y: number } | null
  ): void {
    if (this.dead) return;
    this.invuln = Math.max(0, this.invuln - dt);

    if (wheelPos) {
      this.sprite.setPosition(wheelPos.x, wheelPos.y - 3);
      this.state = 'raft';
      this.updateAnimation({ ...input, moveX: 0, moveY: 0 });
      this.shadow.setPosition(this.sprite.x, this.sprite.y + 6).setVisible(true);
      return;
    }

    // Ride the raft.
    if (this.state === 'raft') {
      this.sprite.x += raftDx;
      this.sprite.y += raftDy;
    }

    // Movement speed by state. Diagonals are normalized so they aren't faster.
    let speed = PlayerConfig.walkSpeed * this.armorSpeedMult;
    if (this.state === 'swim') speed = PlayerConfig.swimSpeed * this.armorSpeedMult;
    let mx = input.moveX;
    let my = input.moveY;
    const mlen = Math.hypot(mx, my);
    if (mlen > 1) {
      mx /= mlen;
      my /= mlen;
    }

    let nx = this.sprite.x + mx * speed * dt + this.kx * dt;
    let ny = this.sprite.y + my * speed * dt + this.ky * dt;
    this.kx *= Math.exp(-8 * dt);
    this.ky *= Math.exp(-8 * dt);

    // Structures block walking on the raft.
    if (this.raft.blockedByStructure(nx, ny)) {
      if (!this.raft.blockedByStructure(nx, this.sprite.y)) ny = this.sprite.y;
      else if (!this.raft.blockedByStructure(this.sprite.x, ny)) nx = this.sprite.x;
      else {
        nx = this.sprite.x;
        ny = this.sprite.y;
      }
    }

    ny = Phaser.Math.Clamp(ny, 8, GAME_HEIGHT - 8);
    this.sprite.setPosition(nx, ny);

    // Swimmers drift with the current.
    if (this.state === 'swim') {
      this.sprite.x += CurrentConfig.swimmerDrift * dt;
    }

    this.updateState();
    this.updateAnimation(input);
    this.shadow.setPosition(this.sprite.x, this.sprite.y + 6);
    this.shadow.setVisible(this.state !== 'swim');
  }

  private updateState(): void {
    const { x, y } = this.sprite;
    if (this.raft.isOnRaft(x, y)) this.state = 'raft';
    else if (this.river.isLand(x, y) || this.walkOnWater) this.state = 'land';
    else this.state = 'swim';
  }

  private updateAnimation(input: PlayerInput): void {
    // Face the aim point (mouse), matching combat orientation.
    const dx = input.aimX - this.sprite.x;
    const dy = input.aimY - this.sprite.y;
    if (Math.abs(dx) > Math.abs(dy)) this.facing = dx >= 0 ? 'right' : 'left';
    else this.facing = dy >= 0 ? 'down' : 'up';

    const moving = input.moveX !== 0 || input.moveY !== 0;
    if (this.state === 'swim') {
      this.sprite.play(`player-swim${this.skinSuffix}`, true);
      return;
    }
    const dir =
      this.facing === 'down'
        ? 'down'
        : this.facing === 'up'
          ? 'up'
          : this.facing === 'right'
            ? 'side'
            : 'side-l';
    if (moving) this.sprite.play(`player-${dir}-walk${this.skinSuffix}`, true);
    else {
      this.sprite.anims.stop();
      this.sprite.setTexture(`player-${dir}${this.skinSuffix}`, 0);
    }
  }

  /** Swaps to a (pre-generated) armor look. */
  setSkin(suffix: string): void {
    this.skinSuffix = suffix;
    if (!this.dead) {
      this.sprite.anims.stop();
      this.sprite.setTexture(`player-down${suffix}`, 0);
    }
  }

  /** Applies armor levels: hat = health, shirt = padding, shoes = speed. */
  applyArmor(hat: number, shirt: number, shoes: number): void {
    const newMax = PlayerConfig.maxHealth + hat * ArmorConfig.hatHpPerLevel;
    const gained = newMax - this.maxHealth;
    this.maxHealth = newMax;
    if (gained > 0) this.health += gained;
    this.armorReduction = shirt * ArmorConfig.shirtReductionPerLevel;
    this.armorSpeedMult = 1 + shoes * ArmorConfig.shoesSpeedPerLevel;
    eventBus.emit(GameEvent.PlayerHealthChanged, { health: this.health, max: this.maxHealth });
  }

  takeDamage(amount: number, fromX: number, fromY: number, cause: string): void {
    if (this.dead || this.invuln > 0) return;
    // Difficulty scaling, then armor padding (never below 1).
    amount = Math.max(1, Math.round(amount * this.damageTakenMult));
    if (this.armorReduction > 0) {
      amount = Math.max(1, Math.round(amount * (1 - this.armorReduction)));
    }
    this.health = Math.max(0, this.health - amount);
    this.invuln = PlayerConfig.invulnSeconds;
    const ang = Math.atan2(this.sprite.y - fromY, this.sprite.x - fromX);
    this.kx = Math.cos(ang) * PlayerConfig.knockback;
    this.ky = Math.sin(ang) * PlayerConfig.knockback;
    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(80, () => this.sprite.clearTint());
    this.scene.tweens.add({
      targets: this.sprite,
      alpha: { from: 0.4, to: 1 },
      duration: 120,
      repeat: 3
    });
    eventBus.emit(GameEvent.PlayerHealthChanged, { health: this.health, max: this.maxHealth });
    if (this.health <= 0) this.die(cause);
  }

  heal(amount: number): void {
    this.health = Math.min(this.maxHealth, this.health + amount);
    eventBus.emit(GameEvent.PlayerHealthChanged, { health: this.health, max: this.maxHealth });
  }

  die(cause: string): void {
    if (this.dead) return;
    this.dead = true;
    this.sprite.anims.stop();
    this.sprite.setTexture('player-dead');
    this.scene.tweens.add({ targets: this.sprite, alpha: 0.7, angle: 0, duration: 600 });
    eventBus.emit(GameEvent.PlayerDied, { cause });
  }

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
  }
}
