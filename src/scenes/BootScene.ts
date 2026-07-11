import Phaser from 'phaser';
import { WORLD_SEED } from '../config/GameConfig';

/** Establishes the run seed and hands off to preload. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create(): void {
    const seed = WORLD_SEED ?? Math.floor(Math.random() * 0xffffffff);
    this.registry.set('seed', seed);
    // eslint-disable-next-line no-console
    console.info(`[River of Youth] world seed: ${seed}`);
    this.scene.start('Preload');
  }
}
