import { describe, expect, it } from 'vitest';
import {
  CurrentConfig,
  EnemyConfig,
  HatchetConfig,
  RaftConfig,
  StartingLoadout,
  TierConfig,
  TraderPersonalities,
  WorldGenConfig,
  tierForNight
} from '../src/config/BalanceConfig';
import { ItemRegistry } from '../src/items/ItemRegistry';
import { buyPriceFor, sellGainFor, stocksItem, Trade } from '../src/systems/TradeLogic';
import { InventoryManager } from '../src/systems/InventoryManager';
import { RaftGrid } from '../src/raft/RaftGrid';

describe('economy tuning', () => {
  it('starts with only 2 wood', () => {
    expect(StartingLoadout.wood).toBe(2);
  });

  it('wood costs 3 and sells for 2', () => {
    const wood = ItemRegistry.get('wood');
    expect(wood.buyValue).toBe(3);
    expect(wood.sellValue).toBe(2);
  });

  it('gold sells high and is never trader stock or river drift', () => {
    const gold = ItemRegistry.get('gold');
    expect(gold.sellValue).toBeGreaterThanOrEqual(10);
    expect(gold.buyValue).toBeUndefined();
    expect(WorldGenConfig.pickupWeights.some((w) => w.itemId === 'gold')).toBe(false);
  });

  it('drift goods float slower than the 22 px/s hull', () => {
    expect(CurrentConfig.itemDrift).toBeLessThan(RaftConfig.currentSpeed);
  });
});

describe('trader personalities', () => {
  const cannon = ItemRegistry.get('cannon');
  const wood = ItemRegistry.get('wood');

  it('only Blaine deals ship arms', () => {
    expect(stocksItem(TraderPersonalities.Blaine, cannon)).toBe(true);
    expect(stocksItem(TraderPersonalities.Wayne, cannon)).toBe(false);
    expect(stocksItem(TraderPersonalities.Zayne, ItemRegistry.get('cannonball'))).toBe(false);
  });

  it("Dwayne discounts provisions", () => {
    expect(buyPriceFor(TraderPersonalities.Dwayne, wood)).toBeLessThan(buyPriceFor(TraderPersonalities.Wayne, wood));
  });

  it('Zayne pays half again more on sales', () => {
    expect(sellGainFor(TraderPersonalities.Zayne, wood)).toBe(3); // 2 * 1.5
    const inv = new InventoryManager(17);
    inv.add('wood', 1);
    expect(Trade.sell(inv, 0, 'wood', TraderPersonalities.Zayne.sellMult)).toBe(3);
  });
});

describe('night tiers', () => {
  it('tier health multipliers only ever grow', () => {
    for (let i = 1; i < TierConfig.length; i++) {
      expect(TierConfig[i].healthMult).toBeGreaterThan(TierConfig[i - 1].healthMult);
    }
  });

  it('early nights are untiered; later nights are tinted and tougher', () => {
    expect(tierForNight(1).healthMult).toBe(1);
    expect(tierForNight(1).tint).toBeNull();
    expect(tierForNight(3).tint).not.toBeNull();
    expect(tierForNight(7).healthMult).toBeGreaterThanOrEqual(2.5);
    expect(tierForNight(7).tint!.length).toBe(4); // striped
  });
});

describe('gator bites and reinforced planks', () => {
  it('one bite breaks a base tile', () => {
    expect(EnemyConfig.crocodile.tileDamage).toBeGreaterThanOrEqual(RaftConfig.tileMaxHealth);
  });

  it('a reinforced plank survives exactly one bite', () => {
    expect(RaftConfig.strongTileHealth).toBeGreaterThan(EnemyConfig.crocodile.tileDamage);
    expect(RaftConfig.strongTileHealth).toBeLessThanOrEqual(EnemyConfig.crocodile.tileDamage * 2);
  });

  it('upgrading a tile raises its health pool once', () => {
    const g = new RaftGrid(0, 0, RaftConfig.tileMaxHealth);
    expect(g.upgradeTile(0, 0, RaftConfig.strongTileHealth)).toBe(true);
    expect(g.get(0, 0)?.maxHealth).toBe(RaftConfig.strongTileHealth);
    expect(g.upgradeTile(0, 0, 99)).toBe(false);
  });

  it('repair restores a damaged tile and refuses a healthy one', () => {
    const g = new RaftGrid(0, 0, 10);
    g.damageTile(0, 0, 4);
    expect(g.repairTile(0, 0)).toBe(true);
    expect(g.get(0, 0)?.health).toBe(10);
    expect(g.repairTile(0, 0)).toBe(false);
  });
});

describe('gear wear', () => {
  it('hatchets last 30 hits', () => {
    expect(HatchetConfig.durability).toBe(30);
  });
});
