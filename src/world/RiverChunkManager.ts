import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, TILE } from '../config/GameConfig';
import { WorldGenConfig } from '../config/BalanceConfig';
import { Rng } from '../core/Rng';

/**
 * Streams reusable procedural river chunks past the camera. The world is one
 * screen tall; banks run along the top and bottom with a guaranteed navigable
 * channel between them. Chunks are baked to RenderTextures and recycled.
 *
 * Terrain queries (isLand / bank Y positions) are analytic so entities can
 * exist as real world objects at any x.
 */

export interface BankPoint {
  x: number;
  y: number;
  side: 'top' | 'bottom';
}

const CHUNK_W = WorldGenConfig.chunkTiles * TILE; // 480

export class RiverChunkManager {
  private chunks = new Map<number, Phaser.GameObjects.RenderTexture>();

  constructor(
    private scene: Phaser.Scene,
    public readonly seed: number
  ) {}

  /** Bank depth (in tiles) at chunk boundary j. Deterministic per seed. */
  private boundaryDepth(j: number, side: 'top' | 'bottom'): number {
    const r = new Rng(this.seed ^ (j * 7349 + (side === 'top' ? 13 : 71)));
    return r.int(2, 5);
  }

  /** World-space y of the waterline on the given side at world x. */
  bankY(x: number, side: 'top' | 'bottom'): number {
    const cx = x / CHUNK_W;
    const j0 = Math.floor(cx);
    const t = cx - j0;
    const smooth = t * t * (3 - 2 * t);
    const d0 = this.boundaryDepth(j0, side);
    const d1 = this.boundaryDepth(j0 + 1, side);
    const tiles = d0 + (d1 - d0) * smooth;
    return side === 'top' ? tiles * TILE : GAME_HEIGHT - tiles * TILE;
  }

  isLand(x: number, y: number): boolean {
    return y < this.bankY(x, 'top') || y > this.bankY(x, 'bottom');
  }

  isWater(x: number, y: number): boolean {
    return !this.isLand(x, y) && y > 0 && y < GAME_HEIGHT;
  }

  /** A random point on a bank within [x0, x1], for trader/pickup placement. */
  randomBankPoint(rng: Rng, x0: number, x1: number, inset = 14): BankPoint {
    const side: 'top' | 'bottom' = rng.chance(0.5) ? 'top' : 'bottom';
    const x = rng.range(x0, x1);
    const by = this.bankY(x, side);
    const y = side === 'top' ? Math.max(10, by - inset) : Math.min(GAME_HEIGHT - 10, by + inset);
    return { x, y, side };
  }

  /** A random point in the water channel within [x0, x1]. */
  randomWaterPoint(rng: Rng, x0: number, x1: number, margin = 10): { x: number; y: number } {
    const x = rng.range(x0, x1);
    const top = this.bankY(x, 'top') + margin;
    const bot = this.bankY(x, 'bottom') - margin;
    return { x, y: rng.range(top, Math.max(top + 1, bot)) };
  }

  /** Ensures chunks exist around the camera; culls far-behind chunks. */
  update(scrollX: number): void {
    const first = Math.floor(scrollX / CHUNK_W) - WorldGenConfig.chunksBehind;
    const last = Math.floor(scrollX / CHUNK_W) + WorldGenConfig.chunksAhead + 1;
    for (let i = first; i <= last; i++) {
      if (!this.chunks.has(i)) this.buildChunk(i);
    }
    for (const [i, rt] of this.chunks) {
      if (i < first - 1 || i > last + 1) {
        rt.destroy();
        this.chunks.delete(i);
      }
    }
  }

  private buildChunk(index: number): void {
    const rng = new Rng(this.seed ^ (index * 92821 + 4567));
    const rt = this.scene.add.renderTexture(index * CHUNK_W, 0, CHUNK_W, GAME_HEIGHT);
    rt.setOrigin(0, 0);
    rt.setDepth(2); // above the animated water layer

    const originX = index * CHUNK_W;
    const tmp = this.scene.make.image({ x: 0, y: 0, key: 'grass-0', add: false });

    const stamp = (key: string, x: number, y: number, originYBottom = false) => {
      tmp.setTexture(key);
      tmp.setOrigin(0, originYBottom ? 1 : 0);
      rt.draw(tmp, x, y);
    };

    // Land: column by column (one tile wide) following the analytic banks,
    // so the baked art matches collision exactly.
    for (let tx = 0; tx < WorldGenConfig.chunkTiles; tx++) {
      const wx = originX + tx * TILE + TILE / 2;
      const topY = this.bankY(wx, 'top');
      const botY = this.bankY(wx, 'bottom');
      // Top bank: grass rows then a dirt strip at the waterline.
      for (let y = 0; y < topY - TILE; y += TILE) {
        stamp(`grass-${rng.int(0, 2)}`, tx * TILE, y);
      }
      stamp(`dirt-${rng.int(0, 1)}`, tx * TILE, topY - TILE);
      // Foam edge just below the top waterline.
      stamp('foam-edge', tx * TILE, topY - 1);
      // Bottom bank.
      stamp(`dirt-${rng.int(0, 1)}`, tx * TILE, botY);
      for (let y = botY + TILE; y < GAME_HEIGHT; y += TILE) {
        stamp(`grass-${rng.int(0, 1)}`, tx * TILE, y);
      }
      // Foam above bottom waterline (flip not needed for a 3px strip).
      stamp('foam-edge', tx * TILE, botY - 3);
    }

    // Doodads on land.
    const doodads = rng.int(10, 16);
    for (let i = 0; i < doodads; i++) {
      const x = rng.range(4, CHUNK_W - 24);
      const side = rng.chance(0.5) ? 'top' : 'bottom';
      const wx = originX + x;
      const bankEdge = this.bankY(wx, side as 'top' | 'bottom');
      const key = rng.pick(['tree-0', 'tree-1', 'tree-2', 'tree-pine', 'bush-0', 'bush-1', 'rock-0', 'rock-1']);
      if (side === 'top') {
        const depth = bankEdge - TILE;
        if (depth < 24) continue;
        stamp(key, x, rng.range(2, Math.max(3, depth - 30)));
      } else {
        const room = GAME_HEIGHT - (bankEdge + TILE);
        if (room < 24) continue;
        stamp(key, x, bankEdge + TILE + rng.range(0, Math.max(1, room - 30)));
      }
    }
    // Waterline reeds + lilypads + water rocks.
    for (let i = 0; i < rng.int(3, 6); i++) {
      const x = rng.range(4, CHUNK_W - 12);
      const wx = originX + x;
      if (rng.chance(0.6)) {
        const side = rng.chance(0.5) ? 'top' : 'bottom';
        const by = this.bankY(wx, side as 'top' | 'bottom');
        stamp('reeds', x, side === 'top' ? by - 10 : by - 4);
      } else {
        stamp('lilypad', x, rng.range(this.bankY(wx, 'top') + 12, this.bankY(wx, 'bottom') - 12));
      }
    }
    tmp.destroy();
    this.chunks.set(index, rt);
  }

  destroy(): void {
    for (const rt of this.chunks.values()) rt.destroy();
    this.chunks.clear();
  }
}

export const CHUNK_WIDTH = CHUNK_W;
export { GAME_WIDTH };
