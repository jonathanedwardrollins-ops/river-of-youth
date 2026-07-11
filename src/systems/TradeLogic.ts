import { ItemRegistry } from '../items/ItemRegistry';

/** Pure buy/sell transaction helpers — no Phaser, unit-testable. */
export const Trade = {
  /** Returns new coin balance or null if the purchase fails. */
  buy(
    inv: { add(id: string, qty: number): number },
    coins: number,
    itemId: string,
    price: number
  ): number | null {
    if (coins < price) return null;
    const added = inv.add(itemId, 1);
    if (added < 1) return null;
    return coins - price;
  },
  /** Returns new coin balance or null if the player has none to sell. */
  sell(
    inv: { remove(id: string, qty: number): number; countOf(id: string): number },
    coins: number,
    itemId: string
  ): number | null {
    if (inv.countOf(itemId) < 1) return null;
    inv.remove(itemId, 1);
    return coins + ItemRegistry.get(itemId).sellValue;
  }
};
