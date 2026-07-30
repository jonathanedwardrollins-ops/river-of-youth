import Phaser from 'phaser';
import { RaftGrid, RaftTileData, cellKey } from './RaftGrid';
import { StructureManager } from './StructureManager';
import { BossConfig, RaftConfig } from '../config/BalanceConfig';
import { TILE } from '../config/GameConfig';
import type { RiverChunkManager } from '../world/RiverChunkManager';

export interface TileLossEvent {
  worldX: number;
  worldY: number;
  cellKeys: string[];
  reason: 'destroyed' | 'detached';
}

/**
 * Presentation + physics wrapper around the pure RaftGrid. The raft is a
 * real world object: a container of tile sprites at a world position, moved
 * by the current and oar steering with momentum and drag.
 */
export class RaftManager {
  grid: RaftGrid;
  structures = new StructureManager();
  container: Phaser.GameObjects.Container;
  /** World position of grid cell (0,0)'s top-left corner. */
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  /** Sail throttle: multiplies the current speed. Locked to 1 without a sail rig. */
  speedMult = 1;
  /**
   * Boss-lake handling: no current; the wheel thrusts the ship freely in
   * all four directions, bounded to the arena.
   */
  lakeMode = false;
  lakeMinX = -Infinity;
  lakeMaxX = Infinity;
  tilesBuiltTotal = 0;
  maxTilesEver: number;
  onTilesLost?: (ev: TileLossEvent) => void;
  onChanged?: () => void;

  private tileSprites = new Map<string, Phaser.GameObjects.Container>();
  private structureSprites = new Map<string, Phaser.GameObjects.Image>();

  constructor(
    private scene: Phaser.Scene,
    private river: RiverChunkManager,
    startX: number,
    startY: number
  ) {
    this.grid = new RaftGrid(0, 0, RaftConfig.tileMaxHealth);
    for (const t of RaftConfig.startTiles) {
      if (!this.grid.has(t.x, t.y)) this.grid.addTile(t.x, t.y, RaftConfig.tileMaxHealth);
    }
    for (const s of RaftConfig.startStructures) {
      this.structures.place(s.defId, s.cell);
    }
    this.maxTilesEver = this.grid.count;
    this.x = startX;
    this.y = startY;
    this.container = scene.add.container(startX, startY);
    this.container.setDepth(5);
    this.rebuildSprites();
  }

  /** Rebuild the whole ship from a saved layout (save-state restore). */
  loadLayout(
    core: { x: number; y: number },
    tiles: Array<{ x: number; y: number; health: number; maxHealth: number; level: number }>,
    structures: Array<{ defId: string; cellKey: string; health: number }>
  ): void {
    this.grid = new RaftGrid(core.x, core.y, RaftConfig.tileMaxHealth);
    for (const t of tiles) {
      const tile = this.grid.has(t.x, t.y) ? this.grid.get(t.x, t.y)! : this.grid.addTile(t.x, t.y, t.maxHealth);
      tile.health = t.health;
      tile.maxHealth = t.maxHealth;
      tile.level = t.level;
    }
    this.structures.clear();
    for (const s of structures) {
      const inst = this.structures.place(s.defId, s.cellKey);
      inst.health = s.health;
    }
    this.maxTilesEver = Math.max(this.maxTilesEver, this.grid.count);
    this.rebuildSprites();
    this.onChanged?.();
  }

  // ------------------------------------------------------------ geometry

  cellToWorld(gx: number, gy: number): { x: number; y: number } {
    return { x: this.x + gx * TILE, y: this.y + gy * TILE };
  }

  cellCenter(gx: number, gy: number): { x: number; y: number } {
    const p = this.cellToWorld(gx, gy);
    return { x: p.x + TILE / 2, y: p.y + TILE / 2 };
  }

  worldToCell(wx: number, wy: number): { gx: number; gy: number } {
    return { gx: Math.floor((wx - this.x) / TILE), gy: Math.floor((wy - this.y) / TILE) };
  }

