/** Data-driven crafting recipes offered by traders. */

export interface Recipe {
  id: string;
  name: string;
  inputs: Array<{ itemId: string; qty: number }>;
  output: { itemId: string; qty: number };
  /** Extra coin fee, if any. */
  coinCost: number;
  blurb: string;
}

/**
 * Masts and sails used to be crafted here; they are now raised directly on
 * the shipyard grid (Upgrade Boat), where you can see where they will sit.
 */
const recipes: Recipe[] = [
  {
    id: 'arrows-from-wood',
    name: 'Whittle Arrows',
    inputs: [{ itemId: 'wood', qty: 1 }],
    output: { itemId: 'arrow', qty: 4 },
    coinCost: 1,
    blurb: 'One log, one coin, four shafts — fletched fine and flying fast.'
  }
];

export const RecipeRegistry = {
  all: (): readonly Recipe[] => recipes,
  get: (id: string) => recipes.find((r) => r.id === id)
};

export interface InventoryLike {
  countOf(itemId: string): number;
  remove(itemId: string, qty: number): number;
  add(itemId: string, qty: number): number;
}

/** Pure recipe validation, shared by the trader UI and tests. */
export function canCraft(recipe: Recipe, inv: InventoryLike, coins: number): boolean {
  if (coins < recipe.coinCost) return false;
  return recipe.inputs.every((i) => inv.countOf(i.itemId) >= i.qty);
}

/**
 * Executes a craft. Returns false (and changes nothing) when inputs are
 * missing or the output doesn't fit in the inventory.
 */
export function craft(recipe: Recipe, inv: InventoryLike, coins: number): { ok: boolean; coins: number } {
  if (!canCraft(recipe, inv, coins)) return { ok: false, coins };
  for (const input of recipe.inputs) inv.remove(input.itemId, input.qty);
  const added = inv.add(recipe.output.itemId, recipe.output.qty);
  if (added < recipe.output.qty) {
    // Roll back: refund inputs, remove partial output.
    inv.remove(recipe.output.itemId, added);
    for (const input of recipe.inputs) inv.add(input.itemId, input.qty);
    return { ok: false, coins };
  }
  return { ok: true, coins: coins - recipe.coinCost };
}
