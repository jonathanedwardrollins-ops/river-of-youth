/**
 * Reserved for a future save/load system. No persistence exists in the
 * prototype; these types document what a save would need to capture.
 */

export interface SavedRaftTile {
  x: number;
  y: number;
  health: number;
}

export interface SavedStructure {
  defId: string;
  cellKey: string;
  health: number;
}

export interface SavedInventorySlot {
  itemId: string;
  qty: number;
}

export interface SaveData {
  version: 1;
  seed: number;
  day: number;
  phase: 'day' | 'night';
  phaseElapsed: number;
  coins: number;
  playerHealth: number;
  raftX: number;
  raftY: number;
  tiles: SavedRaftTile[];
  structures: SavedStructure[];
  inventory: Array<SavedInventorySlot | null>;
  stats: {
    enemiesKilled: number;
    tilesBuilt: number;
    itemsCollected: number;
  };
}