  /** Is this world point standing on a raft tile? */
  isOnRaft(wx: number, wy: number): boolean {
    const { gx, gy } = this.worldToCell(wx, wy);
    return this.grid.has(gx, gy);
  }

  /** Does a structure block this world point? */
  blockedByStructure(wx: number, wy: number): boolean {
    const { gx, gy } = this.worldToCell(wx, wy);
    const s = this.structures.at(cellKey(gx, gy));
    return !!s && s.def.collides;
  }

  /** Tiles with at least one exposed orthogonal side (for enemy targeting). */
  edgeTiles(): RaftTileData[] {
    return this.grid.all().filter((t) => !(
      this.grid.has(t.x + 1, t.y) &&
      this.grid.has(t.x - 1, t.y) &&
      this.grid.has(t.x, t.y + 1) &&
      this.grid.has(t.x, t.y - 1)
    ));
  }

  // ------------------------------------------------------------ movement

  /** Whether the ship can change its downstream speed (mast + sail built). */
  get hasSailRig(): boolean {
    return this.sailRigCount > 0;
  }

  /** Rigged sails on deck. Each one beyond the first buys more top speed. */
  get sailRigCount(): number {
    return this.structures.all().filter((s) => s.def.id === 'sailRig').length;
  }

  /** Top speed multiplier the current canvas can pull. */
  get maxSpeedMult(): number {
    const rigs = this.sailRigCount;
    if (rigs === 0) return 1;
    return RaftConfig.sailSpeedMultMax + (rigs - 1) * RaftConfig.sailSpeedMultPerExtraRig;
  }

  /**
   * @param steerX -1..1 throttle input (helm only; ignored without a sail rig)
   * @param steerY -1..1 vertical steering (helm only)
   *
   * The hull is locked to the current's speed — no speeding up or slowing
   * down — unless a mast + sail rig is constructed.
   */
  update(dt: number, steerX: number, steerY: number, currentMult = 1): void {
    if (this.lakeMode) {
      this.updateLake(dt, steerX, steerY);
      return;
    }
    if (this.hasSailRig) {
      this.speedMult = Phaser.Math.Clamp(
        this.speedMult + steerX * dt * 0.9,
        RaftConfig.sailSpeedMultMin,
        this.maxSpeedMult
      );
    } else {
      this.speedMult = 1;
    }
    const targetVx = RaftConfig.currentSpeed * this.speedMult * currentMult;
    this.vx += (targetVx - this.vx) * Math.min(1, dt * 1.5);

    // Vertical steering from the wheel.
    this.vy += steerY * RaftConfig.steerAccelY * dt;
    this.vy *= Math.exp(-RaftConfig.drag * dt);
    this.vy = Phaser.Math.Clamp(this.vy, -RaftConfig.maxSpeedY, RaftConfig.maxSpeedY);

    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.constrainToChannel();
    this.container.setPosition(Math.round(this.x), Math.round(this.y));
  }

  /** Open-water maneuvering for the boss lake: thrust on both axes, no current. */
  private updateLake(dt: number, steerX: number, steerY: number): void {
    this.vx += steerX * BossConfig.lakeThrust * 2.2 * dt;
    this.vy += steerY * RaftConfig.steerAccelY * dt;
    const drag = Math.exp(-RaftConfig.drag * dt);
    this.vx *= drag;
    this.vy *= drag;
    this.vx = Phaser.Math.Clamp(this.vx, -BossConfig.lakeThrust, BossConfig.lakeThrust);
    this.vy = Phaser.Math.Clamp(this.vy, -RaftConfig.maxSpeedY, RaftConfig.maxSpeedY);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Stay inside the arena.
    if (this.grid.count > 0) {
      const b = this.grid.bounds();
      const left = this.x + b.minX * TILE;
      const right = this.x + (b.maxX + 1) * TILE;
      if (left < this.lakeMinX) {
        this.x += this.lakeMinX - left;
        if (this.vx < 0) this.vx = 0;
      }
      if (right > this.lakeMaxX) {
        this.x -= right - this.lakeMaxX;
        if (this.vx > 0) this.vx = 0;
      }
    }
    this.constrainToChannel();
    this.container.setPosition(Math.round(this.x), Math.round(this.y));
  }

