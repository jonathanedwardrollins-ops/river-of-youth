import Phaser from 'phaser';

/** Strongly-typed game event names. Payload types documented per event. */
export enum GameEvent {
  /** { phase: 'day' | 'night', day: number } */
  PhaseChanged = 'phase-changed',
  /** { day: number } */
  DayStarted = 'day-started',
  /** { health: number, max: number } */
  PlayerHealthChanged = 'player-health-changed',
  /** { cause: string } */
  PlayerDied = 'player-died',
  /** { tiles: number, maxTiles: number } */
  RaftChanged = 'raft-changed',
  /** { cause: string } */
  RaftDestroyed = 'raft-destroyed',
  /** InventorySnapshot */
  InventoryChanged = 'inventory-changed',
  /** { itemId: string, qty: number } */
  ItemPickedUp = 'item-picked-up',
  /** { text: string, color?: string } */
  Toast = 'toast',
  /** { coins: number } */
  CoinsChanged = 'coins-changed',
  /** { name: string } trader available for interaction */
  TraderPrompt = 'trader-prompt',
  /** open trader UI: { name: string } */
  TraderOpen = 'trader-open',
  TraderClose = 'trader-close',
  /** { on: boolean } */
  BuildModeChanged = 'build-mode-changed',
  /** { enemiesKilled, tilesBuilt, itemsCollected, day, cause } */
  GameOver = 'game-over',
  /** { text: string } generic interaction prompt, empty string hides */
  Prompt = 'prompt',
  /** { slot: number } */
  HotbarSelected = 'hotbar-selected',
  /** { slot: number, all: boolean } request from UI to drop items */
  DropRequested = 'drop-requested',
  /** UI requests: 'buy' | 'sell' | 'craft' with payload */
  TradeAction = 'trade-action',
  /** { title: string, text: string, done: boolean } tutorial card (done clears it) */
  TutorialHint = 'tutorial-hint',
  /** UI pressed NEXT on a tutorial card */
  TutorialAck = 'tutorial-ack'
}

/**
 * A single shared emitter for cross-scene game events.
 * Reset on gameplay restart to drop stale listeners.
 */
export const eventBus = new Phaser.Events.EventEmitter();

export function resetEventBus(): void {
  eventBus.removeAllListeners();
}
