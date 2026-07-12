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
import { Trade, stockFor } from '../src/systems/TradeLogic';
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

describe('the two brothers', () => {
  const blaine = stockFor(TraderPersonalities.Blaine);
  const thayne = stockFor(TraderPersonalities.Thayne);
  const keys = (s: typeof blaine) => s.map((e) => e.key);

  it('both stock the basics: wood, food, hatchet', () => {
    for (const stock of [blaine, thayne]) {
      expect(keys(stock)).toEqual(expect.arrayContaining(['wood', 'food', 'hatchet']));
    }
  });

  it('only Blaine carries ship gear; only Thayne carries personal gear', () => {
    expect(keys(blaine)).toEqual(expect.arrayContaining(['cannon', 'balls5', 'balls10', 'mast', 'sail', 'plating']));
    expect(keys(blaine)).not.toEqual(expect.arrayContaining(['sword']));
    expect(keys(thayne)).toEqual(
      expect.arrayContaining(['sword', 'bow', 'arrows5', 'arrows10', 'armor-hat', 'armor-shirt', 'armor-shoes'])
    );
    expect(keys(thayne)).not.toEqual(expect.arrayContaining(['cannon']));
  });

  it('arrows come in bundles: 5 for 3c, 10 for 5c', () => {
    const a5 = thayne.find((e) => e.key === 'arrows5')!;
    const a10 = thayne.find((e) => e.key === 'arrows10')!;
    expect(a5.qty).toBe(5);
    expect(a5.price).toBe(3);
    expect(a10.qty).toBe(10);
    expect(a10.price).toBe(5);
  });

  it('cannonballs come in 5s and 10s', () => {
    expect(blaine.find((e) => e.key === 'balls5')!.qty).toBe(5);
    expect(blaine.find((e) => e.key === 'balls10')!.qty).toBe(10);
  });

  it('brothers alternate days', async () => {
    const { traderForDay } = await import('../src/config/BalanceConfig');
    expect(traderForDay(1)).toBe('Thayne');
    expect(traderForDay(2)).toBe('Blaine');
    expect(traderForDay(3)).toBe('Thayne');
  });

  it('bundle purchases are all-or-nothing', () => {
    const inv = new InventoryManager(1); // 2 slots
    inv.add('wood', 20);
    inv.add('cloth', 20); // full
    expect(Trade.buy(inv, 100, 'arrow', 3, 5)).toBeNull();
    expect(inv.countOf('arrow')).toBe(0); // nothing left behind
  });

  it('no brother stocks spears (removed) or raw ore', () => {
    for (const stock of [blaine, thayne]) {
      expect(stock.some((e) => e.itemId === 'spear')).toBe(false);
      expect(stock.some((e) => e.itemId === 'gold')).toBe(false);
    }
    expect(ItemRegistry.has('spear')).toBe(false);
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
  it('hatchets last 50 hits and cost 5 coins', () => {
    expect(HatchetConfig.durability).toBe(50);
    expect(ItemRegistry.get('hatchet').buyValue).toBe(5);
    // Selling must not print money against the 5c buy price.
    expect(ItemRegistry.get('hatchet').sellValue).toBeLessThan(5);
  });

  it('hatchets stack to 5 in one slot', () => {
    expect(ItemRegistry.get('hatchet').stackSize).toBe(5);
    const inv = new InventoryManager(17);
    expect(inv.add('hatchet', 5)).toBe(5);
    expect(inv.occupiedSlots()).toHaveLength(1);
  });
});

describe('ore, armor and rock hazards', () => {
  it('ore values: copper 4, silver 8, gold 12', () => {
    expect(ItemRegistry.get('copper').sellValue).toBe(4);
    expect(ItemRegistry.get('silver').sellValue).toBe(8);
    expect(ItemRegistry.get('gold').sellValue).toBe(12);
  });

  it('gold never rolls before day 3', async () => {
    const { OreConfig } = await import('../src/config/BalanceConfig');
    expect(OreConfig.weightsEarly.gold).toBe(0);
    expect(OreConfig.goldFromDay).toBe(3);
    expect(OreConfig.weightsLate.gold).toBeGreaterThan(0);
  });

  it('armor upgrade prices climb with level', async () => {
    const { armorUpgradePrice } = await import('../src/systems/TradeLogic');
    expect(armorUpgradePrice(0)).toBe(8);
    expect(armorUpgradePrice(1)).toBe(14);
    expect(armorUpgradePrice(2)).toBe(20);
  });

  it('a rock touch destroys a plain tile but a reinforced plank survives one', async () => {
    const { RockConfig } = await import('../src/config/BalanceConfig');
    expect(RockConfig.tileDamage).toBeGreaterThanOrEqual(RaftConfig.tileMaxHealth);
    expect(RockConfig.tileDamage).toBeLessThan(RaftConfig.strongTileHealth);
    expect(RockConfig.suctionStrength).toBeGreaterThan(0);
  });

  it('arrows pierce; food does not', () => {
    expect(ItemRegistry.get('bow').weapon?.piercing).toBe(true);
    expect(ItemRegistry.get('crossbow').weapon?.piercing).toBe(true);
    expect(ItemRegistry.get('food').weapon?.piercing).toBeFalsy();
  });

  it('gators bite fast and back off long', () => {
    expect(EnemyConfig.crocodile.latchSeconds).toBeLessThanOrEqual(0.6);
    expect(EnemyConfig.crocodile.retreatSeconds).toBeGreaterThan(1.5);
  });
});

describe('bounties and the unlosable lantern', () => {
  it('hostiles pay bounties, crocs pay most, fish pay nothing', async () => {
    const { BountyConfig } = await import('../src/config/BalanceConfig');
    expect(BountyConfig.coins.crocodile).toBeGreaterThan(BountyConfig.coins.piranha);
    expect(BountyConfig.coins.fish).toBe(0);
    expect(BountyConfig.tierBonus).toBeGreaterThan(0);
  });

  it('the lantern is indestructible; other structures are not', async () => {
    const { StructureDefs, StructureManager } = await import('../src/raft/StructureManager');
    expect(StructureDefs.lantern.indestructible).toBe(true);
    expect(StructureDefs.cannon.indestructible).toBeFalsy();
    // Damage passes clean through a lantern to the tile beneath.
    const s = new StructureManager();
    s.place('lantern', '0,0');
    const result = s.absorbDamage('0,0', 8);
    expect(result.leftover).toBe(8);
    expect(result.broke).toBe(false);
    expect(s.at('0,0')?.def.id).toBe('lantern');
  });

  it('first gun is affordable: milestone + a modest night covers the crossbow', async () => {
    const { MilestoneConfig, BountyConfig } = await import('../src/config/BalanceConfig');
    const { stockFor } = await import('../src/systems/TradeLogic');
    const { TraderPersonalities, StartingLoadout } = await import('../src/config/BalanceConfig');
    const xbow = stockFor(TraderPersonalities.Blaine).find((e) => e.key === 'autoxbow')!;
    // Two days of caches + one gentle night's bounties + starting purse.
    const twoDays = 2 * MilestoneConfig.rewardCoins * 1.7;
    const night1 = 2 * BountyConfig.coins.piranha + BountyConfig.coins.mosquito;
    expect(StartingLoadout.coins + twoDays + night1).toBeGreaterThanOrEqual(xbow.price);
  });
});
