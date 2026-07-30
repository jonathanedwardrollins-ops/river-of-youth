import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/GameConfig';
import { AudioManager } from '../audio/AudioManager';
import { SaveManager } from '../systems/SaveManager';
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
    // A surviving save means a checkpoint stands — chiefly after falling to
    // the Guardian, whose lake can be attempted again.
    const save = SaveManager.load();
    if (save) {
      mkBtn(156, 'CONTINUE FROM CHECKPOINT', () => {
        AudioManager.instance.play('click');
        this.registry.set('seed', save.seed);
        this.registry.set('difficulty', save.difficulty);
        this.registry.set('endless', save.endless);
        this.registry.set('devMode', save.devMode);
        this.registry.set('loadSave', true);
        this.scene.start('Game');
      });
      mkBtn(176, 'NEW VOYAGE (R)', () => this.restart());
      mkBtn(196, 'MAIN MENU', () => {
        AudioManager.instance.play('click');
        this.scene.start('Menu');
      });
    } else {
      mkBtn(158, 'RESTART (R)', () => this.restart());
      mkBtn(180, 'MAIN MENU', () => {
        AudioManager.instance.play('click');
        this.scene.start('Menu');
      });
    }

    this.input.keyboard!.on('keydown-R', () => this.restart());
  }

  private restart(): void {
    AudioManager.instance.play('click');
    SaveManager.clear(); // a fresh voyage leaves the old checkpoint behind
    this.registry.set('loadSave', false);
    this.scene.start('Game');
  }
}
