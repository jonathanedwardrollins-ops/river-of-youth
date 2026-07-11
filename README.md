# River of Youth

A browser-based 2D survival prototype built with **Phaser 3 + TypeScript + Vite**.
You are an early-1800s explorer rafting down an unknown river in search of the
Fountain of Youth. Collect driftwood by day, expand your raft, trade with the
raccoon-capped merchant brothers — and survive what the river sends at night.

> The working title lives in [`src/config/GameConfig.ts`](src/config/GameConfig.ts)
> (`GAME_TITLE`) so it can be renamed in one place.

---

## Setup

```bash
npm install
npm run dev      # local dev server (Vite, defaults to port 5175)
npm run build    # typecheck + production build into dist/
npm run preview  # serve the production build locally
npm test         # unit tests (vitest)
```

Requires Node 18+. No backend, no accounts, no external assets — every sprite
and sound is generated procedurally at boot (pixel maps + WebAudio synthesis),
palette-matched to the reference sheets in `RoY Assets/`.

## Controls

| Input | Action |
| --- | --- |
| **WASD** | Move (steers the raft while the oar is readied and you're aboard) |
| **Mouse** | Aim |
| **Left click** | Use equipped weapon/item (or place a tile in build mode) |
| **E** | Interact (trader) / eat selected food |
| **B** | Toggle build mode (place raft tiles, 1 wood each) |
| **Q / Tab** | Ready the permanent oar |
| **1–0** | Select inventory slot |
| **Right-click a hotbar slot** | Drop one unit (**Shift**: whole stack) |
| **Esc** | Pause / close menus |
| **M** | Mute |
| **R** | Restart from the game-over screen |
| **F2** | Debug overlay (FPS, seed, states, collision bounds) |

### How to play

- The current carries the raft left→right through the world; the camera
  follows the raft. Ready the oar (Q) to steer — vertical steering is
  stronger than horizontal, and you brace against the raft edge so you
  won't fall off. Select anything else to walk freely, swim, or go ashore.
- Days and nights last 60 s each (see the sun/moon track, top-right).
- By day: gather floating wood/food/cloth, reach the riverside trader
  (one appears each day — Wayne, Dwayne, Blaine, Zayne, or Thayne),
  expand the raft in build mode.
- By night: piranhas gnaw raft edge tiles, mosquitoes hunt you, and
  eventually a crocodile arrives. Aim with the mouse; oar, thrown spears,
  food/coconuts, bow and crossbow (both use arrows) all work.
- Individual tiles have health. Sections cut off from the core tile
  (marked with a brass ring) detach and drift away with any cargo stored
  on them. Inventory capacity scales with connected raft size (2–10 slots).
- You lose when your health hits zero or no raft tiles remain.

## Architecture

```
src/
  config/        GameConfig (title/resolution), BalanceConfig (all tunables), 
  core/          EventBus (typed cross-scene events), Rng (seeded mulberry32)
  gfx/           Palette, PixelArt helpers, TextureFactory (all art, generated at boot)
  audio/         AudioManager (WebAudio-synthesized SFX, volume/mute)
  items/         ItemRegistry, RecipeRegistry (data-driven items/recipes)
  raft/          RaftGrid (pure logic: adjacency/connectivity/detachment),
                 RaftManager (sprites, physics, damage), StructureManager
  world/         RiverChunkManager (streamed procedural chunks, analytic banks),
                 DayNightSystem (pure state machine)
  systems/       InventoryManager (pure), InventoryPiles (cargo on deck),
                 CombatSystem, TraderSystem, TradeLogic (pure)
  entities/      Player, ProjectileManager, PickupManager,
                 enemies/ (EnemyBase FSM, Piranha, Mosquito, Crocodile, EnemyDirector)
  scenes/        Boot → Preload → Menu → Game + UI (overlay) / Pause / GameOver
  types/         SaveDataTypes (reserved for a future save system)
tests/           vitest unit tests for the pure-logic modules
```

Design notes:

- **Internal resolution 480×270 (16:9), 16 px tiles**, scaled to the window
  with integer zoom (fractional only when the window is smaller than 480×270),
  `pixelArt: true` — no sprite blur.
- **Real world objects**: the river scrolls because the camera follows the
  raft through world space. Banks are an analytic function of x (seeded), so
  collision queries and the baked chunk art always agree, and the channel is
  always navigable.
- **Data-driven content**: items, weapons, recipes, structures, enemy counts
  and every balance number live in registries/`BalanceConfig`, so new content
  doesn't require touching gameplay code.
- **EventBus** decouples gameplay from HUD/UI scenes.
- The world seed is logged to the console (`WORLD_SEED` in GameConfig pins it).
- `?bg` URL flag switches Phaser to a setTimeout loop for automated testing in
  hidden tabs; irrelevant for normal play.

## Deployment

The build is fully static (`dist/`) with relative paths (`base: './'`), so it
works from any subdirectory:

- **GitHub Pages**: `npm run build`, publish `dist/` (e.g. `gh-pages -d dist`
  or a Pages workflow).
- **Netlify / Vercel**: build command `npm run build`, output directory `dist`.
- **itch.io**: `cd dist && zip -r ../river-of-youth.zip .`, upload the zip as
  an HTML game with `index.html` as the entry.

## Known limitations

- All art is original procedural placeholder pixel art in the reference
  palette; the hand-painted look of the reference sheets (dense dithering,
  soft shadows) is only approximated. Slicing real sprite sheets from
  `RoY Assets/` is the natural next art pass.
- The trader shop uses simple text buttons; no gamepad/touch input yet.
- Enemies use straightforward FSMs; pathing is direct (no avoidance).
- The sail is craftable but decorative — structures beyond the storage crate
  are data definitions only.
- Difficulty scales only lightly per night; no biomes or milestones yet.
- Audio is minimal synthesized SFX; no music.
- No save system (types are reserved in `SaveDataTypes.ts`).

## Roadmap (prioritized)

1. **Different raft materials** — per-material durability/buoyancy in
   `RaftTile`, new registry entries.
2. **Steering wheel** — placeable structure granting stronger steering while
   manned (structure `interaction: 'steer'` is already stubbed).
3. **Functional sails and masts** — wind vector in `CurrentSystem`, sail
   boosts downstream speed; mast prerequisite.
4. **Cannons** — placed structure, aimed like the crossbow, heavy knockback,
   cannonball ammo.
5. **Mounted crossbows** — manned turret using the existing weapon stats.
6. **Automated defenses** — turret AI reusing EnemyDirector's target queries.
7. **Advanced weapons** — swords/scimitars/atlatl as `WeaponStats` entries.
8. **Armor** — damage-reduction slot on the player.
9. **Crafting** — more recipes, crafting away from the trader.
10. **More trader brothers** — per-brother stock/prices/dialogue tables.
11. **Lions and shoreline predators** — land enemies that punish bank trips.
12. **River biomes** — palette/doodad/enemy sets per chunk region.
13. **Increasing difficulty** — richer EncounterConfig curves.
14. **Objectives and expedition milestones** — distance markers, landmarks.
15. **Fountain of Youth campaign progression** — final destination, win state.
16. **Mobile controls** — virtual stick + buttons (input already centralized).
17. **Save files** — serialize via `SaveDataTypes`.

## Testing

`npm test` covers the pure logic: raft adjacency/connectivity/detachment,
inventory stacking and capacity progression, day/night state machine,
buy/sell transactions, recipe validation, and damage-math sanity checks.
Everything Phaser-facing was verified by playing the build in a browser
(steering, swimming, building, night raids, trading, crafting, death,
restart, pause, debug overlay).
