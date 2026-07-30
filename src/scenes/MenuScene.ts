import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, GAME_TITLE } from '../config/GameConfig';
import { AudioManager } from '../audio/AudioManager';
import { SaveManager } from '../systems/SaveManager';
import { C } from '../gfx/Palette';

/** Main menu: Play / Controls / Audio toggle over an animated river vista. */
export class MenuScene extends Phaser.Scene {
  private controlsPanel?: Phaser.GameObjects.Container;
  private settingsPanel?: Phaser.GameObjects.Container;

  constructor() {
    super('Menu');
  }

  private startGame(difficulty: 'easy' | 'hard', endless = false): void {
    AudioManager.instance.play('click');
    this.registry.set('difficulty', difficulty);
    this.registry.set('endless', endless);
    this.scene.start('Game');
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

    // Raft vignette with the explorer (off to the side of the menu column).
    const raft = this.add.container(92, 150);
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

    // Three voyages, laid out plainly — no hidden sub-menus.
    const mkVoyage = (y: number, label: string, caption: string, bg: string, cb: () => void) => {
      const btn = this.makeButton(GAME_WIDTH / 2 - 40, y, label, () => {
        AudioManager.instance.unlock();
        cb();
      });
      btn.setStyle({ backgroundColor: bg, fixedWidth: 150, align: 'center' });
      btn.setOrigin(0.5);
      this.add
        .text(GAME_WIDTH / 2 + 44, y, caption, {
          fontFamily: 'monospace',
          fontSize: '7px',
          color: '#b3a686',
          stroke: '#241c12',
          strokeThickness: 2
        })
        .setOrigin(0, 0.5);
      return btn;
    };
    // A saved voyage waits at its last dawn.
    const save = SaveManager.load();
    if (save) {
      const mode = save.endless ? 'endless' : save.difficulty;
      mkVoyage(116, 'CONTINUE', `resume your ${mode} voyage\nat dawn of day ${save.day}`, '#8a6d2e', () => {
        AudioManager.instance.play('click');
        this.registry.set('seed', save.seed);
        this.registry.set('difficulty', save.difficulty);
        this.registry.set('endless', save.endless);
        this.registry.set('devMode', save.devMode);
        this.registry.set('loadSave', true);
        this.scene.start('Game');
      });
    }

    mkVoyage(140, 'EASY VOYAGE', 'a gentler river · ends at\nthe Fountain, mile 100', '#4d6a2e', () =>
      this.startGame('easy')
    );
    mkVoyage(166, 'HARD VOYAGE', 'the river as it truly is ·\nends at the Fountain', '#7a3a2e', () =>
      this.startGame('hard')
    );
    mkVoyage(192, 'ENDLESS', 'no fountain, no mercy —\nnights climb forever', '#3a3a6a', () =>
      this.startGame('hard', true)
    );

    // Utility row, side by side beneath the voyages.
    const controlsBtn = this.makeButton(GAME_WIDTH / 2 - 58, 222, 'CONTROLS', () => {
      AudioManager.instance.unlock();
      AudioManager.instance.play('click');
      this.toggleControls();
    });
    controlsBtn.setStyle({ fontSize: '9px' });
    const settingsBtn = this.makeButton(GAME_WIDTH / 2 + 58, 222, 'SETTINGS', () => {
      AudioManager.instance.unlock();
      AudioManager.instance.play('click');
      this.toggleSettings();
    });
    settingsBtn.setStyle({ fontSize: '9px' });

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

  private devLabel(): string {
    return this.registry.get('devMode') ? 'DEVELOPER MODE: ON' : 'DEVELOPER MODE: OFF';
  }

  private toggleSettings(): void {
    if (this.settingsPanel) {
      this.settingsPanel.destroy();
      this.settingsPanel = undefined;
      return;
    }
    this.controlsPanel?.destroy();
    this.controlsPanel = undefined;
    const panel = this.add.container(GAME_WIDTH / 2, 130).setDepth(10);
    this.settingsPanel = panel;
    const bg = this.add
      .rectangle(0, 0, 260, 168, Phaser.Display.Color.HexStringToColor(C.uiWood).color, 0.96)
      .setStrokeStyle(2, Phaser.Display.Color.HexStringToColor(C.outline).color);
    panel.add(bg);
    panel.add(
      this.add.text(0, -72, 'SETTINGS', { fontFamily: 'monospace', fontSize: '11px', color: '#d8cdae' }).setOrigin(0.5)
    );
    const am = AudioManager.instance;
    // Volume rows: label ... - value +
    const mkVol = (y: number, label: string, get: () => number, set: (v: number) => void) => {
      panel.add(
        this.add.text(-110, y, label, { fontFamily: 'monospace', fontSize: '9px', color: '#d8cdae' }).setOrigin(0, 0.5)
      );
      const val = this.add
        .text(60, y, `${Math.round(get() * 10)}`, { fontFamily: 'monospace', fontSize: '9px', color: '#e8bf5e' })
        .setOrigin(0.5);
      const mkStep = (x: number, sym: string, d: number) => {
        const b = this.add
          .text(x, y, sym, {
            fontFamily: 'monospace',
            fontSize: '11px',
            color: '#d8cdae',
            backgroundColor: '#6e5636',
            padding: { x: 4, y: 1 }
          })
          .setOrigin(0.5)
          .setInteractive({ useHandCursor: true });
        b.on('pointerdown', () => {
          set(Math.max(0, Math.min(1, get() + d)));
          val.setText(`${Math.round(get() * 10)}`);
          am.play('click');
        });
        panel.add(b);
      };
      mkStep(30, '-', -0.1);
      mkStep(90, '+', 0.1);
      panel.add(val);
    };
    mkVol(-52, 'MUSIC VOLUME', () => am.musicVolume, (v) => am.setMusicVolume(v));
    mkVol(-32, 'FX VOLUME', () => am.sfxVolume, (v) => am.setSfxVolume(v));

    const mkRow = (y: number, label: string, cb: (btn: Phaser.GameObjects.Text) => void) => {
      const t = this.add
        .text(0, y, label, {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#d8cdae',
          backgroundColor: '#6e5636',
          padding: { x: 6, y: 3 }
        })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true });
      t.on('pointerdown', () => cb(t));
      panel.add(t);
      return t;
    };
    mkRow(-8, this.audioLabel(), (btn) => {
      AudioManager.instance.toggleMute();
      btn.setText(this.audioLabel());
      if (!AudioManager.instance.muted) AudioManager.instance.play('click');
    });
    mkRow(16, this.tutorialLabel(), (btn) => {
      this.registry.set('tutorial', this.registry.get('tutorial') === false);
      btn.setText(this.tutorialLabel());
      AudioManager.instance.play('click');
    });
    mkRow(40, this.devLabel(), (btn) => {
      this.registry.set('devMode', !this.registry.get('devMode'));
      btn.setText(this.devLabel());
      AudioManager.instance.play('click');
    });
    panel.add(
      this.add
        .text(0, 66, 'Dev mode: F3 in-game for item spawner,\nphase skip, weather, waves, water-walking', {
          fontFamily: 'monospace',
          fontSize: '7px',
          color: '#b3a686',
          align: 'center'
        })
        .setOrigin(0.5)
    );
    bg.setInteractive();
    bg.on('pointerdown', () => this.toggleSettings());
  }

  private tutorialLabel(): string {
    return this.registry.get('tutorial') === false ? 'TUTORIAL TIPS: OFF' : 'TUTORIAL TIPS: ON';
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
      'E ............ take/release the wheel · trade',
      'Mouse ........ aim   Left click ... use / chop',
      '1 ............ hand weapon: oar / sword / hatchet',
      '2 ............ thrower: bow / crossbow / dynamite',
      '             (tap the same key again to cycle)',
      '3 / F ........ ready food / eat',
      'SPACE ........ fire the deck cannons & crossbows',
      'B ............ build mode (lay & repair planks)',
      'Right click .. drop cargo (Shift: whole stack)',
      'Esc .......... pause   M ... mute   F2 ... debug'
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