  /** Keeps every raft tile inside the water channel. */
  private constrainToChannel(): void {
    if (this.grid.count === 0) return;
    const b = this.grid.bounds();
    const left = this.x + b.minX * TILE;
    const right = this.x + (b.maxX + 1) * TILE;
    const topEdge = () => Math.max(this.river.bankY(left, 'top'), this.river.bankY(right, 'top'));
    const botEdge = () => Math.min(this.river.bankY(left, 'bottom'), this.river.bankY(right, 'bottom'));
    const topY = this.y + b.minY * TILE;
    const botY = this.y + (b.maxY + 1) * TILE;
    const t = topEdge();
    const bo = botEdge();
    if (topY < t) {
      this.y += t - topY;
      if (this.vy < 0) this.vy = 0;
    }
    if (botY > bo) {
      this.y -= botY - bo;
      if (this.vy > 0) this.vy = 0;
    }
  }

  // ------------------------------------------------------------ building

  canPlaceAt(gx: number, gy: number, hasWood: boolean): boolean {
    if (!hasWood) return false;
    if (this.grid.count >= RaftConfig.maxTiles) return false;
    if (!this.grid.canPlace(gx, gy)) return false;
    // Must not overlap land.
    const c = this.cellCenter(gx, gy);
    const corners = [
      [c.x - TILE / 2 + 1, c.y - TILE / 2 + 1],
      [c.x + TILE / 2 - 1, c.y - TILE / 2 + 1],
      [c.x - TILE / 2 + 1, c.y + TILE / 2 - 1],
      [c.x + TILE / 2 - 1, c.y + TILE / 2 - 1]
    ];
    return corners.every(([px, py]) => this.river.isWater(px, py));
  }

  placeTile(gx: number, gy: number): boolean {
    this.grid.addTile(gx, gy, RaftConfig.tileMaxHealth);
    this.tilesBuiltTotal += 1;
    this.maxTilesEver = Math.max(this.maxTilesEver, this.grid.count);
    this.rebuildSprites();
    this.onChanged?.();
    return true;
  }

  /** Repairs a damaged tile to full. Returns false when nothing to repair. */
  repairTile(gx: number, gy: number): boolean {
    if (!this.grid.repairTile(gx, gy)) return false;
    this.rebuildSprites();
    this.onChanged?.();
    return true;
  }

  /** Upgrades a plain tile to reinforced planks. */
  upgradeTile(gx: number, gy: number): boolean {
    if (!this.grid.upgradeTile(gx, gy, RaftConfig.strongTileHealth)) return false;
    this.rebuildSprites();
    this.onChanged?.();
    return true;
  }

  /**
   * Auto-fits a bought/crafted structure onto the ship: first legal cell.
   * Returns the cell key, or null when there's no room.
   */
  autoPlaceStructure(defId: string): string | null {
    for (const t of this.grid.all()) {
      if (this.canPlaceStructureAt(defId, t.x, t.y)) {
        this.placeStructure(defId, t.x, t.y);
        return cellKey(t.x, t.y);
      }
    }
    return null;
  }

  /** Structure placement: existing raft tile + structure rules (upgrades). */
  canPlaceStructureAt(defId: string, gx: number, gy: number): boolean {
    if (!this.grid.has(gx, gy)) return false;
    return this.structures.canPlace(defId, cellKey(gx, gy));
  }

  placeStructure(defId: string, gx: number, gy: number): boolean {
    if (!this.canPlaceStructureAt(defId, gx, gy)) return false;
    this.structures.place(defId, cellKey(gx, gy));
    this.rebuildSprites();
    this.onChanged?.();
    return true;
  }

