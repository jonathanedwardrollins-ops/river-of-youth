import { beforeEach, describe, expect, it } from 'vitest';
import { SaveManager, SavedGame, SAVE_VERSION } from '../src/systems/SaveManager';

// Node has no localStorage — stub the minimal surface SaveManager touches.
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k)
};

function sampleSave(): SavedGame {
  return {
    version: SAVE_VERSION,
    seed: 1234,
    difficulty: 'hard',
    endless: false,
    devMode: false,
    day: 3,
    coins: 27,
    itemsCollected: 9,
    raftX: 812,
    core: { x: 0, y: 0 },
    tiles: [
      { x: 0, y: 0, health: 10, maxHealth: 10, level: 0 },
      { x: 1, y: 0, health: 6, maxHealth: 16, level: 1 }
    ],
    structures: [{ defId: 'wheel', cellKey: '1,0', health: 8 }],
    inventory: [{ itemId: 'wood', qty: 5 }, null, { itemId: 'food', qty: 2 }],
    armor: { hat: 1, shirt: 0, shoes: 2 },
    playerHealth: 7,
    savedAt: Date.now()
  };
}

describe('SaveManager', () => {
  beforeEach(() => {
    store.clear();
  });

  it('starts with no save', () => {
    expect(SaveManager.hasSave()).toBe(false);
    expect(SaveManager.load()).toBeNull();
  });

  it('round-trips a saved voyage', () => {
    SaveManager.save(sampleSave());
    expect(SaveManager.hasSave()).toBe(true);
    const loaded = SaveManager.load()!;
    expect(loaded.day).toBe(3);
    expect(loaded.coins).toBe(27);
    expect(loaded.tiles).toHaveLength(2);
    expect(loaded.tiles[1].level).toBe(1);
    expect(loaded.inventory[2]).toEqual({ itemId: 'food', qty: 2 });
    expect(loaded.armor.shoes).toBe(2);
  });

  it('rejects saves from other versions or with no hull', () => {
    SaveManager.save({ ...sampleSave(), version: SAVE_VERSION + 1 });
    expect(SaveManager.load()).toBeNull();
    SaveManager.save({ ...sampleSave(), tiles: [] });
    expect(SaveManager.load()).toBeNull();
  });

  it('rejects corrupt json', () => {
    store.set('river-of-youth-save-v1', '{not json');
    expect(SaveManager.load()).toBeNull();
  });

  it('clears the slot', () => {
    SaveManager.save(sampleSave());
    SaveManager.clear();
    expect(SaveManager.hasSave()).toBe(false);
  });
});
