/**
 * Pure inventory logic: slot stacks, capacity from raft size, and stack->tile
 * assignment for physical representation / loss on tile destruction.
 * No Phaser imports — unit-testable.
 */
import { InventoryCapacityTable, MAX_SLOTS, MAX_STACK } from '../config/BalanceConfig';
import { ItemRegistry } from '../items/ItemRegistry';

export interface SlotStack {
  itemId: string;
  qty: number;
  /** Remaining uses for wear-based tools (hatchet). Undefined = fresh. */
  durability?: number;
}

export interface InventorySnapshot {
  slots: Array<SlotStack | null>;
  capacity: number;
  selected: number;
}

export function capacityForTiles(tileCount: number): number {
  let slots = InventoryCapacityTable[0].slots;
  for (const row of InventoryCapacityTable) {
    if (tileCount >= row.minTiles) slots = row.slots;
  }
  return Math.min(slots, MAX_SLOTS);
}

export class InventoryManager {
  /** Fixed-size array; indexes >= capacity are locked. */
  readonly slots: Array<SlotStack | null> = new Array(MAX_SLOTS).fill(null);
  capacity: number;
  selected = 0;
  onChanged?: () => void;

  constructor(initialTiles = 4) {
    this.capacity = capacityForTiles(initialTiles);
  }

  snapshot(): InventorySnapshot {
    return {
      slots: this.slots.map((s) => (s ? { ...s } : null)),
      capacity: this.capacity,
      selected: this.selected
    };
  }

  countOf(itemId: string): number {
    return this.slots.reduce((sum, s) => (s?.itemId === itemId ? sum + s.qty : sum), 0);
  }

  /**
   * Adds up to qty items. Returns how many were actually added.
   * No item type may exceed MAX_STACK in total across the whole hold.
   */
  add(itemId: string, qty: number): number {
    const def = ItemRegistry.get(itemId);
    const stackCap = Math.min(def.stackSize, MAX_STACK);
    // Hard ceiling per item type, however many slots it is spread across.
    const roomForType = Math.max(0, MAX_STACK - this.countOf(itemId));
    qty = Math.min(qty, roomForType);
    if (qty <= 0) return 0;
    let remaining = qty;
    // Fill existing stacks first.
    for (let i = 0; i < this.capacity && remaining > 0; i++) {
      const s = this.slots[i];
      if (s && s.itemId === itemId && s.qty < stackCap) {
        const take = Math.min(stackCap - s.qty, remaining);
        s.qty += take;
        remaining -= take;
      }
    }
    // Then open new slots.
    for (let i = 0; i < this.capacity && remaining > 0; i++) {
      if (!this.slots[i]) {
        const take = Math.min(stackCap, remaining);
        this.slots[i] = { itemId, qty: take };
        remaining -= take;
      }
    }
    if (remaining !== qty) this.onChanged?.();
    return qty - remaining;
  }

  /** Removes up to qty items (from later slots first). Returns removed count. */
  remove(itemId: string, qty: number): number {
    let remaining = qty;
    for (let i = this.slots.length - 1; i >= 0 && remaining > 0; i--) {
      const s = this.slots[i];
      if (s && s.itemId === itemId) {
        const take = Math.min(s.qty, remaining);
        s.qty -= take;
        remaining -= take;
        if (s.qty <= 0) this.slots[i] = null;
      }
    }
    if (remaining !== qty) this.onChanged?.();
    return qty - remaining;
  }

  /** Removes from a specific slot. Returns the removed stack portion. */
  removeFromSlot(index: number, qty: number): SlotStack | null {
    const s = this.slots[index];
    if (!s) return null;
    const take = Math.min(qty, s.qty);
    s.qty -= take;
    const out = { itemId: s.itemId, qty: take };
    if (s.qty <= 0) this.slots[index] = null;
    this.onChanged?.();
    return out;
  }

  selectedStack(): SlotStack | null {
    return this.slots[this.selected] ?? null;
  }

  select(index: number): void {
    if (index >= 0 && index < this.capacity) {
      this.selected = index;
      this.onChanged?.();
    }
  }

  /**
   * Applies a new raft tile count. Stacks that no longer fit are evicted and
   * returned so the scene can drop them into the river.
   */
  setCapacityForTiles(tileCount: number): SlotStack[] {
    const newCap = capacityForTiles(tileCount);
    const evicted: SlotStack[] = [];
    if (newCap < this.capacity) {
      for (let i = newCap; i < this.slots.length; i++) {
        const s = this.slots[i];
        if (s) {
          evicted.push(s);
          this.slots[i] = null;
        }
      }
      if (this.selected >= newCap) this.selected = 0;
    }
    this.capacity = newCap;
    this.onChanged?.();
    return evicted;
  }

  occupiedSlots(): number[] {
    const out: number[] = [];
    this.slots.forEach((s, i) => {
      if (s) out.push(i);
    });
    return out;
  }
}
