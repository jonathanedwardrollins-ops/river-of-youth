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
| **WASD** | Move on foot / steer while at the wheel |
| **E** | Take or release the wheel · trade · eat selected food |
| **Mouse** | Aim |
| **Left click** | Use weapon / chop trees / place in build mode |
| **B** | Toggle build mode (raft tiles and deck structures) |
| **Q / Tab** | Ready the permanent oar (a weapon — it does not steer) |
| **1–0** | Select inventory slot |
| **Right-click a hotbar slot** | Drop one unit (**Shift**: whole stack) |
| **Esc** | Pause / close menus |
| **M** | Mute |
| **R** | Restart from the game-over screen |
| **F2** | Debug overlay (FPS, seed, states, collision bounds) |

### How to play

- Every ship starts with a **steering wheel**. Walk up to it and press
  **E** to take the helm: W/S steer the ship toward either bank. Step away
  (E again) to walk the deck, swim, or go ashore — the ship sails on
  without you. Getting hit knocks you off the wheel. E also mans a
  **cannon or crossbow** you're standing beside (click to fire it).
- The hull is **locked to the current's pace** — it cannot speed up or
  slow down until you build a **mast** (crafted from 5 wood at a trader)
  and rig a **sail** (9 cloth) onto it. With a sail rig, A/D at the wheel
  trims your speed from a crawl to nearly double the current.
- **Mid-river rocks gash the hull.** Steer around them — but **gold**
  glints beside the dangerous ones, and traders pay 12 coins a nugget.
- **Lumber is scarce on the water** (most goods wash up on the banks).
  Chop riverside trees — 10 whacks with the oar or 3 with a **hatchet**
  (sold by traders; wears out after 30 hits) — or buy wood at 3 coins.
- Days and nights last 60 s each. Rain sometimes sweeps through and
  quickens the current. Every river mile holds a small coin cache.
- One trader appears each day, and each brother has a specialty —
  Blaine is the only arms dealer (cannons, auto crossbows, cannonballs),
  Zayne pays 1.5× on sales, Dwayne discounts provisions, Thayne cuts
  hunting-gear prices. **Ship upgrades bolt straight onto the deck** when
  bought or crafted. Cannons fire cannonballs (or coconuts, at reduced
  punch); lanterns push back the night and repel mosquitoes.
- Day wildlife: spear **fish** for food; beware **boars** guarding the
  banks — they charge, but drop meat.
- Nights start gentle and get progressively meaner — crocodiles join
  from night 2, and from night 3 enemies come tougher in visible tiers
  (red-eyed → purple → striped). A gator bite breaks a plain tile in one
  chomp and hurls anyone on deck into the river.
- The ship caps at **16 tiles**. In build mode, click open water to
  extend, a damaged tile to **repair** (1 wood), or a healthy tile to
  **reinforce** with iron-strapped planks (2 wood — survives a gator
  bite). Moving with WASD exits build mode.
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

Done since the first cut: steering wheel (manned helm), functional mast +
sail (speed control), cannons and auto crossbows (automated defenses),
choppable trees + hatchet, progressive night difficulty.

1. **Different raft materials** — per-material durability/buoyancy in
   `RaftTile`, new registry entries.
2. **Manned turret mode** — take direct control of a cannon/crossbow for
   aimed shots (structure `interaction: 'fire'` is stubbed).
3. **Advanced weapons** — swords/scimitars/atlatl as `WeaponStats` entries.
4. **Armor** — damage-reduction slot on the player.
5. **Crafting** — more recipes, crafting away from the trader.
6. **More trader brothers** — per-brother stock/prices/dialogue tables.
7. **Lions and shoreline predators** — land enemies that punish bank trips
   (and make tree-chopping expeditions risky).
8. **River biomes** — palette/doodad/enemy sets per chunk region.
9. **Objectives and expedition milestones** — distance markers, landmarks.
10. **Fountain of Youth campaign progression** — final destination, win state.
11. **Mobile controls** — virtual stick + buttons (input already centralized).
12. **Save files** — serialize via `SaveDataTypes`.

## Testing

`npm test` covers the pure logic: raft adjacency/connectivity/detachment,
inventory stacking and capacity progression, day/night state machine,
buy/sell transactions, recipe validation, and damage-math sanity checks.
Everything Phaser-facing was verified by playing the build in a browser
(steering, swimming, building, night raids, trading, crafting, death,
restart, pause, debug overlay).
