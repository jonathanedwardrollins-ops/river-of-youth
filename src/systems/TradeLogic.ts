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
  special?: 'armor-hat' | 'armor-shirt' | 'armor-shoes' | 'hull-plating';
}

/** Both brothers stock the essentials. */
const COMMON_STOCK: StockEntry[] = [
  { key: 'wood', label: 'Wood', icon: 'item-wood', price: 3, itemId: 'wood', qty: 1 },
  { key: 'food', label: 'Food', icon: 'item-food', price: 3, itemId: 'food', qty: 1 },
  { key: 'hatchet', label: 'Hatchet', icon: 'item-hatchet', price: 5, itemId: 'hatchet', qty: 1 }
];

/** Blaine: everything for the ship. */
const SHIPWRIGHT_STOCK: StockEntry[] = [
  { key: 'mast', label: 'Mast', icon: 'item-mast', price: 10, itemId: 'mast', qty: 1 },
  { key: 'sail', label: 'Sail', icon: 'item-sail', price: 25, itemId: 'sail', qty: 1 },
  { key: 'cannon', label: 'Cannon', icon: 'item-cannon', price: 28, itemId: 'cannon', qty: 1 },
  { key: 'autoxbow', label: 'Auto Crossbow', icon: 'item-crossbow', price: 20, itemId: 'autocrossbow', qty: 1 },
  { key: 'lantern', label: 'Lantern', icon: 'item-lantern', price: 10, itemId: 'lantern', qty: 1 },
  { key: 'balls5', label: 'Cannonballs ×5', icon: 'item-cannonball', price: 8, itemId: 'cannonball', qty: 5 },
  { key: 'balls10', label: 'Cannonballs ×10', icon: 'item-cannonball', price: 14, itemId: 'cannonball', qty: 10 },
  { key: 'plating', label: 'Hull Plating', icon: 'item-wood', price: 30, special: 'hull-plating' }
];

/** Thayne: everything for the traveler. Armor prices grow with level. */
const OUTFITTER_STOCK: StockEntry[] = [
  { key: 'sword', label: 'Sword', icon: 'item-sword', price: 20, itemId: 'sword', qty: 1 },
  { key: 'bow', label: 'Bow', icon: 'item-bow', price: 16, itemId: 'bow', qty: 1 },
  { key: 'arrows5', label: 'Arrows ×5', icon: 'item-arrow', price: 3, itemId: 'arrow', qty: 5 },
  { key: 'arrows10', label: 'Arrows ×10', icon: 'item-arrow', price: 5, itemId: 'arrow', qty: 10 },
  { key: 'armor-hat', label: 'Hat', icon: 'armor-hat', price: 0, special: 'armor-hat' },
  { key: 'armor-shirt', label: 'Shirt', icon: 'armor-shirt', price: 0, special: 'armor-shirt' },
  { key: 'armor-shoes', label: 'Shoes', icon: 'armor-shoes', price: 0, special: 'armor-shoes' }
];

/**
 * The catalog a brother lays out. Both brothers now carry the full range
 * (armor prices resolved by the scene); their specialty is just the patter.
 */
export function stockFor(personality: TraderPersonality): StockEntry[] {
  void personality;
  return [...COMMON_STOCK, ...SHIPWRIGHT_STOCK, ...OUTFITTER_STOCK];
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
