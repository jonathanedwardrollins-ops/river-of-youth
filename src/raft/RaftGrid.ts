/**
 * Pure raft-grid logic: cell occupancy, adjacency rules, connectivity, and
 * detachment detection. No Phaser imports — unit-testable.
 */

export interface GridCell {
  x: number;
  y: number;
}

export const cellKey = (x: number, y: number): string => `${x},${y}`;

export interface RaftTileData {
  x: number;
  y: number;
  health: number;
  maxHealth: number;
  /** 0 = plain planks, 1 = reinforced. */
  level: number;
}

const ORTHO: ReadonlyArray<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1]
];

export class RaftGrid {
  private tiles = new Map<string, RaftTileData>();
  /** The core tile position. Connectivity is measured from here. */
  core: GridCell;

  constructor(coreX = 0, coreY = 0, maxHealth = 10) {
    this.core = { x: coreX, y: coreY };
    this.addTile(coreX, coreY, maxHealth);
  }

  get count(): number {
    return this.tiles.size;
  }

  all(): RaftTileData[] {
    return [...this.tiles.values()];
  }

  get(x: number, y: number): RaftTileData | undefined {
    return this.tiles.get(cellKey(x, y));
  }

  has(x: number, y: number): boolean {
    return this.tiles.has(cellKey(x, y));
  }

  hasAdjacent(x: number, y: number): boolean {
    return ORTHO.some(([dx, dy]) => this.has(x + dx, y + dy));
  }

  /** Placement rule: empty cell orthogonally adjacent to an existing tile. */
  canPlace(x: number, y: number): boolean {
    if (this.has(x, y)) return false;
    return this.hasAdjacent(x, y);
  }

  addTile(x: number, y: number, maxHealth: number): RaftTileData {
    const tile: RaftTileData = { x, y, health: maxHealth, maxHealth, level: 0 };
    this.tiles.set(cellKey(x, y), tile);
    return tile;
  }

  /** Restores a damaged tile to full health. Returns false if not needed. */
  repairTile(x: number, y: number): boolean {
    const tile = this.get(x, y);
    if (!tile || tile.health >= tile.maxHealth) return false;
    tile.health = tile.maxHealth;
    return true;
  }

  /** Could this tile be lifted without splitting the ship in two? */
  canRemoveWithoutSplit(x: number, y: number): boolean {
    if (!this.has(x, y)) return false;
    if (this.count === 1) return false; // the last plank stays
    const remaining = new Set(
      this.all()
        .filter((t) => !(t.x === x && t.y === y))
        .map((t) => cellKey(t.x, t.y))
    );
    // Flood from any survivor; all survivors must connect.
    const start = remaining.values().next().value as string;
    const seen = new Set([start]);
    const stack = [start];
    while (stack.length) {
      const [cx, cy] = stack.pop()!.split(',').map(Number);
      for (const [dx, dy] of ORTHO) {
        const nk = cellKey(cx + dx, cy + dy);
        if (remaining.has(nk) && !seen.has(nk)) {
          seen.add(nk);
          stack.push(nk);
        }
      }
    }
    return seen.size === remaining.size;
  }

  /**
   * Lifts a plank and re-lays it elsewhere, keeping its health and level.
   * The move must neither split the ship nor leave the plank unattached.
   */
  moveTile(fx: number, fy: number, tx: number, ty: number): boolean {
    const tile = this.get(fx, fy);
    if (!tile || this.has(tx, ty)) return false;
    if (!this.canRemoveWithoutSplit(fx, fy)) return false;
    // The target must touch the ship *excluding* the plank being moved.
    const touchesOther = ORTHO.some(([dx, dy]) => {
      const nx = tx + dx;
      const ny = ty + dy;
      return this.has(nx, ny) && !(nx === fx && ny === fy);
    });
    if (!touchesOther) return false;
    this.tiles.delete(cellKey(fx, fy));
    const moved: RaftTileData = { x: tx, y: ty, health: tile.health, maxHealth: tile.maxHealth, level: tile.level };
    this.tiles.set(cellKey(tx, ty), moved);
    if (this.core.x === fx && this.core.y === fy) this.core = { x: tx, y: ty };
    return true;
  }

  /** Upgrades a plain tile to reinforced planks. Returns false if already upgraded. */
  upgradeTile(x: number, y: number, newMaxHealth: number): boolean {
    const tile = this.get(x, y);
    if (!tile || tile.level >= 1) return false;
    tile.level = 1;
    tile.maxHealth = newMaxHealth;
    tile.health = newMaxHealth;
    return true;
  }

  /** Removes a tile. Returns tiles that became disconnected from the core. */
  removeTile(x: number, y: number): RaftTileData[] {
    this.tiles.delete(cellKey(x, y));
    if (this.tiles.size === 0) return [];
    const connected = this.connectedToCore();
    const detached: RaftTileData[] = [];
    for (const [key, tile] of this.tiles) {
      if (!connected.has(key)) detached.push(tile);
    }
    for (const tile of detached) this.tiles.delete(cellKey(tile.x, tile.y));
    return detached;
  }

  /** Flood fill from the core tile. Returns the set of connected cell keys. */
  connectedToCore(): Set<string> {
    const seen = new Set<string>();
    const coreK = cellKey(this.core.x, this.core.y);
    if (!this.tiles.has(coreK)) {
      // Core destroyed: re-anchor to an arbitrary surviving tile so the raft
      // lives on (largest component wins is overkill for a prototype).
      const first = this.tiles.values().next().value as RaftTileData | undefined;
      if (!first) return seen;
      this.core = { x: first.x, y: first.y };
    }
    const stack = [cellKey(this.core.x, this.core.y)];
    seen.add(stack[0]);
    while (stack.length) {
      const key = stack.pop()!;
      const [cx, cy] = key.split(',').map(Number);
      for (const [dx, dy] of ORTHO) {
        const nk = cellKey(cx + dx, cy + dy);
        if (!seen.has(nk) && this.tiles.has(nk)) {
          seen.add(nk);
          stack.push(nk);
        }
      }
    }
    return seen;
  }

  /**
   * Applies damage. Returns what happened so the presentation layer can react.
   */
  damageTile(
    x: number,
    y: number,
    amount: number
  ): { destroyed: boolean; detached: RaftTileData[]; tile?: RaftTileData } {
    const tile = this.get(x, y);
    if (!tile) return { destroyed: false, detached: [] };
    tile.health = Math.max(0, tile.health - amount);
    if (tile.health > 0) return { destroyed: false, detached: [], tile };
    const detached = this.removeTile(x, y);
    return { destroyed: true, detached, tile };
  }

  bounds(): { minX: number; minY: number; maxX: number; maxY: number } {
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (const t of this.tiles.values()) {
      minX = Math.min(minX, t.x);
      minY = Math.min(minY, t.y);
      maxX = Math.max(maxX, t.x);
      maxY = Math.max(maxY, t.y);
    }
    return { minX, minY, maxX, maxY };
  }
}
