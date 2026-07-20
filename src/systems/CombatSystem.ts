import Phaser from 'phaser';
import { ItemRegistry, OAR_WEAPON, WeaponStats } from '../items/ItemRegistry';
import { PlayerConfig } from '../config/BalanceConfig';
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
  /** Dynamite is lobbed by the scene (it owns the fuse + blast). */
  onDeployDynamite: (aimX: number, aimY: number) => boolean;
  toast: (text: string) => void;
}

/**
 * Mouse-aimed weapon use under the three-slot loadout: the permanent oar,
 * one carried weapon (cycled with the 2 key), and food. Nothing is thrown
 * any more except dynamite, which the scene detonates.
 */
export class CombatSystem {
  /**
   * The weapon the 2-slot currently holds (item id), or null when the oar
   * slot is active / nothing is owned. Set by the scene.
   */
  activeWeaponId: string | null = null;
  /** Landed hits before a hatchet breaks (difficulty-dependent). */
  hatchetDurability = 50;
  private cooldown = 0;

  constructor(
    private player: Player,
    private inventory: InventoryManager,
    private projectiles: ProjectileManager,
    private enemies: EnemyDirector,
    private hooks: CombatHooks
  ) {}

  /** The stats that would be used right now. */
  effectiveWeapon(): { stats: WeaponStats; itemId?: string } {
    if (this.activeWeaponId && this.inventory.countOf(this.activeWeaponId) > 0) {
      const def = ItemRegistry.get(this.activeWeaponId);
      if (def.weapon) return { stats: def.weapon, itemId: def.id };
      if (def.id === 'dynamite') {
        // Pseudo-stats: cadence for the lob; the scene does the rest.
        return { stats: { kind: 'melee', damage: 0, knockback: 0, cooldown: 0.8, range: 0 }, itemId: 'dynamite' };
      }
    }
    return { stats: OAR_WEAPON };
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

    if (itemId === 'dynamite') {
      if (this.hooks.onDeployDynamite(aimX, aimY)) this.cooldown = cooldown;
      return;
    }

    let angle = Math.atan2(aimY - this.player.y, aimX - this.player.x);
    if (swimming && stats.kind !== 'melee') {
      angle += (Math.random() - 0.5) * 2 * PlayerConfig.swimAimSpread;
    }

    if (stats.kind === 'melee') {
      // Melee swings snap to the eight compass directions.
      const swingAngle = Math.round(angle / (Math.PI / 4)) * (Math.PI / 4);
      const hitSomething = this.melee(stats, swingAngle, swimming);
      if (itemId === 'hatchet' && hitSomething) this.wearHatchet();
    } else {
      // Ranged: consume ammo; arrows fly exactly at the cursor.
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

  /**
   * Hatchets dull with use: each landed hit chips the one in hand; when it
   * breaks, the next hatchet in the stack comes out fresh.
   */
  private wearHatchet(): void {
    const idx = this.inventory.slots.findIndex((s) => s && s.itemId === 'hatchet');
    if (idx < 0) return;
    const stack = this.inventory.slots[idx]!;
    stack.durability = (stack.durability ?? this.hatchetDurability) - 1;
    if (stack.durability <= 0) {
      this.inventory.removeFromSlot(idx, 1);
      const remaining = this.inventory.slots[idx];
      if (remaining && remaining.itemId === 'hatchet') {
        remaining.durability = this.hatchetDurability;
        this.hooks.toast('Hatchet broke — drawing a fresh one');
      } else {
        this.hooks.toast('Your last hatchet broke!');
      }
      this.hooks.sfx('tile-destroyed');
    }
  }
}
