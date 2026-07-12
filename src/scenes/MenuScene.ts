import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, GAME_TITLE } from '../config/GameConfig';
import { AudioManager } from '../audio/AudioManager';
import { C } from '../gfx/Palette';

/** Main menu: Play / Controls / Audio toggle over an animated river vista. */
export class MenuScene extends Phaser.Scene {
  private controlsPanel?: Phaser.GameObjects.Container;

  constructor() {
    super('Menu');
  }

  create(): void {
    // Background: flowing water + banks, echoing the reference mood.
    const water = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'water').setOrigin(0);
    this.tweens.add({
      targets: water,
      tilePositionX: 200,
      duration: 12000,
      repeat: -1
    });
    for (let x = 0; x < GAME_WIDTH; x += 16) {
      this.add.image(x, 0, 'grass-0').setOrigin(0);
      this.add.image(x, 16, 'dirt-0').setOrigin(0);
      this.add.image(x, GAME_HEIGHT - 16, 'grass-1').setOrigin(0);
      this.add.image(x, GAME_HEIGHT - 32, 'dirt-1').setOrigin(0);
    }
    this.add.image(30, 4, 'tree-0').setOrigin(0);
    this.add.image(150, 2, 'tree-pine').setOrigin(0);
    this.add.image(300, 4, 'tree-1').setOrigin(0);
    this.add.image(420, 3, 'tree-2').setOrigin(0);
    this.add.image(90, GAME_HEIGHT - 44, 'tree-2').setOrigin(0);
    this.add.image(360, GAME_HEIGHT - 46, 'tree-0').setOrigin(0);
    this.add.image(230, 120, 'debris');
    this.add.image(120, 150, 'lilypad');
    this.add.image(390, 90, 'lilypad');

    // Raft vignette with the explorer.
    const raft = this.add.container(200, 120);
    for (const [gx, gy] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1]
    ]) {
      raft.add(this.add.image(gx * 16, gy * 16, 'raft-tile', 0).setOrigin(0));
    }
    raft.add(this.add.image(16, 8, 'player-down', 0));
    this.tweens.add({ targets: raft, y: 124, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    // Title plaque
    const title = this.add
      .text(GAME_WIDTH / 2, 52, GAME_TITLE, {
        fontFamily: 'Georgia, serif',
        fontSize: '28px',
        color: '#d8cdae',
        stroke: '#241c12',
        strokeThickness: 5
      })
      .setOrigin(0.5);
    this.add
      .text(GAME_WIDTH / 2, 72, '~ an expedition for the Fountain of Youth ~', {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#b3a686',
        stroke: '#241c12',
        strokeThickness: 3
      })
      .setOrigin(0.5);
    this.tweens.add({ targets: title, y: 50, duration: 2200, yoyo: true, repeat: -1, ease: 'Sine.InOut' });

    this.makeButton(GAME_WIDTH / 2, 150, 'PLAY', () => {
      AudioManager.instance.unlock();
      AudioManager.instance.play('click');
      this.scene.start('Game');
    });
    this.makeButton(GAME_WIDTH / 2, 178, 'CONTROLS', () => {
      AudioManager.instance.unlock();
      AudioManager.instance.play('click');
      this.toggleControls();
    });
    const audioBtn = this.makeButton(GAME_WIDTH / 2, 206, this.audioLabel(), () => {
      AudioManager.instance.unlock();
      const muted = AudioManager.instance.toggleMute();
      audioBtn.setText(this.audioLabel());
      if (!muted) AudioManager.instance.play('click');
    });

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 12, 'a rough-cut prototype — expect splinters', {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: '#b3a686'
      })
      .setOrigin(0.5);
  }

  private audioLabel(): string {
    return AudioManager.instance.muted ? 'AUDIO: OFF' : 'AUDIO: ON';
  }

  private makeButton(x: number, y: number, label: string, onClick: () => void): Phaser.GameObjects.Text {
    const txt = this.add
      .text(x, y, label, {
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#d8cdae',
        backgroundColor: '#4a3826',
        padding: { x: 10, y: 4 }
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    txt.on('pointerover', () => txt.setStyle({ backgroundColor: '#6e5636' }));
    txt.on('pointerout', () => txt.setStyle({ backgroundColor: '#4a3826' }));
    txt.on('pointerdown', onClick);
    return txt;
  }

  private toggleControls(): void {
    if (this.controlsPanel) {
      this.controlsPanel.destroy();
      this.controlsPanel = undefined;
      return;
    }
    const lines = [
      'WASD ......... move (steers while at the wheel)',
      'E ............ take/release wheel, trade, eat',
      'Mouse ........ aim',
      'Left click ... use weapon / chop trees',
      'B ............ build mode (tiles & structures)',
      'Q or Tab ..... ready the oar (weapon)',
      '1-0 .......... select inventory slot',
      'Right click .. drop 1 (Shift: whole stack)',
      'Esc .......... pause',
      'M ............ mute    F2 ... debug overlay'
    ];
    const panel = this.add.container(GAME_WIDTH / 2, 130).setDepth(10);
    const bg = this.add
      .rectangle(0, 0, 300, 150, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.96)
      .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(C.outline).color);
    panel.add(bg);
    panel.add(
      this.add
        .text(0, -60, 'CONTROLS', { fontFamily: 'monospace', fontSize: '11px', color: '#d8cdae' })
        .setOrigin(0.5)
    );
    panel.add(
      this.add
        .text(-140, -46, lines.join('\n'), {
          fontFamily: 'monospace',
          fontSize: '8px',
          color: '#d8cdae',
          lineSpacing: 3
        })
        .setOrigin(0, 0)
    );
    bg.setInteractive();
    bg.on('pointerdown', () => this.toggleControls());
    this.controlsPanel = panel;
  }
}
