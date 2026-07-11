import Phaser from 'phaser';

/**
 * Helpers for building textures from character pixel maps and small
 * procedural drawing routines. All game art is generated here at boot so the
 * project ships zero binary assets while matching the reference palette.
 */

export type CharPalette = Record<string, string>;

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [canvas, ctx];
}

/** Draws a character map onto a context at (ox, oy). '.' and ' ' are transparent. */
export function drawMap(
  ctx: CanvasRenderingContext2D,
  rows: string[],
  pal: CharPalette,
  ox = 0,
  oy = 0
): void {
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = pal[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(ox + x, oy + y, 1, 1);
    }
  }
}

/** Registers a single-frame texture from a char map. */
export function addMapTexture(
  scene: Phaser.Scene,
  key: string,
  rows: string[],
  pal: CharPalette
): void {
  const w = Math.max(...rows.map((r) => r.length));
  const h = rows.length;
  const [canvas, ctx] = makeCanvas(w, h);
  drawMap(ctx, rows, pal);
  scene.textures.addCanvas(key, canvas);
}

/** Registers a horizontal spritesheet from equally sized char-map frames. */
export function addMapSheet(
  scene: Phaser.Scene,
  key: string,
  frames: string[][],
  pal: CharPalette
): void {
  const w = Math.max(...frames[0].map((r) => r.length));
  const h = frames[0].length;
  const [canvas, ctx] = makeCanvas(w * frames.length, h);
  frames.forEach((rows, i) => drawMap(ctx, rows, pal, i * w, 0));
  const tex = scene.textures.addCanvas(key, canvas);
  if (tex) {
    for (let i = 0; i < frames.length; i++) {
      tex.add(i, 0, i * w, 0, w, h);
    }
  }
}

/** Mirrors a char map horizontally (for left/right facing variants). */
export function flipMap(rows: string[]): string[] {
  return rows.map((r) => r.split('').reverse().join(''));
}
