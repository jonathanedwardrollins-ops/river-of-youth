import Phaser from 'phaser';
import { ItemRegistry, OAR_WEAPON, SPEAR_MELEE, WeaponStats } from '../items/ItemRegistry';
import { HatchetConfig, PlayerConfig } from '../config/BalanceConfig';
import type { Player } from '../entities/Player';
import type { InventoryManager } from './InventoryManager';
import type { ProjectileManager } from '../entities/ProjectileManager';
import type { EnemyDirector } from '../entities/enemies/EnemyDirector';
import type { EnemyBase } from '../entities/enemies/EnemyBase';

export interface CombatHooks {
  sfx: (name: string) => void;
  onMeleeSwing: (x: number, y: number, angle: number) => void;
  onEnemyHit: (enemy: EnemyBase, dmg: number) => void;
  /** Melee swings can also chop standing trees. Returns true when one was struck. */
  onMeleeChop: (x: number, y: number, angle: number, stats: WeaponStats) => boolean;
  toast: (text: string) => void;
}

/**
 * Mouse-aimed weapon use. The permanent oar is the fallback weapon whenever
 * the selected slot holds nothing usable as a weapon (or the oar is
 * explicitly selected). Data-driven via WeaponStats.
 */
export class CombatSystem {
  /** True when the dedicated oar slot is selected (Q / Tab). */
  oarSelected = true;
  private cooldown = 0;

  constructor(
    private player: Player,
    private inventory: InventoryManager,
    private projectiles: ProjectileManager,
    private enemies: EnemyDirector,
    private hooks: CombatHooks
  ) {}

  /** The weapon that would fire right now, given selection and state. */
  effectiveWeapon(): { stats: WeaponStats; source: 'oar' | 'item'; itemId?: string } {
    if (!this.oarSelected) {
      const stack = this.inventory.selectedStack();
      if (stack) {
        const def = ItemRegistry.get(stack.itemId);
        if (def.weapon) return { stats: def.weapon, source: 'item', itemId: def.id };
      }
    }
    return { stats: OAR_WEAPON, source: 'oar' };
  }

  get isOarActive(): boolean {
    return this.effectiveWeapon().source === 'oar';
  }

  update(dt: number): void {
    this.cooldown = Math.max(0, this.cooldown - dt);
  }

  /** Left-click handler. aim in world coordinates. */
  attack(aimX: number, aimY: number): void {
    if (this.player.dead || this.cooldown > 0) return;
    const { stats, itemId } = this.effectiveWeapon();
    const swimming = this.player.state === 'swim';
    let cooldown = stats.cooldown;
    if (swimming) cooldown /= PlayerConfig.swimAttackRateMult;

    // Weapons point at the eight compass directions (45° steps).
    let angle = Math.atan2(aimY - this.player.y, aimX - this.player.x);
    angle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
    if (swimming && stats.kind !== 'melee') {
      angle += (Math.random() - 0.5) * 2 * PlayerConfig.swimAimSpread;
    }

    if (stats.kind === 'melee') {
      const hitSomething = this.melee(stats, angle, swimming);
      if (itemId === 'hatchet' && hitSomething) this.wearHatchet();
    } else if (stats.kind === 'thrown') {
      if (!itemId) return;
      // Spear used point-blank thrusts instead of throwing.
      if (itemId === 'spear' && this.nearestEnemyDist() < SPEAR_MELEE.range) {
        this.melee(SPEAR_MELEE, angle, swimming);
      } else {
        const removed = this.inventory.remove(itemId, 1);
        if (removed <= 0) return;
        this.projectiles.fire(this.player.x, this.player.y, angle, stats, {
          recoverAs: stats.recoverable ? itemId : undefined,
          baitOnLand: itemId === 'food'
        });
        this.hooks.sfx('throw');
      }
    } else {
      // Ranged: consume ammo.
      if (stats.ammo) {
        if (this.inventory.countOf(stats.ammo) <= 0) {
          this.hooks.toast(`No ${ItemRegistry.get(stats.ammo).name.toLowerCase()}s!`);
          this.hooks.sfx('empty');
          this.cooldown = 0.25;
          return;
        }
        this.inventory.remove(stats.ammo, 1);
      }
      this.projectiles.fire(this.player.x, this.player.y, angle, stats);
      this.hooks.sfx('shoot');
    }
    this.cooldown = cooldown;
  }

  /** Returns true when the swing connected with anything (enemy or tree). */
  private melee(stats: WeaponStats, angle: number, swimming: boolean): boolean {
    let dmg = stats.damage;
    if (swimming) dmg = Math.max(1, Math.round(dmg * PlayerConfig.swimMeleeDamageMult));
    const px = this.player.x;
    const py = this.player.y;
    this.hooks.onMeleeSwing(px, py, angle);
    this.hooks.sfx('swing');
    let hit = false;
    if ((stats.treeDamage ?? 0) > 0) {
      hit = this.hooks.onMeleeChop(px, py, angle, stats) || hit;
    }
    // Arc test: enemies within range and ±70° of the aim direction.
    this.enemies.each((e) => {
      const d = Phaser.Math.Distance.Between(px, py, e.x, e.y);
      const reach = stats.range + (e.kind === 'crocodile' ? 8 : 0);
      if (d > reach) return;
      const toEnemy = Math.atan2(e.y - py, e.x - px);
      const diff = Math.abs(Phaser.Math.Angle.Wrap(toEnemy - angle));
      if (diff > Phaser.Math.DegToRad(70)) return;
      e.takeDamage(dmg, stats.knockback, px, py);
      this.hooks.onEnemyHit(e, dmg);
      hit = true;
    });
    return hit;
  }

  /** Hatchets dull with use: each landed hit chips them; at zero they break. */
  private wearHatchet(): void {
    const idx = this.inventory.slots.findIndex((s) => s && s.itemId === 'hatchet');
    if (idx < 0) return;
    const stack = this.inventory.slots[idx]!;
    stack.durability = (stack.durability ?? HatchetConfig.durability) - 1;
    if (stack.durability <= 0) {
      this.inventory.removeFromSlot(idx, 1);
      this.hooks.toast('Your hatchet broke!');
      this.hooks.sfx('tile-destroyed');
    }
  }

  private nearestEnemyDist(): number {
    let best = Infinity;
    this.enemies.each((e) => {
      const d = Phaser.Math.Distance.Between(this.player.x, this.player.y, e.x, e.y);
      if (d < best) best = d;
    });
    return best;
  }
}
