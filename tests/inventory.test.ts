import { describe, expect, it } from 'vitest';
import { InventoryManager, capacityForTiles } from '../src/systems/InventoryManager';

describe('capacityForTiles', () => {
  it('follows the configured progression', () => {
    expect(capacityForTiles(1)).toBe(2);
    expect(capacityForTiles(2)).toBe(2);
    expect(capacityForTiles(3)).toBe(3);
    expect(capacityForTiles(6)).toBe(4);
    expect(capacityForTiles(10)).toBe(6);
    expect(capacityForTiles(15)).toBe(9);
    expect(capacityForTiles(16)).toBe(10); // max-size ship
    expect(capacityForTiles(40)).toBe(10);
  });
});

describe('InventoryManager stacking', () => {
  it('stacks items up to 20 per slot and overflows to new slots', () => {
    const inv = new InventoryManager(17); // 10 slots
    expect(inv.add('wood', 25)).toBe(25);
    expect(inv.slots[0]).toEqual({ itemId: 'wood', qty: 20 });
    expect(inv.slots[1]).toEqual({ itemId: 'wood', qty: 5 });
  });

  it('fills existing partial stacks before opening new slots', () => {
    const inv = new InventoryManager(17);
    inv.add('food', 5);
    inv.add('wood', 3);
    inv.add('food', 4);
    expect(inv.slots[0]).toEqual({ itemId: 'food', qty: 9 });
    expect(inv.slots[1]).toEqual({ itemId: 'wood', qty: 3 });
  });

  it('returns partial adds when full', () => {
    const inv = new InventoryManager(1); // 2 slots
    expect(inv.add('wood', 40)).toBe(40);
    expect(inv.add('wood', 10)).toBe(0);
    expect(inv.add('food', 1)).toBe(0);
  });

  it('non-stackable items (bow) occupy one slot each', () => {
    const inv = new InventoryManager(17);
    inv.add('bow', 1);
    expect(inv.add('bow', 1)).toBe(1);
    expect(inv.slots[0]?.qty).toBe(1);
    expect(inv.slots[1]?.qty).toBe(1);
  });

  it('removes across stacks from the back first', () => {
    const inv = new InventoryManager(17);
    inv.add('wood', 25); // 20 + 5
    expect(inv.remove('wood', 8)).toBe(8);
    expect(inv.countOf('wood')).toBe(17);
    expect(inv.slots[1]).toBeNull();
    expect(inv.slots[0]?.qty).toBe(17);
  });
});

describe('InventoryManager capacity changes', () => {
  it('evicts stacks that no longer fit when the raft shrinks', () => {
    const inv = new InventoryManager(7); // 5 slots
    inv.add('wood', 20);
    inv.add('food', 20);
    inv.add('cloth', 20);
    inv.add('coconut', 20);
    const evicted = inv.setCapacityForTiles(3); // down to 3 slots
    expect(evicted).toEqual([{ itemId: 'coconut', qty: 20 }]);
    expect(inv.capacity).toBe(3);
    expect(inv.countOf('coconut')).toBe(0);
  });

  it('keeps everything when capacity grows', () => {
    const inv = new InventoryManager(1);
    inv.add('wood', 10);
    const evicted = inv.setCapacityForTiles(17);
    expect(evicted).toHaveLength(0);
    expect(inv.capacity).toBe(10);
    expect(inv.countOf('wood')).toBe(10);
  });

  it('resets selection when the selected slot is lost', () => {
    const inv = new InventoryManager(7);
    inv.add('wood', 1);
    inv.select(4);
    inv.setCapacityForTiles(1);
    expect(inv.selected).toBe(0);
  });
});