  /**
   * Shipyard move: lift a plank (with whatever stands on it) and re-lay it.
   * Fails if it would split the ship, detach the plank, or leave water.
   */
  movePlank(fx: number, fy: number, tx: number, ty: number): boolean {
    // Target must be open water like a fresh placement.
    const c = this.cellCenter(tx, ty);
    const corners = [
      [c.x - TILE / 2 + 1, c.y - TILE / 2 + 1],
      [c.x + TILE / 2 - 1, c.y - TILE / 2 + 1],
      [c.x - TILE / 2 + 1, c.y + TILE / 2 - 1],
      [c.x + TILE / 2 - 1, c.y + TILE / 2 - 1]
    ];
    if (!corners.every(([px, py]) => this.river.isWater(px, py))) return false;
    if (!this.grid.moveTile(fx, fy, tx, ty)) return false;
    // Whatever stood on the plank rides along.
    const fromKey = cellKey(fx, fy);
    const inst = this.structures.at(fromKey);
    if (inst) {
      this.structures.remove(fromKey);
      const moved = this.structures.place(inst.def.id, cellKey(tx, ty));
      moved.health = inst.health;
    }
    this.rebuildSprites();
    this.onChanged?.();
    return true;
  }

  /** Shipyard move: re-seat a structure on another plank. */
  moveStructure(fromKey: string, toKey: string): boolean {
    const inst = this.structures.at(fromKey);
    if (!inst || fromKey === toKey) return false;
    const [tgx, tgy] = toKey.split(',').map(Number);
    if (!this.grid.has(tgx, tgy)) return false;
    if (!this.structures.canPlace(inst.def.id, toKey)) return false;
    this.structures.remove(fromKey);
    const moved = this.structures.place(inst.def.id, toKey);
    moved.health = inst.health;
    this.rebuildSprites();
    this.onChanged?.();
    return true;
  }

  /** World-space center of the steering wheel, if the ship still has one. */
  wheelCenter(): { x: number; y: number } | null {
    const wheel = this.structures.findByDef('steeringWheel');
    if (!wheel) return null;
    const [gx, gy] = wheel.cellKey.split(',').map(Number);
    if (!this.grid.has(gx, gy)) return null;
    return this.cellCenter(gx, gy);
  }

  // ------------------------------------------------------------ damage

  /**
   * Damages the tile at a grid cell (structure on it soaks first).
   * Notifies listeners about destroyed/detached tiles.
   */
  damageCell(gx: number, gy: number, amount: number): void {
    const key = cellKey(gx, gy);
    const { leftover, broke } = this.structures.absorbDamage(key, amount);
    if (broke) this.removeStructureSprite(key);
    if (leftover <= 0) {
      this.refreshTile(gx, gy);
      return;
    }
    const result = this.grid.damageTile(gx, gy, leftover);
    if (!result.tile) return;
    if (result.destroyed) {
      const lost: string[] = [key];
      const center = this.cellCenter(gx, gy);
      // Structure directly on a destroyed tile goes down with it
      // (indestructible fixtures hop to a surviving tile instead).
      this.dropStructureAt(key);
      for (const det of result.detached) {
        const dk = cellKey(det.x, det.y);
        lost.push(dk);
        this.dropStructureAt(dk);
        this.spawnDetachedDebris(det);
      }
      this.rebuildSprites();
      this.onTilesLost?.({ worldX: center.x, worldY: center.y, cellKeys: lost, reason: 'destroyed' });
      this.onChanged?.();
    } else {
      this.refreshTile(gx, gy);
    }
  }

  /** Nearest raft tile cell to a world point, or null. */
  nearestEdgeCell(wx: number, wy: number): { gx: number; gy: number; x: number; y: number } | null {
    let best: { gx: number; gy: number; x: number; y: number } | null = null;
    let bestD = Infinity;
    for (const t of this.edgeTiles()) {
      const c = this.cellCenter(t.x, t.y);
      const d = Phaser.Math.Distance.Between(wx, wy, c.x, c.y);
      if (d < bestD) {
        bestD = d;
        best = { gx: t.x, gy: t.y, x: c.x, y: c.y };
      }
    }
    return best;
  }

