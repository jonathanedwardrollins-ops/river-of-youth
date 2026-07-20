/**
 * Voyage save states. One autosave slot, written at every dawn and loaded
 * from the menu's CONTINUE button. Pure localStorage — no Phaser imports.
 */

export interface SavedGame {
  version: number;
  seed: number;
  difficulty: 'easy' | 'hard';
  endless: boolean;
  devMode: boolean;
  /** Saved at dawn of this day (phase = day, elapsed = 0). */
  day: number;
  coins: number;
  itemsCollected: number;
  /** World x of the raft origin cell (the seed regenerates the same river). */
  raftX: number;
  core: { x: number; y: number };
  tiles: Array<{ x: number; y: number; health: number; maxHealth: number; level: number }>;
  structures: Array<{ defId: string; cellKey: string; health: number }>;
  inventory: Array<{ itemId: string; qty: number } | null>;
  armor: { hat: number; shirt: number; shoes: number };
  playerHealth: number;
  savedAt: number;
}

const KEY = 'river-of-youth-save-v1';
export const SAVE_VERSION = 1;

export const SaveManager = {
  hasSave(): boolean {
    return this.load() !== null;
  },

  load(): SavedGame | null {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw) as SavedGame;
      if (data.version !== SAVE_VERSION || !Array.isArray(data.tiles) || data.tiles.length === 0) return null;
      return data;
    } catch {
      return null;
    }
  },

  save(data: SavedGame): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {
      /* storage full or blocked — the voyage sails on unsaved */
    }
  },

  clear(): void {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }
};
