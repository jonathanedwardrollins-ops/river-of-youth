import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/GameConfig';
import { AudioManager } from '../audio/AudioManager';
import { C } from '../gfx/Palette';
import type { RunStats } from './GameScene';

/** End screen: cause of death, expedition tally, restart / menu. */
export class GameOverScene extends Phaser.Scene {
  private stats!: RunStats;

  constructor() {
    super('GameOver');
  }

  init(data: RunStats): void {
    this.stats = data ?? {
      enemiesKilled: 0,
      tilesBuilt: 0,
      itemsCollected: 0,
      day: 1,
      miles: 0,
      cause: 'lost to the river'
    };
  }

  create(): void {
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0e1c33, 0.85).setOrigin(0);
    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 240, 185, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.97)
      .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(C.outline).color);

    this.add
      .text(GAME_WIDTH / 2, 62, 'THE EXPEDITION ENDS', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#d85a4a'
      })
      .setOrigin(0.5);
    this.add
      .text(GAME_WIDTH / 2, 80, `— ${this.stats.cause} —`, {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#d8cdae'
      })
      .setOrigin(0.5);

    const lines = [
      `Day reached ........ ${this.stats.day}`,
      `Miles traveled ..... ${this.stats.miles}`,
      `Enemies defeated ... ${this.stats.enemiesKilled}`,
      `Raft tiles built ... ${this.stats.tilesBuilt}`,
      `Items collected .... ${this.stats.itemsCollected}`
    ];
    this.add
      .text(GAME_WIDTH / 2, 118, lines.join('\n'), {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#b3a686',
        lineSpacing: 4
      })
      .setOrigin(0.5);

    const mkBtn = (y: number, label: string, cb: () => void) => {
      const t = this.add
        .text(GAME_WIDTH / 2, y, label, {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#d8cdae',
          backgroundColor: '#6e5636',
          padding: { x: 8, y: 3 }
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerover', () => t.setStyle({ backgroundColor: '#8a6d46' }));
      t.on('pointerout', () => t.setStyle({ backgroundColor: '#6e5636' }));
      t.on('pointerdown', cb);
    };
    mkBtn(158, 'RESTART (R)', () => this.restart());
    mkBtn(180, 'MAIN MENU', () => {
      AudioManager.instance.play('click');
      this.scene.start('Menu');
    });

    this.input.keyboard!.on('keydown-R', () => this.restart());
  }

  private restart(): void {
    AudioManager.instance.play('click');
    this.scene.start('Game');
  }
}
