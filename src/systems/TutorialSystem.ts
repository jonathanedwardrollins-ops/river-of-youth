/**
 * Contextual tutorial tips for first voyages. Each tip fires once, when the
 * moment it teaches actually arrives; tips a player beats to the punch are
 * skipped silently. On by default, off via the menu settings toggle.
 */
import { eventBus, GameEvent } from '../core/EventBus';
import type { GameScene } from '../scenes/GameScene';

interface TutStep {
  id: string;
  /** Fire the tip now? */
  when: () => boolean;
  /** Already learned it — retire the tip without showing. */
  skip?: () => boolean;
  text: () => string;
}

const WEAPON_IDS = ['sword', 'bow', 'crossbow', 'hatchet', 'dynamite'];

export class TutorialSystem {
  private t = 0;
  private cooldown = 0;
  private done = new Set<string>();
  private steered = false;
  private steps: TutStep[];

  constructor(
    private gs: GameScene,
    public enabled: boolean
  ) {
    const g = gs;
    this.steps = [
      {
        id: 'goal',
        when: () => this.t > 2,
        text: () =>
          g.endless
            ? 'Your goal: survive as many nights as you can. If you or your ship go down, the voyage ends.'
            : 'Your goal: survive the nights and reach mile 100. If you or your ship go down, the voyage ends.'
      },
      {
        id: 'steer',
        when: () => this.t > 10,
        skip: () => this.steered,
        text: () => "Walk to the ship's wheel and press E to steer (W/S). Press E again to let go."
      },
      {
        id: 'merchant',
        when: () => {
          const stand = g.trader.stand;
          if (!stand) return false;
          const cx = g.cameras.main.scrollX;
          return stand.x > cx - 20 && stand.x < cx + 500;
        },
        text: () => 'A merchant ashore! Steer close, walk over, and press E beside the stand to trade.'
      },
      {
        id: 'chop',
        when: () => this.t > 40,
        text: () => 'Trees hide lumber — go ashore and chop them with clicks (10 oar whacks, or 3 with a hatchet).'
      },
      {
        id: 'inventory',
        when: () => g.inventory.slots.some((s) => s && WEAPON_IDS.includes(s.itemId)),
        text: () => 'Slot 1 is your oar, slot 2 your weapon (press 2 again to cycle), slot 3 your food. F eats.'
      },
      {
        id: 'night',
        when: () => g.dayNight.phase === 'night',
        text: () => 'Night creatures drop coins and loot when slain — fight with clicks; SPACE fires your deck guns.'
      },
      {
        id: 'cargo',
        when: () => g.inventory.slots.filter((s) => s).length >= 4,
        text: () => 'Cargo piles up bottom-left. Right-click a stack to drop one (hold Shift to drop it all).'
      },
      {
        id: 'repair',
        when: () => g.raft.grid.all().some((t) => t.health < t.maxHealth),
        text: () => 'Your hull is taking damage! Repair planks in build mode (B) or at a shipyard — lose them all and you sink.'
      }
    ];
  }

  update(dt: number): void {
    if (!this.enabled || this.done.size >= this.steps.length) return;
    this.t += dt;
    this.cooldown -= dt;
    if (this.gs.atWheel) this.steered = true;
    if (this.cooldown > 0) return;
    for (const step of this.steps) {
      if (this.done.has(step.id)) continue;
      if (step.skip?.()) {
        this.done.add(step.id);
        continue;
      }
      if (step.when()) {
        this.done.add(step.id);
        eventBus.emit(GameEvent.TutorialHint, { text: step.text() });
        this.cooldown = 10; // let each lesson breathe
        break;
      }
    }
  }
}
