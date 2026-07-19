import Phaser from 'phaser';
import { generateAllTextures } from '../gfx/TextureFactory';

/**
 * No files to download — all art is generated procedurally here, and
 * animations are registered once for the whole game.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super('Preload');
  }

  preload(): void {
    // The only real assets: the three music beds.
    this.load.audio('music-day', 'audio/day-song.mp3');
    this.load.audio('music-night', 'audio/night-song.mp3');
    this.load.audio('music-shop', 'audio/shop-song.mp3');
  }

  create(): void {
    generateAllTextures(this, this.registry.get('seed') as number);
    this.createAnims();
    this.scene.start('Menu');
  }

  private createAnims(): void {
    const mk = (key: string, tex: string, frames: number[], frameRate: number, repeat = -1) => {
      if (this.anims.exists(key)) return;
      this.anims.create({
        key,
        frames: frames.map((f) => ({ key: tex, frame: f })),
        frameRate,
        repeat
      });
    };
    for (const dir of ['down', 'up', 'side', 'side-l']) {
      mk(`player-${dir}-walk`, `player-${dir}`, [1, 0, 2, 0], 8);
    }
    mk('player-swim', 'player-swim', [0, 1], 4);
    mk('piranha-swim', 'piranha', [0, 1], 6);
    mk('piranha-bite', 'piranha', [2, 0], 8, 0);
    mk('mosquito-fly', 'mosquito', [0, 1], 14);
    mk('croc-swim', 'croc', [0, 1], 3);
    mk('croc-bite', 'croc', [2, 0], 6, 0);
    mk('boar-walk', 'boar', [0, 1], 6);
    mk('fish-swim', 'fish', [0, 1], 4);
    mk('snake-coil', 'snake', [0, 1], 3);
    mk('shimmer-sparkle', 'shimmer', [0, 1], 3);
    mk('rapids-churn', 'rapids', [0, 1], 5);
    mk('nessie-swim', 'nessie', [0, 1], 3);
    mk('fountain-flow', 'fountain', [0, 1], 4);
    mk('water-flow', 'water', [0, 1, 2, 3], 5);
  }
}
