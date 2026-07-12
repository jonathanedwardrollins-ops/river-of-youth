import { ItemDef, ItemRegistry } from '../items/ItemRegistry';
import { SHIP_ARMS, TraderPersonality } from '../config/BalanceConfig';

/** Does this brother stock the item at all? Ship arms are Blaine-only. */
export function stocksItem(p: TraderPersonality, def: ItemDef): boolean {
  if (def.buyValue === undefined) return false;
  if (SHIP_ARMS.includes(def.id)) return p.armsDealer;
  return true;
}

/** Buy price after the brother's personal discounts. */
export function buyPriceFor(p: TraderPersonality, def: ItemDef): number {
  return Math.max(1, Math.round((def.buyValue ?? 0) * (p.discounts[def.id] ?? 1)));
}

/** Coins gained selling one unit to this brother. */
export function sellGainFor(p: TraderPersonality, def: ItemDef): number {
  return Math.max(1, Math.round(def.sellValue * p.sellMult));
}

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
    itemId: string,
    sellMult = 1
  ): number | null {
    if (inv.countOf(itemId) < 1) return null;
    inv.remove(itemId, 1);
    return coins + Math.max(1, Math.round(ItemRegistry.get(itemId).sellValue * sellMult));
  }
};
