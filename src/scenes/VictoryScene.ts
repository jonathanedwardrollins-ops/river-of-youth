import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/GameConfig';
import { AudioManager } from '../audio/AudioManager';
import { C } from '../gfx/Palette';
import type { RunStats } from './GameScene';

/** The expedition's triumph: the Fountain found, youth un-wasted. */
export class VictoryScene extends Phaser.Scene {
  private stats!: RunStats;

  constructor() {
    super('Victory');
  }

  init(data: RunStats): void {
    this.stats = data ?? {
      enemiesKilled: 0,
      tilesBuilt: 0,
      itemsCollected: 0,
      day: 1,
      miles: 100,
      cause: 'found the Fountain of Youth'
    };
  }

  create(): void {
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0e1c33, 0.9).setOrigin(0);
    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 300, 205, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.97)
      .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(C.coin).color);

    // The fountain itself, glimmering over the plaque.
    const fountain = this.add.sprite(GAME_WIDTH / 2, 58, 'fountain').setScale(1.2);
    fountain.play('fountain-flow');

    const title = this.add
      .text(GAME_WIDTH / 2, 92, 'You found the Fountain of Youth!', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#e8bf5e',
        stroke: '#241c12',
        strokeThickness: 3
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: title, alpha: { from: 0.75, to: 1 }, duration: 900, yoyo: true, repeat: -1 });
    this.add
      .text(GAME_WIDTH / 2, 108, 'No more will Youth be wasted on the Young!', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#d8cdae'
      })
      .setOrigin(0.5);

    const lines = [
      `Days on the river ... ${this.stats.day}`,
      `Miles traveled ...... ${this.stats.miles}`,
      `Enemies defeated .... ${this.stats.enemiesKilled}`,
      `Raft tiles built .... ${this.stats.tilesBuilt}`,
      `Items collected ..... ${this.stats.itemsCollected}`
    ];
    this.add
      .text(GAME_WIDTH / 2, 143, lines.join('\n'), {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#b3a686',
        lineSpacing: 3
      })
      .setOrigin(0.5);

    const mkBtn = (y: number, label: string, cb: () => void) => {
      const t = this.add
        .text(GAME_WIDTH / 2, y, label, {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#241c12',
          backgroundColor: '#c9942e',
          padding: { x: 8, y: 3 }
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerover', () => t.setStyle({ backgroundColor: '#e8bf5e' }));
      t.on('pointerout', () => t.setStyle({ backgroundColor: '#c9942e' }));
      t.on('pointerdown', cb);
    };
    mkBtn(184, 'SAIL AGAIN', () => {
      AudioManager.instance.play('click');
      this.scene.start('Game');
    });
    mkBtn(206, 'MAIN MENU', () => {
      AudioManager.instance.play('click');
      this.scene.start('Menu');
    });

    AudioManager.instance.play('day');
  }
}
