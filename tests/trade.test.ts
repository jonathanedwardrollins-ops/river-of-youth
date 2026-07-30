import { describe, expect, it } from 'vitest';
import { InventoryManager } from '../src/systems/InventoryManager';
import { Trade } from '../src/systems/TradeLogic';
import { RecipeRegistry, canCraft, craft } from '../src/items/RecipeRegistry';

describe('Trade.buy', () => {
  it('deducts coins and adds the item', () => {
    const inv = new InventoryManager(17);
    const coins = Trade.buy(inv, 10, 'wood', 2);
    expect(coins).toBe(8);
    expect(inv.countOf('wood')).toBe(1);
  });

  it('fails without enough coins', () => {
    const inv = new InventoryManager(17);
    expect(Trade.buy(inv, 1, 'wood', 2)).toBeNull();
    expect(inv.countOf('wood')).toBe(0);
  });

  it('fails when the inventory has no room', () => {
    const inv = new InventoryManager(1); // 2 slots
    inv.add('food', 40);
    expect(Trade.buy(inv, 100, 'wood', 2)).toBeNull();
  });
});

describe('Trade.sell', () => {
  it('removes the item and pays its sell value', () => {
    const inv = new InventoryManager(17);
    inv.add('cloth', 3);
    const coins = Trade.sell(inv, 0, 'cloth');
    expect(coins).toBe(2); // cloth sellValue
    expect(inv.countOf('cloth')).toBe(2);
  });

  it('fails when the player has none', () => {
    const inv = new InventoryManager(17);
    expect(Trade.sell(inv, 5, 'cloth')).toBeNull();
  });
});

describe('crafting: whittling arrows', () => {
  const recipe = RecipeRegistry.get('arrows-from-wood')!;

  it('validates timber and the coin fee', () => {
    const inv = new InventoryManager(17);
    expect(canCraft(recipe, inv, 10)).toBe(false); // no wood
    inv.add('wood', 1);
    expect(canCraft(recipe, inv, recipe.coinCost - 1)).toBe(false); // no fee
    expect(canCraft(recipe, inv, recipe.coinCost)).toBe(true);
  });

  it('consumes wood and produces a bundle of arrows', () => {
    const inv = new InventoryManager(17);
    inv.add('wood', 3);
    const result = craft(recipe, inv, 5);
    expect(result.ok).toBe(true);
    expect(inv.countOf('wood')).toBe(2);
    expect(inv.countOf('arrow')).toBe(recipe.output.qty);
    expect(result.coins).toBe(5 - recipe.coinCost);
  });

  it('changes nothing when the inputs are missing', () => {
    const inv = new InventoryManager(17);
    const result = craft(recipe, inv, 5);
    expect(result.ok).toBe(false);
    expect(inv.countOf('arrow')).toBe(0);
  });

  it('rolls back when the output does not fit', () => {
    const inv = new InventoryManager(1); // 2 slots, both filled by non-inputs
    inv.add('food', 20);
    inv.add('cloth', 20);
    expect(craft(recipe, inv, 5).ok).toBe(false);
    expect(inv.countOf('food')).toBe(20);
    expect(inv.countOf('cloth')).toBe(20);
  });

  it('masts and sails are no longer crafted — they are raised in the shipyard', () => {
    expect(RecipeRegistry.get('mast-from-wood')).toBeUndefined();
    expect(RecipeRegistry.get('sail-from-cloth')).toBeUndefined();
  });
});

describe('damage math sanity (config-driven)', () => {
  it('piranha kills take two oar hits', async () => {
    const { OAR_WEAPON } = await import('../src/items/ItemRegistry');
    const { EnemyConfig } = await import('../src/config/BalanceConfig');
    const hits = Math.ceil(EnemyConfig.piranha.health / OAR_WEAPON.damage);
    expect(hits).toBe(2);
  });

  it('crossbow one-shots a piranha', async () => {
    const { ItemRegistry } = await import('../src/items/ItemRegistry');
    const { EnemyConfig } = await import('../src/config/BalanceConfig');
    const xbow = ItemRegistry.get('crossbow').weapon!;
    expect(xbow.damage).toBeGreaterThanOrEqual(EnemyConfig.piranha.health);
  });
});
