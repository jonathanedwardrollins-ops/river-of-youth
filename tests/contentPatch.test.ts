import { describe, expect, it } from 'vitest';
import {
  CurrentConfig,
  DifficultyConfig,
  EnemyConfig,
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
  it('starts with enough wood for two planks at the 3-wood price', () => {
    expect(StartingLoadout.wood).toBeGreaterThanOrEqual(2 * 3);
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

  it('both brothers carry the same counter goods; ship parts live in the boat menu', async () => {
    const counter = ['wood', 'food', 'hatchet', 'sword', 'bow', 'arrows5', 'arrows10', 'balls5', 'balls10'];
    expect(keys(blaine)).toEqual(expect.arrayContaining(counter));
    expect(keys(thayne)).toEqual(expect.arrayContaining(counter));
    const { BOAT_STOCK } = await import('../src/systems/TradeLogic');
    const boatKeys = BOAT_STOCK.map((e) => e.key);
    expect(boatKeys).toEqual(expect.arrayContaining(['cannon', 'autoxbow', 'lantern', 'mast', 'sail']));
    // Hull plating is no longer an all-at-once purchase — it is per-plank.
    expect(boatKeys).not.toContain('plating');
  });

  it('shipyard: planks move without splitting the ship, cargo rules hold', async () => {
    const { RaftGrid } = await import('../src/raft/RaftGrid');
    // Line of three: core(0,0)-(1,0)-(2,0)
    const g = new RaftGrid(0, 0, 10);
    g.addTile(1, 0, 10);
    g.addTile(2, 0, 10);
    expect(g.canRemoveWithoutSplit(1, 0)).toBe(false); // middle would split
    expect(g.canRemoveWithoutSplit(2, 0)).toBe(true); // end is safe
    expect(g.moveTile(1, 0, 5, 5)).toBe(false); // split refused
    expect(g.moveTile(2, 0, 0, 1)).toBe(true); // end wraps around
    expect(g.has(0, 1)).toBe(true);
    expect(g.count).toBe(3);
    // Health and level ride along.
    const g2 = new RaftGrid(0, 0, 10);
    g2.addTile(1, 0, 10);
    g2.upgradeTile(1, 0, 16);
    g2.damageTile(1, 0, 4);
    expect(g2.moveTile(1, 0, 0, 1)).toBe(true);
    const moved = g2.get(0, 1)!;
    expect(moved.level).toBe(1);
    expect(moved.health).toBe(12);
    // A lone plank never moves (it IS the ship).
    const g3 = new RaftGrid(0, 0, 10);
    expect(g3.moveTile(0, 0, 1, 0)).toBe(false);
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
  it('hatchets last 50 hits on easy, 30 on hard; cost 5 coins', () => {
    expect(DifficultyConfig.easy.hatchetDurability).toBe(50);
    expect(DifficultyConfig.hard.hatchetDurability).toBe(30);
    expect(ItemRegistry.get('hatchet').buyValue).toBe(5);
    // Selling must not print money against the 5c buy price.
    expect(ItemRegistry.get('hatchet').sellValue).toBeLessThan(5);
  });

  it('hard mode: hungrier rocks, barer river', () => {
    expect(DifficultyConfig.hard.rockSuction).toBeGreaterThan(DifficultyConfig.easy.rockSuction);
    expect(DifficultyConfig.hard.pickupsPerChunk).toBeLessThan(DifficultyConfig.easy.pickupsPerChunk);
  });

  it('generous drops: every hostile has a table, crocs always pay out', async () => {
    const { DropConfig } = await import('../src/config/BalanceConfig');
    expect(DropConfig.crocodile.chance).toBe(1);
    for (const kind of ['piranha', 'mosquito', 'snake', 'boar']) {
      expect(DropConfig[kind].chance).toBeGreaterThanOrEqual(0.5);
    }
  });

  it('nothing is throwable any more; dynamite exists as a deployable', () => {
    expect(ItemRegistry.get('food').weapon).toBeUndefined();
    expect(ItemRegistry.get('coconut').weapon).toBeUndefined();
    expect(ItemRegistry.has('dynamite')).toBe(true);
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

  it('rocks grind but never one-shot; suction is gentle on easy, hungry on hard', async () => {
    const { RockConfig } = await import('../src/config/BalanceConfig');
    expect(RockConfig.tileDamage).toBeLessThan(RaftConfig.tileMaxHealth);
    // Rocks haul the hull in hard now; easy is still the kinder water.
    expect(DifficultyConfig.easy.rockSuction).toBeLessThan(DifficultyConfig.hard.rockSuction);
    expect(DifficultyConfig.easy.rockSuction).toBeGreaterThanOrEqual(20);
    expect(DifficultyConfig.hard.rockSuction).toBeGreaterThanOrEqual(25);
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

  it('first gun is affordable: surviving night 1 + bounties covers the crossbow', async () => {
    const { NightSurvivalConfig, BountyConfig } = await import('../src/config/BalanceConfig');
    const { BOAT_STOCK } = await import('../src/systems/TradeLogic');
    const { StartingLoadout } = await import('../src/config/BalanceConfig');
    const xbow = BOAT_STOCK.find((e) => e.key === 'autoxbow')!;
    // Starting purse + night-1 survival pay + a gentle night's bounties.
    const nightPay = NightSurvivalConfig.baseCoins;
    const bounties = 2 * BountyConfig.coins.piranha + BountyConfig.coins.mosquito;
    expect(StartingLoadout.coins + nightPay + bounties).toBeGreaterThanOrEqual(xbow.price);
  });

  it('night survival pays and scales; mile caches pay nothing', async () => {
    const { NightSurvivalConfig, MilestoneConfig } = await import('../src/config/BalanceConfig');
    expect(NightSurvivalConfig.baseCoins).toBeGreaterThan(0);
    expect(NightSurvivalConfig.coinsPerNight).toBeGreaterThan(0);
    expect('rewardCoins' in MilestoneConfig).toBe(false);
  });

  it('difficulty: easy halves counts and damage; hard is baseline', async () => {
    const { DifficultyConfig } = await import('../src/config/BalanceConfig');
    expect(DifficultyConfig.easy.enemyCount).toBe(0.5);
    expect(DifficultyConfig.easy.playerDamage).toBe(0.5);
    expect(DifficultyConfig.easy.tileDamage).toBe(0.5);
    expect(DifficultyConfig.hard.enemyCount).toBe(1);
  });

  it('rocks damage rather than destroy; wheel and lantern are unlosable', async () => {
    const { RockConfig } = await import('../src/config/BalanceConfig');
    const { StructureDefs } = await import('../src/raft/StructureManager');
    expect(RockConfig.tileDamage).toBeLessThan(RaftConfig.tileMaxHealth);
    expect(StructureDefs.steeringWheel.indestructible).toBe(true);
    expect(StructureDefs.lantern.indestructible).toBe(true);
  });

  it('boars start day 2 and give trading posts a wide berth', () => {
    expect(EnemyConfig.boar.fromDay).toBe(2);
    expect(EnemyConfig.boar.traderAvoidRadius).toBeGreaterThan(100);
  });

  it('planks cost 3 wood; ammo stacks 100 deep, other items do not', async () => {
    const { RaftConfig } = await import('../src/config/BalanceConfig');
    expect(RaftConfig.woodPerTile).toBe(3);
    expect(ItemRegistry.get('arrow').stackSize).toBe(100);
    expect(ItemRegistry.get('cannonball').stackSize).toBe(100);
    expect(ItemRegistry.get('wood').stackSize).toBe(20);
    const inv = new InventoryManager(17);
    expect(inv.add('arrow', 100)).toBe(100);
    expect(inv.occupiedSlots()).toHaveLength(1);
  });

  it('the fountain sits 20 min out at current speed, ~10 under full sail', async () => {
    const { MilestoneConfig, BossConfig, RaftConfig } = await import('../src/config/BalanceConfig');
    const distance = BossConfig.mile * MilestoneConfig.pxPerMile;
    const normalSeconds = distance / RaftConfig.currentSpeed;
    const sailSeconds = distance / (RaftConfig.currentSpeed * RaftConfig.sailSpeedMultMax);
    expect(normalSeconds).toBeGreaterThan(1100);
    expect(normalSeconds).toBeLessThan(1300); // ~20 minutes
    expect(sailSeconds).toBeGreaterThan(540);
    expect(sailSeconds).toBeLessThan(660); // ~10 minutes
  });

  it('the Guardian is a cannon fight: huge health, small arms capped', async () => {
    const { BossConfig } = await import('../src/config/BalanceConfig');
    expect(BossConfig.health).toBeGreaterThanOrEqual(150);
    expect(BossConfig.smallArmsCap).toBe(1);
    // A cannonball (8) clears the heavy threshold; a bow shot (2) does not.
    expect(8).toBeGreaterThanOrEqual(BossConfig.heavyHitThreshold);
    expect(2).toBeLessThan(BossConfig.heavyHitThreshold);
  });

  it('endless mode ignores caps and keeps toughening tiers', async () => {
    const { enemiesForNight, tierForNight, EncounterConfig } = await import('../src/config/BalanceConfig');
    const night30 = enemiesForNight(30, true);
    expect(night30.piranhas).toBeGreaterThan(EncounterConfig.caps.piranhas);
    expect(enemiesForNight(30, false).piranhas).toBe(EncounterConfig.caps.piranhas);
    expect(tierForNight(12, true).healthMult).toBeGreaterThan(tierForNight(12, false).healthMult);
  });

  it('deck guns have short reach', async () => {
    const { DeckGunConfig } = await import('../src/config/BalanceConfig');
    expect(DeckGunConfig.cannonRange).toBeLessThanOrEqual(96); // a few tiles
    expect(DeckGunConfig.crossbowRange).toBeLessThanOrEqual(128);
  });

  it('hostiles have drop tables; drop weights are sane', async () => {
    const { DropConfig } = await import('../src/config/BalanceConfig');
    for (const kind of ['piranha', 'mosquito', 'crocodile', 'snake']) {
      const d = DropConfig[kind];
      expect(d.chance).toBeGreaterThan(0);
      expect(d.chance).toBeLessThanOrEqual(1);
      expect(d.table.length).toBeGreaterThan(0);
    }
  });
});

describe('loadout, hull economy and the Guardian', () => {
  it('the Guardian needs three cannonballs per knockdown and five mouthfuls', async () => {
    const { BossConfig } = await import('../src/config/BalanceConfig');
    expect(BossConfig.cannonHitsToStun).toBe(3);
    expect(BossConfig.stages).toBe(5);
    expect(BossConfig.stunSeconds).toBeGreaterThan(2); // a real window to aim in
  });

  it('dynamite has no throw range — it lands where you click', async () => {
    const cfg = (await import('../src/config/BalanceConfig')).DynamiteConfig as Record<string, unknown>;
    expect(cfg.throwRange).toBeUndefined();
    expect(cfg.radius).toBeGreaterThan(0);
  });

  it('hull work costs both timber and coin, and plating is per plank', async () => {
    const { RaftConfig } = await import('../src/config/BalanceConfig');
    expect(RaftConfig.repairCoinCost).toBeGreaterThan(0);
    expect(RaftConfig.upgradeWoodCost).toBe(3);
    expect(RaftConfig.upgradeCoinCost).toBe(5);
  });

  it('alligators charge and lunge harder than they used to', async () => {
    const { EnemyConfig } = await import('../src/config/BalanceConfig');
    expect(EnemyConfig.crocodile.speed).toBeGreaterThan(50);
    expect(EnemyConfig.crocodile.lungeSpeed).toBeGreaterThanOrEqual(140);
    expect(EnemyConfig.crocodile.lungeSpeed).toBeGreaterThan(EnemyConfig.crocodile.speed);
  });

  it('no item type may exceed one hundred all told', async () => {
    const { InventoryManager } = await import('../src/systems/InventoryManager');
    const { MAX_STACK } = await import('../src/config/BalanceConfig');
    const inv = new InventoryManager(17); // plenty of slots
    expect(inv.add('wood', 250)).toBe(MAX_STACK);
    expect(inv.countOf('wood')).toBe(MAX_STACK);
    expect(inv.add('wood', 10)).toBe(0); // brim full
    expect(inv.add('food', 20)).toBe(20); // a different type is unaffected
  });

  it('arrows can be whittled at the counter', async () => {
    const { RecipeRegistry } = await import('../src/items/RecipeRegistry');
    const r = RecipeRegistry.get('arrows-from-wood')!;
    expect(r.output.itemId).toBe('arrow');
    expect(r.output.qty).toBeGreaterThan(1);
  });
});

describe('feedback pass: guns, blasts and the low-health alarm', () => {
  it('dynamite wounds whoever is standing in the blast, hull included', async () => {
    const { DynamiteConfig } = await import('../src/config/BalanceConfig');
    expect(DynamiteConfig.selfDamage).toBeGreaterThan(0);
    expect(DynamiteConfig.selfTileDamage).toBeGreaterThan(0);
    // Still worse for the target than for the thrower.
    expect(DynamiteConfig.damage).toBeGreaterThan(DynamiteConfig.selfDamage);
  });

  it('the low-health alarm has a sane trigger', async () => {
    const { LowHealthConfig, PlayerConfig } = await import('../src/config/BalanceConfig');
    expect(LowHealthConfig.hearts).toBe(3);
    expect(LowHealthConfig.hearts).toBeLessThan(PlayerConfig.maxHealth);
  });
});