  /**
   * A tile carrying a structure was lost. Normal structures sink with it;
   * indestructible ones (the lantern) relocate to a surviving free tile.
   */
  private dropStructureAt(key: string): void {
    const inst = this.structures.at(key);
    if (!inst) return;
    this.structures.remove(key);
    this.removeStructureSprite(key);
    if (!inst.def.indestructible) return;
    // The grid has already shed the lost tiles — pick any free survivor.
    for (const t of this.grid.all()) {
      const tk = cellKey(t.x, t.y);
      if (!this.structures.at(tk)) {
        this.structures.place(inst.def.id, tk);
        return;
      }
    }
    // Every surviving tile is occupied (vanishingly rare): share the core.
    const coreKey = cellKey(this.grid.core.x, this.grid.core.y);
    if (this.grid.count > 0 && !this.structures.at(coreKey)) {
      this.structures.place(inst.def.id, coreKey);
    }
  }

  private spawnDetachedDebris(tile: RaftTileData): void {
    const c = this.cellCenter(tile.x, tile.y);
    const img = this.scene.add.image(c.x, c.y, 'debris').setDepth(4);
    const drift = 15 + Math.random() * 20;
    this.scene.tweens.add({
      targets: img,
      x: c.x + drift * 3,
      y: c.y + (Math.random() - 0.5) * 30,
      angle: (Math.random() - 0.5) * 90,
      alpha: 0,
      duration: 4000,
      onComplete: () => img.destroy()
    });
  }

  // ------------------------------------------------------------ sprites

  /** Rebuilds tile sprites and edge trim after any layout change. */
  rebuildSprites(): void {
    for (const s of this.tileSprites.values()) s.destroy();
    this.tileSprites.clear();
    for (const t of this.grid.all()) {
      const holder = this.scene.add.container(t.x * TILE, t.y * TILE);
      const frame = this.damageFrame(t);
      const texKey = t.level >= 1 ? 'raft-tile-strong' : 'raft-tile';
      const img = this.scene.add.image(0, 0, texKey, frame).setOrigin(0, 0);
      holder.add(img);
      // Edge trim on exposed sides.
      const edges: Array<[number, number, number]> = [];
      if (!this.grid.has(t.x, t.y - 1)) edges.push([0, 0, 0]);
      if (!this.grid.has(t.x, t.y + 1)) edges.push([TILE, TILE, 180]);
      if (!this.grid.has(t.x - 1, t.y)) edges.push([0, TILE, 270]);
      if (!this.grid.has(t.x + 1, t.y)) edges.push([TILE, 0, 90]);
      for (const [ex, ey, ang] of edges) {
        const e = this.scene.add.image(ex, ey, 'raft-edge').setOrigin(0, 0).setAngle(ang);
        holder.add(e);
      }
      if (t.x === this.grid.core.x && t.y === this.grid.core.y) {
        holder.add(this.scene.add.image(0, 0, 'raft-core-mark').setOrigin(0, 0));
      }
      this.container.add(holder);
      this.tileSprites.set(cellKey(t.x, t.y), holder);
    }
    // Structures on top.
    for (const s of this.structureSprites.values()) s.destroy();
    this.structureSprites.clear();
    for (const inst of this.structures.all()) {
      const [gx, gy] = inst.cellKey.split(',').map(Number);
      const img = this.scene.add
        .image(gx * TILE + TILE / 2, gy * TILE + TILE / 2, inst.def.sprite)
        .setDepth(1);
      this.container.add(img);
      this.structureSprites.set(inst.cellKey, img);
    }
  }

  private refreshTile(gx: number, gy: number): void {
    const holder = this.tileSprites.get(cellKey(gx, gy));
    const tile = this.grid.get(gx, gy);
    if (!holder || !tile) return;
    const img = holder.getAt(0) as Phaser.GameObjects.Image;
    img.setFrame(this.damageFrame(tile));
    // Hit flash
    img.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => img.clearTint());
  }

  private damageFrame(t: RaftTileData): number {
    const ratio = t.health / t.maxHealth;
    if (ratio > 0.75) return 0;
    if (ratio > 0.5) return 1;
    if (ratio > 0.25) return 2;
    return 3;
  }

  private removeStructureSprite(key: string): void {
    this.structureSprites.get(key)?.destroy();
    this.structureSprites.delete(key);
  }

  destroy(): void {
    this.container.destroy();
  }
}
