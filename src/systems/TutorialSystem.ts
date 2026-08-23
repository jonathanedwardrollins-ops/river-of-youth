/**
 * Contextual tutorial for first voyages. Each lesson arrives at the moment
 * it becomes useful, stops the world, and waits for the player to press
 * NEXT — nothing scrolls past unread. Lessons the player has already worked
 * out for themselves are retired silently.
 *
 * Only easy voyages are taught: hard, endless and resumed runs are left
 * alone, and Esc dismisses the whole course at any time.
 */
import { eventBus, GameEvent } from '../core/EventBus';
import type { GameScene } from '../scenes/GameScene';

interface TutStep {
  id: string;
  /** Fire the tip now? */
  when: () => boolean;
  /** Already learned it — retire the tip without showing. */
  skip?: () => boolean;
  title: string;
  text: () => string;
}

export class TutorialSystem {
  private t = 0;
  private done = new Set<string>();
  private steered = false;
  private chopped = false;
  private traded = false;
  private steps: TutStep[];
  /** A lesson is on screen and the world is held still. */
  showing: string | null = null;

  constructor(
    private gs: GameScene,
    public enabled: boolean
  ) {
    const g = gs;
    this.steps = [
      {
        id: 'goal',
        when: () => this.t > 1.5,
        title: 'THE EXPEDITION',
        text: () =>
          'Raft downriver to the Fountain of Youth at mile 100, surviving every night on the way.\n' +
          'If you fall — or your ship is torn apart — the expedition is over.'
      },
      {
        id: 'steer',
        when: () => this.t > 8,
        skip: () => this.steered,
        title: 'TAKE THE HELM',
        text: () =>
          "Walk onto the ship's wheel and press E to take it. W and S steer toward either bank.\n" +
          'Press E again to let go — the ship keeps drifting without you.'
      },
      {
        id: 'raft',
        when: () => this.t > 22,
        title: 'BUILD A BIGGER SHIP',
        text: () =>
          `Your hold grows with your ship: more planks, more cargo slots. Right now you have ${g.inventory.capacity}.\n` +
          'Press B for build mode and click open water beside the hull to lay a plank (3 wood).\n' +
          'Widen the deck before you reach a merchant, or you will have nowhere to put what you buy.'
      },
      {
        id: 'chop',
        when: () => this.t > 40,
        skip: () => this.chopped,
        title: 'LUMBER',
        text: () =>
          'The river gives away little. Steer ashore and click a tree to chop it —\n' +
          'ten swings with the oar, or three with a hatchet.'
      },
      {
        id: 'merchant',
        when: () => {
          const stand = g.trader.stand;
          if (!stand) return false;
          const cx = g.cameras.main.scrollX;
          return stand.x > cx - 20 && stand.x < cx + 480;
        },
        skip: () => this.traded,
        title: 'A MERCHANT ASHORE',
        text: () =>
          'A trading post! Steer close, step ashore, and press E beside the stand.\n' +
          'The brothers sell tools, weapons, ammunition, ship fittings and armor.'
      },
      {
        // The moment a first real weapon is in hand — cycling matters now.
        id: 'slots',
        when: () => g.meleeCycle().length > 1 || g.rangedCycle().length > 0,
        title: 'YOUR LOADOUT',
        text: () =>
          'You have a new weapon. Slot 1 holds hand weapons — the oar, plus any\n' +
          'sword or hatchet. Slot 2 holds throwers: bow, crossbow, dynamite.\n' +
          'Slot 3 is food (F eats).\n\n' +
          'Tap a slot key AGAIN to cycle through what it holds — the dots above\n' +
          'each slot show how many things are in it.'
      },
      {
        // Fires the first time the hold is genuinely full.
        id: 'cargo',
        when: () => g.inventory.slots.filter((s) => s).length >= g.inventory.capacity,
        title: 'THE HOLD IS FULL',
        text: () =>
          'You are out of cargo space — anything else you pick up is left behind.\n' +
          'Cargo sits along the bottom of the screen: right-click a stack to drop\n' +
          'one, or hold Shift to drop the lot.\n\n' +
          'A bigger ship carries more: lay another plank (B) to earn a slot.'
      },
      {
        id: 'night',
        when: () => g.dayNight.phase === 'night',
        title: 'THE NIGHT',
        text: () =>
          'Creatures come with the dark, and they carry coin and loot when felled.\n' +
          'Click to swing or shoot; press SPACE to fire every cannon and crossbow on deck.'
      },
      {
        id: 'repair',
        when: () => g.raft.grid.all().some((t) => t.health < t.maxHealth),
        title: 'DAMAGE',
        text: () =>
          'Your hull is splintering. In build mode (B) click a damaged plank to patch it,\n' +
          'or plate a sound one for double strength. A merchant shipyard does both too.'
      }
    ];
  }

  /** Everything left unshown is abandoned (Esc, or leaving easy mode). */
  skipAll(): void {
    this.enabled = false;
    this.showing = null;
    for (const s of this.steps) this.done.add(s.id);
    eventBus.emit(GameEvent.TutorialHint, { text: '', title: '', done: true });
  }

  /** Player pressed NEXT: retire the lesson and let the world move again. */
  acknowledge(): void {
    if (!this.showing) return;
    this.showing = null;
    eventBus.emit(GameEvent.TutorialHint, { text: '', title: '', done: true });
  }

  /** Watch for the player teaching themselves — those lessons are dropped. */
  noteAction(what: 'steer' | 'chop' | 'trade'): void {
    if (what === 'steer') this.steered = true;
    if (what === 'chop') this.chopped = true;
    if (what === 'trade') this.traded = true;
  }

  update(dt: number): void {
    if (!this.enabled || this.showing) return;
    if (this.done.size >= this.steps.length) return;
    this.t += dt;
    if (this.gs.atWheel) this.steered = true;
    for (const step of this.steps) {
      if (this.done.has(step.id)) continue;
      if (step.skip?.()) {
        this.done.add(step.id);
        continue;
      }
      if (step.when()) {
        this.done.add(step.id);
        this.showing = step.id;
        eventBus.emit(GameEvent.TutorialHint, { title: step.title, text: step.text(), done: false });
        return;
      }
    }
  }
}
