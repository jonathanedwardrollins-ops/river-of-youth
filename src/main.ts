import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH } from './config/GameConfig';
import { BootScene } from './scenes/BootScene';
import { PreloadScene } from './scenes/PreloadScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { UIScene } from './scenes/UIScene';
import { PauseScene } from './scenes/PauseScene';
import { GameOverScene } from './scenes/GameOverScene';
import { VictoryScene } from './scenes/VictoryScene';

// `?bg` keeps the loop ticking in hidden/background tabs (setTimeout instead
// of requestAnimationFrame) — used for automated testing; not for normal play.
const backgroundMode = new URLSearchParams(location.search).has('bg');

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#1b3a50',
  pixelArt: true,
  roundPixels: true,
  fps: backgroundMode ? { forceSetTimeOut: true, target: 30 } : undefined,
  scale: {
    mode: Phaser.Scale.NONE,
    // Centering is handled by #game-container's flexbox (Phaser's own
    // auto-center mismeasures when zoom is driven manually).
    autoCenter: Phaser.Scale.NO_CENTER
  },
  scene: [BootScene, PreloadScene, MenuScene, GameScene, UIScene, PauseScene, GameOverScene, VictoryScene]
});

// Handy for debugging from the console.
(window as unknown as { roy: Phaser.Game }).roy = game;

/**
 * Integer scaling for crisp pixels: zoom to the largest whole multiple that
 * fits the window; fall back to fractional fit only when the window is
 * smaller than the internal resolution.
 */
function applyIntegerScale(): void {
  const zw = window.innerWidth / GAME_WIDTH;
  const zh = window.innerHeight / GAME_HEIGHT;
  const fit = Math.min(zw, zh);
  const zoom = fit >= 1 ? Math.floor(fit) : fit;
  game.scale.setZoom(zoom);
}

window.addEventListener('resize', applyIntegerScale);
applyIntegerScale();
