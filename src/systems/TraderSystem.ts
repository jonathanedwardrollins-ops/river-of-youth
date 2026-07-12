import Phaser from 'phaser';
import { TraderConfig, TraderPersonalities, TraderPersonality, traderForDay } from '../config/BalanceConfig';
import { GAME_WIDTH } from '../config/GameConfig';
import { StockEntry, stockFor } from './TradeLogic';
import { Rng } from '../core/Rng';
import { eventBus, GameEvent } from '../core/EventBus';
import type { RiverChunkManager } from '../world/RiverChunkManager';

export type { StockEntry } from './TradeLogic';

/**
 * One merchant brother appears on a reachable bank each day. Handles spawn
 * placement, proximity prompting, and the data side of buy/sell/craft.
 * (The shop UI itself lives in UIScene.)
 */
export class TraderSystem {
  name = 'Thayne';
  personality: TraderPersonality = TraderPersonalities.Thayne;
  stand?: Phaser.GameObjects.Image;
  prop?: Phaser.GameObjects.Image;
  sign?: Phaser.GameObjects.Text;
  bubble?: Phaser.GameObjects.Text;
  open = false;
  /** Today's catalog. */
  stock: StockEntry[] = [];

  constructor(
    private scene: Phaser.Scene,
    private river: RiverChunkManager,
    private rng: Rng
  ) {}

  /** Greeting lines; rhyme-forward, per the family tradition. */
  greeting(): string {
    const lines = [
      `${this.name}'s the name, trade is the game!`,
      `Need a bite for tonight? My prices are mostly right.`,
      `Coin for cloth, wood for stew — ${this.name} has a deal for you.`,
      `Don't be shy, drift on by — what'll you buy?`
    ];
    return this.rng.pick(lines);
  }

  /** Spawns the daily stand ahead of the camera. Brothers alternate days. */
  spawnForDay(day: number, scrollX: number): void {
    this.despawn();
    this.name = traderForDay(day);
    this.personality = TraderPersonalities[this.name];
    this.stock = stockFor(this.personality);

    const x = scrollX + GAME_WIDTH + this.rng.range(300, 700);
    const side: 'top' | 'bottom' = this.rng.chance(0.5) ? 'top' : 'bottom';
    const bankY = this.river.bankY(x, side);
    // Stand sits on land close to the waterline so the raft can reach it.
    const y = side === 'top' ? Math.max(20, bankY - 26) : Math.min(250, bankY + 26);

    this.stand = this.scene.add.image(x, y, 'trader-stand').setDepth(5.7);
    // His trademark ware sits beside the stand: armor for Thayne, a cannon for Blaine.
    this.prop = this.scene.add.image(x + 30, y + 8, this.personality.prop).setDepth(5.7);
    this.sign = this.scene.add
      .text(x, y - 24, this.name, {
        fontFamily: 'monospace',
        fontSize: '8px',
        color: '#d8cdae',
        backgroundColor: '#241c12',
        padding: { x: 2, y: 1 }
      })
      .setOrigin(0.5)
      .setDepth(5.7);
    this.bubble = this.scene.add
      .text(x, y - 34, this.greeting(), {
        fontFamily: 'monospace',
        fontSize: '7px',
        color: '#241c12',
        backgroundColor: '#d8cdae',
        padding: { x: 2, y: 1 }
      })
      .setOrigin(0.5)
      .setDepth(5.71)
      .setVisible(false);
  }

  despawn(): void {
    // If the stand vanishes mid-trade (nightfall), close the shop first —
    // otherwise `open` sticks and swallows every E press afterward.
    if (this.open) this.closeShop();
    this.stand?.destroy();
    this.prop?.destroy();
    this.sign?.destroy();
    this.bubble?.destroy();
    this.stand = this.prop = undefined;
    this.sign = this.bubble = undefined;
  }

  /** Distance-based prompting. Returns true when the player is in range. */
  playerInRange(px: number, py: number): boolean {
    if (!this.stand) return false;
    return Phaser.Math.Distance.Between(px, py, this.stand.x, this.stand.y) < TraderConfig.interactRadius;
  }

  update(px: number, py: number): void {
    if (!this.stand) return;
    const near = this.playerInRange(px, py);
    this.bubble?.setVisible(near && !this.open);
  }

  openShop(): void {
    if (!this.stand || this.open) return;
    this.open = true;
    eventBus.emit(GameEvent.TraderOpen, { name: this.name });
  }

  closeShop(): void {
    if (!this.open) return;
    this.open = false;
    eventBus.emit(GameEvent.TraderClose);
  }
}

export { Trade } from './TradeLogic';
