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

Requires Node 18+. No backend, no accounts. Every sprite and sound effect is
generated procedurally at boot (pixel maps + WebAudio synthesis),
palette-matched to the reference sheets in `RoY Assets/`. The only real
assets are three music beds in `public/audio/`: a day song, a night song,
and a shop song that cuts in while trading (the phase music resumes where
it left off when you're done).

## Controls

| Input | Action |
| --- | --- |
| **WASD** | Move on foot / steer while at the wheel |
| **E** | Take or release the wheel · trade |
| **F** | Eat food |
| **Space** | Fire every ready deck cannon and crossbow |
| **Mouse** | Aim |
| **Left click** | Use weapon / chop trees / place in build mode |
| **B** | Toggle build mode (raft tiles and deck structures) |
| **1** | Hand weapons — oar → sword → hatchet (**Q**/**Tab** also reach it) |
| **2** | Throwers — bow → crossbow → dynamite |
| **3** | Ready food |
| *(same key again)* | Cycles to the next thing that slot holds |
| **Right-click a cargo icon** | Drop one unit (**Shift**: whole stack) |
| **Esc** | Pause / close menus |
| **M** | Mute |
| **R** | Restart from the game-over screen |
| **F2** | Debug overlay (FPS, seed, states, collision bounds) |

### How to play

- Every ship starts with a **steering wheel**. Walk up to it and press
  **E** to take the helm: W/S steer the ship toward either bank. Step away
  (E again) to walk the deck, swim, or go ashore — the ship sails on
  without you. Getting hit knocks you off the wheel. Deck guns wait for
  your order — **Space** fires every ready cannon and crossbow at the
  nearest threat in the water (never at the shore), or straight at your
  cursor when nothing is in range.
- The hull is **locked to the current's pace** — it cannot speed up or
  slow down until you raise a **mast** (10c) and rig a **sail** (25c) onto
  it, both fitted in the shipyard. With a sail rig, A/D at the wheel trims
  your speed from a crawl to nearly double the current; a second rig
  pushes it further still.
- **Pick your voyage at the menu**: **Easy** and **Hard** adventures end
  at the Fountain of Youth (mile 100 — about 20 minutes of drifting, or
  ~10 under full sail); **Endless** never ends and the nights never stop
  climbing. SETTINGS holds separate **Music and FX volume** controls,
  the **tutorial tips** toggle (on by default — contextual one-shot tips
  for steering, chopping, trading, the loadout, drops, and the lose
  conditions), and **Developer Mode** — with it on, F3 opens a dev panel
  in-game (item spawner, day/night skip, weather toggle, enemy waves,
  water-walking, +10 miles, sail straight to the boss). The panel holds
  the world still while it is open; Esc closes it.
- **The voyage autosaves at every dawn and every dusk**, and again the
  moment the Guardian's lake opens. A **CONTINUE** button appears on the
  menu whenever a save exists and resumes that moment exactly — hull
  layout, fittings, cargo, coins, armor, and mile. Winning clears it, and
  so does an ordinary death; **falling to the Guardian does not** — the
  game-over screen offers CONTINUE FROM CHECKPOINT so the lake can be
  fought again.
- **The 3-slot loadout**: slot 1 holds hand weapons (the oar always, plus
  any sword or hatchet you own), slot 2 holds throwers (bow, crossbow,
  dynamite), slot 3 holds food — **F** eats. Tap a slot's key again to
  cycle what it holds; dots above the slot show how many alternatives are
  in it. Everything else you pick up stacks as **cargo** along the bottom
  of the screen; right-click a stack to drop it. **Dynamite** is the only
  thing you throw: it lands exactly where you click, however far, fizzes
  for a moment, and shreds everything swimming nearby — **including you
  and your own planks** if you are standing in the blast.
- **Nothing on deck blocks you** — walk straight over cannons, the wheel,
  masts and lanterns.
- **The shipyard** (UPGRADE BOAT at any trader) highlights **every legal
  target in green** — open water for new planks, planks for a fitting you
  just bought, landing spots for a piece you picked up. Its **PATCH
  PLANK** (1 wood + 2 coins) and **PLATE PLANK** (3 wood + 5 coins) tools
  work one plank at a time; there is no plate-the-whole-hull purchase.
  Masts and sails are raised here too, placed on the grid where you can
  see them — and **a sail only hangs on a mast you have already raised**.
  Rig a second mast and sail and the ship runs faster still. Once you buy
  a fitting **you must place it** before the shipyard lets you leave.
- **At mile 100 the river opens into a wide, dark lake** and the
  **Guardian of the Fountain** rises. The current dies in the lake: the
  wheel steers the ship freely in all four directions. Nothing pierces the
  beast's hide — the fight is a rhythm. **Three cannonballs bring it
  down** with its jaws hanging open; **throw a stick of dynamite into the
  open mouth** while it reels, and that costs it one of its five lives.
  Miss the window and it dives, resurfaces on your flank, and you start
  the count again. Five mouthfuls and it sinks — and the **Fountain of
  Youth springs up in its place.**
- **Mid-river rocks churn with rapids.** The white water quickens your
  approach and hauls the hull hard toward the stone — steer wide *early*,
  because once you are inside the pull it takes real sail to escape. A
  graze splinters planks (4 damage) but never deletes one outright.
  **Ore shimmers** beside half the rocks: an anonymous glint until your
  **lantern light** falls on it, revealing copper (4c), silver (8c) or —
  from night 3 — rare gold (12c). The lantern and the steering wheel are
  never lost once aboard: both shrug off damage and hop to a surviving
  plank if their tile breaks.
- **Surviving a night pays at dawn** (8c + 2c per night survived), and
  **slain hostiles drop bounties** (piranhas/mosquitoes/boars/snakes 1c,
  crocodiles 5c, +1c for tier-tinted stock) plus occasional **loot drops**
  (food, cloth, arrows, wood). Fighting the night funds the guns.
- **Lumber is scarce on the water** (most goods wash up on the banks).
  Chop riverside trees — 10 whacks with the oar or 3 with a **hatchet**
  (5c; wears out after 50 hits on easy, 30 on hard) — or buy wood at 3c.
- Days and nights last 60 s each. Rain sometimes sweeps through and
  quickens the current. Mile markers track your expedition's progress.
- **Two merchant brothers switch off daily** — Thayne the outfitter
  (odd days, armor stand by his stall) and Blaine the shipwright (even
  days, cannon by his stall) — and **both now carry the full catalog**:
  wood, food, hatchets, sword, bow, arrow bundles (5/3c, 10/5c),
  upgradeable armor (hat +health, shirt padding, shoes speed), masts,
  sails, cannons, auto crossbows, lanterns, cannonball bundles and
  dynamite. Both buy anything. The world **pauses** while you trade.
  Arrows and cannonballs stack **100 deep** per slot; planks cost 3 wood
  (you start with 6). The shop has two parlors: **⚓ Upgrade Boat** opens
  a live shipyard — a grid view of your ship where you lay new planks,
  **pick up and re-lay planks** (cargo and fittings ride along; moves
  that would split the ship are refused), re-seat cannons and lanterns,
  and buy fittings straight onto a plank of your choice. **🛡 Upgrade
  Armor** is the fitting room: hat, shirt and shoes in three tiers each,
  modeled live by your explorer — and the gear shows on your sprite
  in-world too (leather hood, chain shirt, gilded boots…). In build mode
  the preview color tells the whole story: green = build, yellow =
  repair, blue = reinforce, orange = right spot but not enough wood,
  red = invalid.
- Arrows **pierce** and fly **exactly where the mouse points**. Deck guns
  guard close waters only (a few tiles out, never at the shore) and fire
  cannonballs — or coconuts, at reduced punch.
- Day wildlife: spear **fish** for food; beware **boars** (they bend
  their charge toward you and stay on task) and **snakes** coiled by the
  trees you'd like to chop.
- Nights start gentle and get progressively meaner — crocodiles join
  from night 3, and they are **fast**: a hard charge, a short telegraph,
  an explosive lunge that breaks a plank, then a long back-off before the
  next run. From night 3 enemies come tougher in visible tiers (red-eyed
  → purple → striped).
- The ship caps at **16 tiles**. In build mode, click open water to
  extend, a damaged plank to **patch** it (1 wood + 2 coins), or a sound
  one to **plate** it (3 wood + 5 coins — survives a gator bite). Moving
  with WASD exits build mode.
- No item type stacks past **100** all told, however many slots it spans.
- **Down to three hearts**, the health pips light up and pulse — readable
  even at deep night — and a slow alarm beats until you eat something.
- You lose when your health hits zero or no raft tiles remain.
- **Tutorial**: on easy voyages a card stops the world at each new idea —
  the goal, the helm, growing the ship for cargo room, lumber, merchants,
  the loadout, cycling weapons, the night, damage — and waits for **NEXT**
  so nothing scrolls past unread. Lessons you have already worked out are
  skipped, **Esc** dismisses the course, and hard, endless and resumed
  voyages are never taught. It can also be switched off in SETTINGS.

## Architecture

```
src/
  config/        GameConfig (title/resolution), BalanceConfig (all tunables), 
  core/          EventBus (typed cross-scene events), Rng (seeded mulberry32)
  gfx/           Palette, PixelArt helpers, TextureFactory (all art, generated at boot)
  audio/         AudioManager (WebAudio SFX + rain, split music/FX volume),
                 MusicManager (day/night/shop beds with manual crossfades)
  items/         ItemRegistry, RecipeRegistry (data-driven items/recipes)
  raft/          RaftGrid (pure logic: adjacency/connectivity/detachment),
                 RaftManager (sprites, physics, damage), StructureManager
  world/         RiverChunkManager (streamed procedural chunks, analytic banks),
                 DayNightSystem (pure state machine)
  systems/       InventoryManager (pure), InventoryPiles (cargo on deck),
                 CombatSystem, TraderSystem, TradeLogic (pure),
                 SaveManager (dawn autosave, pure), TutorialSystem (tips)
  entities/      Player, ProjectileManager, PickupManager,
                 enemies/ (EnemyBase FSM, Piranha, Mosquito, Crocodile, EnemyDirector)
  scenes/        Boot → Preload → Menu → Game + UI (overlay) / Pause / GameOver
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
- Difficulty scales per night and per mode (hard mode: 30-hit hatchets,
  strong rock suction, few river freebies); no biomes yet.
- Audio: three looping music beds (day/night/shop, with ~1s crossfades),
  synthesized SFX, and rain hiss while it rains. Music and FX volumes are
  set independently in the menu and pause settings.
- Saving is a single dawn-autosave slot in `localStorage` (menu CONTINUE);
  there is no manual save or multiple slots.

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
12. **Multiple save slots** — the dawn-autosave (`SaveManager`) covers one
    voyage; named slots and mid-day saves are the next step.

## Testing

`npm test` covers the pure logic: raft adjacency/connectivity/detachment,
inventory stacking and capacity progression, day/night state machine,
buy/sell transactions, recipe validation, damage-math sanity checks, the
difficulty split, drop tables, and save-state round-tripping.
Everything Phaser-facing was verified by playing the build in a browser
(steering, swimming, building, night raids, trading, crafting, death,
restart, pause, debug overlay).
