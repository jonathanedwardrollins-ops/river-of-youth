import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/GameConfig';
import { AudioManager } from '../audio/AudioManager';
import { MusicManager } from '../audio/MusicManager';
import { C } from '../gfx/Palette';

/** Pause overlay: resume / controls / restart / menu / audio. */
export class PauseScene extends Phaser.Scene {
  private controlsShown = false;
  private controlsText?: Phaser.GameObjects.Text;

  constructor() {
    super('Pause');
  }

  create(): void {
    this.controlsShown = false;
    this.controlsText = undefined;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0e1c33, 0.6).setOrigin(0);
    this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 200, 190, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.97)
      .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(C.outline).color);
    this.add
      .text(GAME_WIDTH / 2, 60, 'PAUSED', { fontFamily: 'monospace', fontSize: '14px', color: '#d8cdae' })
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
      return t;
    };

    mkBtn(85, 'RESUME', () => this.resume());
    mkBtn(107, 'CONTROLS', () => this.toggleControls());
    mkBtn(129, 'RESTART', () => {
      this.scene.stop('UI');
      this.scene.stop('Game');
      this.scene.stop();
      this.scene.start('Game');
    });
    mkBtn(151, 'MAIN MENU', () => {
      AudioManager.instance.stopRain();
      MusicManager.stopAll();
      this.scene.stop('UI');
      this.scene.stop('Game');
      this.scene.stop();
      this.scene.start('Menu');
    });
    const audioBtn = mkBtn(173, this.audioLabel(), () => {
      AudioManager.instance.toggleMute();
      audioBtn.setText(this.audioLabel());
    });

    // Split volume rows: music and effects, adjusted independently.
    const am = AudioManager.instance;
    const mkVol = (y: number, label: string, get: () => number, set: (v: number) => void) => {
      const volLabel = this.add
        .text(GAME_WIDTH / 2, y, `${label} ${Math.round(get() * 10)}`, {
          fontFamily: 'monospace',
          fontSize: '8px',
          color: '#b3a686'
        })
        .setOrigin(0.5);
      const mkStep = (x: number, sym: string, d: number) => {
        const b = this.add
          .text(x, y, sym, { fontFamily: 'monospace', fontSize: '12px', color: '#d8cdae' })
          .setOrigin(0.5)
          .setInteractive({ useHandCursor: true });
        b.on('pointerdown', () => {
          set(Math.max(0, Math.min(1, get() + d)));
          volLabel.setText(`${label} ${Math.round(get() * 10)}`);
          am.play('click');
        });
      };
      mkStep(GAME_WIDTH / 2 - 60, '-', -0.1);
      mkStep(GAME_WIDTH / 2 + 60, '+', 0.1);
    };
    mkVol(193, 'music', () => am.musicVolume, (v) => am.setMusicVolume(v));
    mkVol(207, 'fx', () => am.sfxVolume, (v) => am.setSfxVolume(v));

    this.input.keyboard!.on('keydown-ESC', () => this.resume());
  }

  private audioLabel(): string {
    return AudioManager.instance.muted ? 'AUDIO: OFF' : 'AUDIO: ON';
  }

  private toggleControls(): void {
    if (this.controlsShown) {
      this.controlsText?.destroy();
      this.controlsShown = false;
      return;
    }
    this.controlsShown = true;
    this.controlsText = this.add
      .text(
        GAME_WIDTH / 2,
        GAME_HEIGHT / 2,
        [
          'WASD move (steers at wheel)   mouse aim',
          'E wheel/trade   F eat   SPACE fire deck guns',
          '1 hand weapon   2 thrower   3 food',
          '(tap the same key again to cycle that slot)',
          'LMB use/chop   B build   RMB drop (shift: stack)',
          'Esc pause   M mute   F2 debug'
        ].join('\n'),
        {
          fontFamily: 'monospace',
          fontSize: '8px',
          color: '#d8cdae',
          backgroundColor: '#241c12',
          padding: { x: 6, y: 4 },
          align: 'center'
        }
      )
      .setOrigin(0.5)
      .setDepth(5);
  }

  private resume(): void {
    this.scene.resume('Game');
    this.scene.resume('UI');
    this.scene.stop();
  }
}
