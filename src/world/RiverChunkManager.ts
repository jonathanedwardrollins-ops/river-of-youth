import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, TILE } from '../config/GameConfig';
import { RockConfig, TreeConfig, WorldGenConfig } from '../config/BalanceConfig';
import { Rng } from '../core/Rng';

/** A mid-river rock: static hazard that grinds hull tiles. */
export interface RockEntity {
  sprite: Phaser.GameObjects.Image;
  /** Churning white-water ring animated around the stone. */
  rapids: Phaser.GameObjects.Sprite;
  x: number;
  y: number;
  /** Scene time (ms) before which this rock can't hit again. */
  cooldownUntil: number;
}

/** A standing tree: a real world object that can be chopped for lumber. */
export interface TreeEntity {
  sprite: Phaser.GameObjects.Image;
  /** Trunk base position (hit target). */
  x: number;
  y: number;
  health: number;
  maxHealth: number;
  alive: boolean;
}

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
  /** Standing trees per chunk (culled with their chunk). */
  private trees = new Map<number, TreeEntity[]>();
  /** Mid-river rocks per chunk. */
  private rocks = new Map<number, RockEntity[]>();

  /** Called for every mid-river rock spawned (scene may seed ore beside it). */
  onRockSpawned?: (x: number, y: number) => void;

  constructor(
    private scene: Phaser.Scene,
    public readonly seed: number,
    /** Beyond this world x the river opens into the boss lake. */
    public readonly lakeStartX: number = Number.POSITIVE_INFINITY
  ) {}

  /** 0 = river, 1 = fully opened lake (blends over the approach chunk). */
  private lakeFactor(x: number): number {
    if (!Number.isFinite(this.lakeStartX)) return 0;
    const t = Phaser.Math.Clamp((x - (this.lakeStartX - CHUNK_W)) / CHUNK_W, 0, 1);
    return t * t * (3 - 2 * t);
  }

  /** Rocks within radius of a point. */
  rocksNear(x: number, y: number, radius: number): RockEntity[] {
    const out: RockEntity[] = [];
    const c0 = Math.floor((x - radius) / CHUNK_W);
    const c1 = Math.floor((x + radius) / CHUNK_W);
    for (let i = c0; i <= c1; i++) {
      for (const r of this.rocks.get(i) ?? []) {
        if (Phaser.Math.Distance.Between(x, y, r.x, r.y) <= radius) out.push(r);
      }
    }
    return out;
  }

  /** Living trees whose trunk is within radius of a point. */
  treesNear(x: number, y: number, radius: number): TreeEntity[] {
    const out: TreeEntity[] = [];
    const c0 = Math.floor((x - radius) / CHUNK_W);
    const c1 = Math.floor((x + radius) / CHUNK_W);
    for (let i = c0; i <= c1; i++) {
      for (const t of this.trees.get(i) ?? []) {
        if (t.alive && Phaser.Math.Distance.Between(x, y, t.x, t.y) <= radius) out.push(t);
      }
    }
    return out;
  }

  /** Applies chop damage. Returns true when the tree falls. */
  damageTree(tree: TreeEntity, amount: number): boolean {
    if (!tree.alive) return false;
    tree.health -= amount;
    tree.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(60, () => tree.alive && tree.sprite.clearTint());
    this.scene.tweens.add({
      targets: tree.sprite,
      angle: { from: -3, to: 0 },
      duration: 120
    });
    if (tree.health > 0) return false;
    tree.alive = false;
    this.scene.tweens.add({
      targets: tree.sprite,
      angle: 84,
      alpha: 0.4,
      y: tree.sprite.y + 3,
      duration: 500,
      ease: 'Cubic.In',
      onComplete: () => tree.sprite.destroy()
    });
    return true;
  }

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
    const riverY = side === 'top' ? tiles * TILE : GAME_HEIGHT - tiles * TILE;
    // The river opens into the boss lake: banks recede to slivers.
    const lake = this.lakeFactor(x);
    if (lake <= 0) return riverY;
    const lakeY = side === 'top' ? 12 : GAME_HEIGHT - 12;
    return riverY + (lakeY - riverY) * lake;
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
        for (const t of this.trees.get(i) ?? []) t.sprite.destroy();
        this.trees.delete(i);
        for (const r of this.rocks.get(i) ?? []) {
          r.sprite.destroy();
          r.rapids.destroy();
        }
        this.rocks.delete(i);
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

    // Doodads on land. Trees are real (choppable) sprites; the rest is baked.
    const chunkTrees: TreeEntity[] = [];
    const doodads = rng.int(10, 16);
    for (let i = 0; i < doodads; i++) {
      const x = rng.range(4, CHUNK_W - 24);
      const side = rng.chance(0.5) ? 'top' : 'bottom';
      const wx = originX + x;
      const bankEdge = this.bankY(wx, side as 'top' | 'bottom');
      const key = rng.pick(['tree-0', 'tree-1', 'tree-2', 'tree-pine', 'bush-0', 'bush-1', 'rock-0', 'rock-1']);
      let y: number;
      if (side === 'top') {
        const depth = bankEdge - TILE;
        if (depth < 24) continue;
        y = rng.range(2, Math.max(3, depth - 30));
      } else {
        const room = GAME_HEIGHT - (bankEdge + TILE);
        if (room < 24) continue;
        y = bankEdge + TILE + rng.range(0, Math.max(1, room - 30));
      }
      if (key.startsWith('tree')) {
        const sprite = this.scene.add.image(originX + x, y, key).setOrigin(0, 0).setDepth(2.5);
        chunkTrees.push({
          sprite,
          x: originX + x + sprite.width / 2,
          y: y + sprite.height - 4,
          health: TreeConfig.health,
          maxHealth: TreeConfig.health,
          alive: true
        });
      } else {
        stamp(key, x, y);
      }
    }
    this.trees.set(index, chunkTrees);

    // Mid-river rocks: hull hazards you steer around. Kept off the first
    // chunks so a fresh ship gets open water, and out of the boss lake.
    const chunkRocks: RockEntity[] = [];
    const nearLake = originX + CHUNK_W > this.lakeStartX - CHUNK_W;
    if (index > 1 && !nearLake) {
      const rockCount = rng.chance(0.55) ? rng.int(1, RockConfig.maxPerChunk) : 0;
      for (let i = 0; i < rockCount; i++) {
        const rx = originX + rng.range(30, CHUNK_W - 30);
        const top = this.bankY(rx, 'top') + 26;
        const bot = this.bankY(rx, 'bottom') - 26;
        if (bot - top < 30) continue;
        const ry = rng.range(top, bot);
        const rapids = this.scene.add.sprite(rx, ry + 2, 'rapids').setDepth(3.4).setAlpha(0.9);
        rapids.play('rapids-churn');
        const sprite = this.scene.add.image(rx, ry, 'rock-water').setDepth(3.5);
        chunkRocks.push({ sprite, rapids, x: rx, y: ry, cooldownUntil: 0 });
        this.onRockSpawned?.(rx, ry);
      }
    }
    this.rocks.set(index, chunkRocks);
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
    for (const list of this.trees.values()) for (const t of list) t.sprite.destroy();
    this.trees.clear();
    for (const list of this.rocks.values())
      for (const r of list) {
        r.sprite.destroy();
        r.rapids.destroy();
      }
    this.rocks.clear();
  }
}

export const CHUNK_WIDTH = CHUNK_W;
export { GAME_WIDTH };
