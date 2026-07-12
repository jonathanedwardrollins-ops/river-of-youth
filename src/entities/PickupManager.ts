import Phaser from 'phaser';
import { ItemRegistry } from '../items/ItemRegistry';
import { CurrentConfig } from '../config/BalanceConfig';
import type { RiverChunkManager } from '../world/RiverChunkManager';

export interface Pickup {
  sprite: Phaser.GameObjects.Image;
  itemId: string;
  qty: number;
  floating: boolean;
  age: number;
  /** While set (scene time ms), piranhas treat this pickup as bait. */
  baitUntil: number;
  /** Not collectable before this time — lets dropped items leave your hands. */
  graceUntil: number;
  /** Anchored pickups (gold on rocks) neither drift nor age out. */
  anchored: boolean;
  bobSeed: number;
  dead: boolean;
}

/**
 * Physical items in the world: floating in the river (drifting with the
 * current) or resting on the banks. Collected by touch.
 */
export class PickupManager {
  list: Pickup[] = [];

  constructor(
    private scene: Phaser.Scene,
    private river: RiverChunkManager
  ) {}

  spawn(
    itemId: string,
    x: number,
    y: number,
    qty = 1,
    opts: { bait?: boolean; anchored?: boolean } = {}
  ): Pickup {
    const def = ItemRegistry.get(itemId);
    const floating = this.river.isWater(x, y);
    const sprite = this.scene.add.image(x, y, def.worldSprite).setDepth(4.5);
    const p: Pickup = {
      sprite,
      itemId,
      qty,
      floating,
      age: 0,
      baitUntil: opts.bait ? this.scene.time.now + 6000 : 0,
      graceUntil: 0,
      anchored: opts.anchored ?? false,
      bobSeed: Math.random() * 10,
      dead: false
    };
    this.list.push(p);
    return p;
  }

  /** Tumble a dropped stack off the raft into the water. */
  spawnDropped(itemId: string, x: number, y: number, qty: number): void {
    const p = this.spawn(itemId, x, y, qty);
    p.graceUntil = this.scene.time.now + 2500;
    this.scene.tweens.add({
      targets: p.sprite,
      y: y + 10 + Math.random() * 8,
      x: x + (Math.random() - 0.5) * 16,
      angle: (Math.random() - 0.5) * 180,
      duration: 400,
      ease: 'Cubic.Out',
      onComplete: () => p.sprite.setAngle(0)
    });
  }

  update(dt: number, scrollX: number, currentMult = 1): void {
    const t = this.scene.time.now / 1000;
    for (const p of this.list) {
      if (p.dead) continue;
      p.age += dt;
      if (p.floating && !p.anchored) {
        p.sprite.x += CurrentConfig.itemDrift * currentMult * dt;
        p.sprite.y += Math.sin(t * 2 + p.bobSeed) * 2 * dt;
        if (p.age > CurrentConfig.pickupLifetime) {
          this.fadeOut(p);
          continue;
        }
      }
      // Cull anything far behind the camera.
      if (p.sprite.x < scrollX - 80) {
        p.dead = true;
        p.sprite.destroy();
      }
    }
    this.list = this.list.filter((p) => !p.dead);
  }

  private fadeOut(p: Pickup): void {
    p.dead = true;
    this.scene.tweens.add({
      targets: p.sprite,
      alpha: 0,
      duration: 600,
      onComplete: () => p.sprite.destroy()
    });
  }

  /** First collectable pickup overlapping a point, or null. */
  collectAt(x: number, y: number, radius: number): Pickup | null {
    const now = this.scene.time.now;
    for (const p of this.list) {
      if (p.dead || p.graceUntil > now) continue;
      if (Phaser.Math.Distance.Between(x, y, p.sprite.x, p.sprite.y) < radius) {
        return p;
      }
    }
    return null;
  }

  remove(p: Pickup): void {
    p.dead = true;
    p.sprite.destroy();
    this.list = this.list.filter((q) => q !== p);
  }

  /** Nearest active bait pickup (for piranha redirection). */
  activeBait(now: number): { x: number; y: number } | null {
    for (const p of this.list) {
      if (!p.dead && p.baitUntil > now) return { x: p.sprite.x, y: p.sprite.y };
    }
    return null;
  }

  destroy(): void {
    for (const p of this.list) p.sprite.destroy();
    this.list = [];
  }
}
