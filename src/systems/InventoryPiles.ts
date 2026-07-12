import Phaser from 'phaser';
import { ItemRegistry } from '../items/ItemRegistry';
import { cellKey } from '../raft/RaftGrid';
import type { RaftManager } from '../raft/RaftManager';
import type { InventoryManager } from './InventoryManager';

/**
 * Physical representation of carried stacks: small piles sitting on the raft
 * tile each slot is assigned to. Piles grow at quantity thresholds and never
 * block movement. When a stack's tile is lost, the scene drops that stack.
 */
export class InventoryPiles {
  /** slot index -> raft cell key. */
  assignments = new Map<number, string>();
  private sprites: Phaser.GameObjects.Image[] = [];

  constructor(
    private raft: RaftManager,
    private inventory: InventoryManager
  ) {}

  /** Keeps assignments valid and visuals in sync. Call on any change. */
  refresh(): void {
    const tiles = this.raft.grid.all();
    const usedCells = new Set<string>();
    // Drop assignments whose tile no longer exists.
    for (const [slot, key] of [...this.assignments]) {
      const [gx, gy] = key.split(',').map(Number);
      if (!this.raft.grid.has(gx, gy) || !this.inventory.slots[slot]) {
        this.assignments.delete(slot);
      } else {
        usedCells.add(key);
      }
    }
    // Assign unhoused stacks to free tiles (spread out; reuse if crowded).
    for (const slot of this.inventory.occupiedSlots()) {
      if (this.assignments.has(slot)) continue;
      const free = tiles.filter((t) => !usedCells.has(cellKey(t.x, t.y)));
      const pool = free.length > 0 ? free : tiles;
      if (pool.length === 0) break;
      const tile = pool[slot % pool.length];
      const key = cellKey(tile.x, tile.y);
      this.assignments.set(slot, key);
      usedCells.add(key);
    }
    this.redraw();
  }

  /** Slots assigned to any of the given (lost) cells. */
  slotsOnCells(cellKeys: string[]): number[] {
    const lost = new Set(cellKeys);
    const out: number[] = [];
    for (const [slot, key] of this.assignments) {
      if (lost.has(key)) out.push(slot);
    }
    return out;
  }

  private redraw(): void {
    for (const s of this.sprites) s.destroy();
    this.sprites = [];
    // The scene may already be shutting down (game over race).
    if (!this.raft.container.scene) return;
    for (const [slot, key] of this.assignments) {
      const stack = this.inventory.slots[slot];
      if (!stack) continue;
      const [gx, gy] = key.split(',').map(Number);
      const def = ItemRegistry.get(stack.itemId);
      // Pile size steps with quantity: 1, 2 or 3 mini icons.
      const count = stack.qty >= 12 ? 3 : stack.qty >= 5 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const img = this.raft.container.scene.add
          .image(gx * 16 + 5 + i * 3, gy * 16 + 6 + (i % 2) * 3, def.icon)
          .setScale(0.7)
          .setDepth(0.5);
        this.raft.container.add(img);
        this.sprites.push(img);
      }
    }
  }

  destroy(): void {
    for (const s of this.sprites) s.destroy();
    this.sprites = [];
  }
}
