import { describe, expect, it } from 'vitest';
import { enemiesForNight, TreeConfig, EncounterConfig } from '../src/config/BalanceConfig';
import { OAR_WEAPON, ItemRegistry } from '../src/items/ItemRegistry';

import { StructureManager } from '../src/raft/StructureManager';

describe('progressive night difficulty', () => {
  it('night 1 is gentle: no crocodiles', () => {
    const n1 = enemiesForNight(1);
    expect(n1.crocodiles).toBe(0);
    expect(n1.piranhas).toBeLessThanOrEqual(3);
    expect(n1.mosquitoes).toBeLessThanOrEqual(2);
  });

  it('crocodiles hold off until night 3', () => {
    expect(enemiesForNight(2).crocodiles).toBe(0);
    expect(enemiesForNight(3).crocodiles).toBeGreaterThanOrEqual(1);
  });

  it('counts never decrease from night to night', () => {
    for (let n = 1; n < 12; n++) {
      const a = enemiesForNight(n);
      const b = enemiesForNight(n + 1);
      expect(b.piranhas).toBeGreaterThanOrEqual(a.piranhas);
      expect(b.mosquitoes).toBeGreaterThanOrEqual(a.mosquitoes);
      expect(b.crocodiles).toBeGreaterThanOrEqual(a.crocodiles);
    }
  });

  it('counts respect the caps', () => {
    const late = enemiesForNight(50);
    expect(late.piranhas).toBe(EncounterConfig.caps.piranhas);
    expect(late.mosquitoes).toBe(EncounterConfig.caps.mosquitoes);
    expect(late.crocodiles).toBe(EncounterConfig.caps.crocodiles);
  });
});

describe('tree chopping math', () => {
  it('a tree falls to 10 oar chops', () => {
    expect(Math.ceil(TreeConfig.health / OAR_WEAPON.treeDamage!)).toBe(10);
  });

  it('a tree falls to 3 hatchet chops', () => {
    const hatchet = ItemRegistry.get('hatchet').weapon!;
    expect(Math.ceil(TreeConfig.health / hatchet.treeDamage!)).toBe(3);
  });

  it('food sells for 2 coins', () => {
    expect(ItemRegistry.get('food').sellValue).toBe(2);
  });

  it('cannonballs are trader stock, never river drift', async () => {
    const { WorldGenConfig } = await import('../src/config/BalanceConfig');
    expect(ItemRegistry.get('cannonball').buyValue).toBeGreaterThan(0);
    expect(WorldGenConfig.pickupWeights.some((w) => w.itemId === 'cannonball')).toBe(false);
  });
});

describe('rigging (shipyard, not the craft counter)', () => {
  it('a sail may only be raised on a mast', async () => {
    const { StructureDefs } = await import('../src/raft/StructureManager');
    expect(StructureDefs.sailRig.placeOn).toBe('mast');
  });

  it('every rig beyond the first buys more top speed', async () => {
    const { RaftConfig } = await import('../src/config/BalanceConfig');
    expect(RaftConfig.sailSpeedMultPerExtraRig).toBeGreaterThan(0);
    const one = RaftConfig.sailSpeedMultMax;
    const two = RaftConfig.sailSpeedMultMax + RaftConfig.sailSpeedMultPerExtraRig;
    expect(two).toBeGreaterThan(one);
  });

  it('nothing on deck blocks the crew', async () => {
    const { StructureDefs } = await import('../src/raft/StructureManager');
    for (const def of Object.values(StructureDefs)) {
      expect(def.collides).toBe(false);
    }
  });
});
describe('structure placement rules', () => {
  it('a sail rig may only go on a mast', () => {
    const s = new StructureManager();
    expect(s.canPlace('sailRig', '0,0')).toBe(false);
    s.place('mast', '0,0');
    expect(s.canPlace('sailRig', '0,0')).toBe(true);
    s.place('sailRig', '0,0');
    expect(s.at('0,0')?.def.id).toBe('sailRig');
  });

  it('normal structures need an empty cell', () => {
    const s = new StructureManager();
    s.place('cannon', '1,1');
    expect(s.canPlace('mountedCrossbow', '1,1')).toBe(false);
    expect(s.canPlace('mountedCrossbow', '2,1')).toBe(true);
  });
});
