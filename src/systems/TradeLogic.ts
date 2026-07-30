import { ItemRegistry } from '../items/ItemRegistry';
import { ArmorConfig, TraderPersonality } from '../config/BalanceConfig';

/** One line in a brother's catalog. */
export interface StockEntry {
  /** Unique key within the day's stock. */
  key: string;
  label: string;
  icon: string;
  price: number;
  /** Inventory purchases: what lands in your pack. */
  itemId?: string;
  qty?: number;
  /** Non-inventory purchases handled by the scene. */
  special?: 'armor-hat' | 'armor-shirt' | 'armor-shoes';
}

/** Both brothers stock the essentials. */
const COMMON_STOCK: StockEntry[] = [
  { key: 'wood', label: 'Wood', icon: 'item-wood', price: 3, itemId: 'wood', qty: 1 },
  { key: 'food', label: 'Food', icon: 'item-food', price: 3, itemId: 'food', qty: 1 },
  { key: 'hatchet', label: 'Hatchet', icon: 'item-hatchet', price: 5, itemId: 'hatchet', qty: 1 }
];

/** Weapons and ammunition sold at the main counter. */
const ARMS_STOCK: StockEntry[] = [
  { key: 'sword', label: 'Sword', icon: 'item-sword', price: 20, itemId: 'sword', qty: 1 },
  { key: 'bow', label: 'Bow', icon: 'item-bow', price: 16, itemId: 'bow', qty: 1 },
  { key: 'arrows5', label: 'Arrows ×5', icon: 'item-arrow', price: 3, itemId: 'arrow', qty: 5 },
  { key: 'arrows10', label: 'Arrows ×10', icon: 'item-arrow', price: 5, itemId: 'arrow', qty: 10 },
  { key: 'balls5', label: 'Cannonballs ×5', icon: 'item-cannonball', price: 8, itemId: 'cannonball', qty: 5 },
  { key: 'balls10', label: 'Cannonballs ×10', icon: 'item-cannonball', price: 14, itemId: 'cannonball', qty: 10 },
  { key: 'dynamite3', label: 'Dynamite ×3', icon: 'item-dynamite', price: 9, itemId: 'dynamite', qty: 3 }
];

/**
 * Ship parts, bought and fitted inside the Upgrade Boat menu. Every one of
 * these is placed on the shipyard grid — the rigging included, since a sail
 * only hangs on a mast you have already raised.
 */
export const BOAT_STOCK: Array<{ key: string; label: string; icon: string; price: number; structureId: string }> = [
  { key: 'cannon', label: 'Cannon', icon: 'item-cannon', price: 28, structureId: 'cannon' },
  { key: 'autoxbow', label: 'Auto Crossbow', icon: 'item-crossbow', price: 20, structureId: 'mountedCrossbow' },
  { key: 'lantern', label: 'Lantern', icon: 'item-lantern', price: 10, structureId: 'lantern' },
  { key: 'mast', label: 'Raise a Mast', icon: 'item-mast', price: 10, structureId: 'mast' },
  { key: 'sail', label: 'Craft a Sail', icon: 'item-sail', price: 25, structureId: 'sailRig' }
];

/**
 * The main-counter catalog. Both brothers carry the full range; ship parts
 * and armor live in their own Upgrade menus.
 */
export function stockFor(personality: TraderPersonality): StockEntry[] {
  void personality;
  return [...COMMON_STOCK, ...ARMS_STOCK];
}

/** Price to raise an armor piece from its current level. */
export function armorUpgradePrice(currentLevel: number): number {
  return ArmorConfig.basePrice + currentLevel * ArmorConfig.pricePerLevel;
}

/** Pure buy/sell transaction helpers — no Phaser, unit-testable. */
export const Trade = {
  /** Returns new coin balance or null if the purchase fails. */
  buy(
    inv: { add(id: string, qty: number): number; remove(id: string, qty: number): number },
    coins: number,
    itemId: string,
    price: number,
    qty = 1
  ): number | null {
    if (coins < price) return null;
    const added = inv.add(itemId, qty);
    if (added < qty) {
      // All-or-nothing: a bundle that doesn't fit is handed back.
      if (added > 0) inv.remove(itemId, added);
      return null;
    }
    return coins - price;
  },
  /** Returns new coin balance or null if the player has none to sell. */
  sell(
    inv: { remove(id: string, qty: number): number; countOf(id: string): number },
    coins: number,
    itemId: string,
    sellMult = 1
  ): number | null {
    if (inv.countOf(itemId) < 1) return null;
    inv.remove(itemId, 1);
    return coins + Math.max(1, Math.round(ItemRegistry.get(itemId).sellValue * sellMult));
  }
};
