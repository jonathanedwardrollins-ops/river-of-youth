/**
 * Central game-balance values. Every tunable number the design might want to
 * poke during testing belongs here, not scattered through the code.
 */

export const DayNightConfig = {
  daySeconds: 60,
  nightSeconds: 60,
  /** Seconds of gradual lighting blend around each phase change. */
  transitionSeconds: 8,
  /** Max darkness overlay alpha at deep night (0..1). */
  nightOverlayAlpha: 0.52
};

export const PlayerConfig = {
  maxHealth: 10,
  walkSpeed: 70,
  swimSpeed: 26,
  /** Multiplier on attack rate while swimming. */
  swimAttackRateMult: 0.55,
  /** Multiplier on melee damage while swimming. */
  swimMeleeDamageMult: 0.6,
  /** Random aim spread (radians) added to projectiles while swimming. */
  swimAimSpread: 0.22,
  invulnSeconds: 0.8,
  knockback: 90,
  eatHeal: 2
};

export const RaftConfig = {
  tileMaxHealth: 10,
  /** Reinforced (upgraded) plank health. Survives one gator bite. */
  strongTileHealth: 16,
  /** Hard cap on connected ship size. */
  maxTiles: 16,
  /** Wood required to craft one new plank. */
  woodPerTile: 3,
  /** Patching a damaged plank back to full: timber and the shipwright's fee. */
  repairWoodCost: 1,
  repairCoinCost: 2,
  /**
   * Hull plating, plank by plank — iron-strapped timber costs both materials
   * and coin, and every plank must be paid for separately.
   */
  upgradeWoodCost: 3,
  upgradeCoinCost: 5,
  /**
   * Downstream current speed (px/s). The hull is locked to this — the ship
   * cannot speed up or slow down unless a mast + sail rig is constructed.
   */
  currentSpeed: 22,
  /** Vertical steering acceleration while at the wheel (px/s^2). */
  steerAccelY: 95,
  /** With a sail rig: A/D scale the target speed within this range. */
  sailSpeedMultMin: 0.35,
  sailSpeedMultMax: 2.0,
  /** Every rig beyond the first adds this much to the top speed. */
  sailSpeedMultPerExtraRig: 0.6,
  /** Velocity drag per second (fraction retained ≈ e^-drag). */
  drag: 1.4,
  maxSpeedY: 55,
  /** Starting raft layout, offsets from core tile. */
  startTiles: [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 }
  ],
  /** Structures every new ship starts with. */
  startStructures: [{ defId: 'steeringWheel', cell: '1,0' }],
  /** Interaction radius for taking the wheel (px). */
  wheelReach: 20
};

export const TreeConfig = {
  health: 30,
  /** Wood dropped per felled tree. */
  woodDrop: 1,
  /** Reach bonus when swinging at a tree trunk. */
  hitRadius: 10
};

/**
 * Connected raft tiles -> inventory slot count.
 * Index by min tile count; scanned from the end.
 */
export const InventoryCapacityTable: Array<{ minTiles: number; slots: number }> = [
  { minTiles: 1, slots: 2 },
  { minTiles: 3, slots: 3 },
  { minTiles: 5, slots: 4 },
  { minTiles: 7, slots: 5 },
  { minTiles: 9, slots: 6 },
  { minTiles: 11, slots: 7 },
  { minTiles: 13, slots: 8 },
  { minTiles: 15, slots: 9 },
  { minTiles: 16, slots: 10 } // max-size ship (capped at 16 tiles)
];

/** Absolute stack ceiling; per-item stackSize still applies (ammo runs 100 deep). */
export const MAX_STACK = 100;
export const MAX_SLOTS = 10;

export const StartingLoadout = {
  /** Enough for two planks at the 3-wood price. */
  wood: 6,
  food: 4,
  coins: 15
};

export const CurrentConfig = {
  /**
   * Flow speed applied to floating pickups/debris (px/s). Noticeably slower
   * than the ship's 22 px/s so the boat naturally catches up to drift goods.
   */
  itemDrift: 11,
  /** Flow speed applied to a swimming player (px/s). */
  swimmerDrift: 10,
  /** Seconds before a floating pickup despawns. */
  pickupLifetime: 60
};

export const RockConfig = {
  /** Rocks damage planks rather than destroying them (repeated grinding still sinks tiles). */
  tileDamage: 4,
  /** Seconds between hits from the same rock (prevents chain-shredding). */
  hitCooldown: 1.2,
  /** Vertical shove away from the rock (px/s). */
  repulse: 40,
  /** Rocks per chunk: 0..max, weighted low. */
  maxPerChunk: 1,
  /** Collision radius around a rock's center (px). */
  radius: 8,
  /**
   * Treacherous water around each rock: the current quickens on approach
   * and drags the ship toward the stone. Skilled helmsmen steer wide early.
   */
  suctionRadius: 52,
  /** Peak pull toward the rock center (px/s^2 at zero distance). */
  suctionStrength: 16,
  /** Extra downstream push when a rock lies just ahead (px/s^2). */
  approachBoost: 16,
  /** How far ahead the approach boost is felt (px). */
  approachRange: 85
};

/** Ore shimmers beside rocks, revealed by lantern light. */
export const OreConfig = {
  /** Chance a rock has an ore deposit beside it. */
  chancePerRock: 0.5,
  /** Gold never appears before this day (night 3 onward). */
  goldFromDay: 3,
  /** Type weights [copper, silver, gold]; gold weight applies once unlocked. */
  weightsEarly: { copper: 0.7, silver: 0.3, gold: 0 },
  weightsLate: { copper: 0.5, silver: 0.3, gold: 0.2 },
  /** How close a lantern must be to reveal a shimmer (px). */
  revealRadius: 55
};

export const MilestoneConfig = {
  /**
   * World pixels per river mile (~12 s of drift): the mile-100 fountain is
   * ~20 minutes away at current speed, ~10 minutes under full sail.
   */
  pxPerMile: 264,
  /** Toast a marker every N miles (every mile would spam). */
  toastEveryMiles: 10
};

/** The Guardian of the Fountain, waiting where the river becomes a lake. */
export const BossConfig = {
  /** The lake opens and the fight begins at this mile. */
  mile: 100,
  /**
   * The Guardian's hide is impervious: only dynamite down its open throat
   * hurts it. Health counts *stages* — five successful mouth blasts.
   */
  stages: 5,
  health: 160,
  easyHealth: 100,
  /** Cannonball hits needed to down it and force its jaws open. */
  cannonHitsToStun: 3,
  /** How long the jaws stay open once it is downed (seconds). */
  stunSeconds: 6,
  contactDamage: 3,
  /** A bite breaks a plain plank outright. */
  tileDamage: 10,
  swimSpeed: 30,
  lungeSpeed: 85,
  /** Telegraph before a bite lands. */
  biteTelegraph: 0.6,
  retreatSeconds: 2.0,
  /** Seconds between dives (it surfaces somewhere else). Restless. */
  diveIntervalRange: [6, 10] as [number, number],
  diveSeconds: 3,
  /** After each pass it circles the ship warily before the next charge. */
  circleSeconds: 3,
  circleRadius: 95,
  /** Piranha escorts join the fight periodically. */
  addsInterval: 20,
  addsCount: 2,
  /** Hits below this threshold are shrugged to 1 — bring cannons. */
  heavyHitThreshold: 5,
  smallArmsCap: 1,
  /** Free-maneuvering thrust in the lake (px/s at the wheel). */
  lakeThrust: 46
};

/** When the explorer is this hurt, the hearts pulse and an alarm sounds. */
export const LowHealthConfig = {
  hearts: 3
};

/** Coins awarded at dawn for living through the night. */
export const NightSurvivalConfig = {
  baseCoins: 8,
  coinsPerNight: 2
};

/** Coins dropped by slain hostiles — fighting the night pays for the guns. */
export const BountyConfig = {
  coins: {
    piranha: 1,
    mosquito: 1,
    crocodile: 5,
    boar: 1,
    snake: 1,
    fish: 0
  } as Record<string, number>,
  /** Extra coins from tier-tinted (red/purple/striped) enemies. */
  tierBonus: 1
};

/**
 * Chance-based item drops from slain hostiles (on top of coin bounties).
 * Generous — the fight IS the harvest; the river itself gives little away.
 */
export const DropConfig: Record<string, { chance: number; table: Array<{ itemId: string; qty: number; weight: number }> }> = {
  piranha: {
    chance: 0.65,
    table: [
      { itemId: 'food', qty: 1, weight: 0.6 },
      { itemId: 'arrow', qty: 3, weight: 0.3 },
      { itemId: 'cloth', qty: 1, weight: 0.1 }
    ]
  },
  mosquito: {
    chance: 0.5,
    table: [
      { itemId: 'cloth', qty: 1, weight: 0.6 },
      { itemId: 'arrow', qty: 2, weight: 0.4 }
    ]
  },
  crocodile: {
    chance: 1,
    table: [
      { itemId: 'food', qty: 3, weight: 0.35 },
      { itemId: 'cloth', qty: 2, weight: 0.25 },
      { itemId: 'wood', qty: 3, weight: 0.25 },
      { itemId: 'cannonball', qty: 3, weight: 0.15 }
    ]
  },
  snake: {
    chance: 0.6,
    table: [
      { itemId: 'food', qty: 1, weight: 0.5 },
      { itemId: 'cloth', qty: 1, weight: 0.5 }
    ]
  },
  boar: {
    chance: 0.5,
    table: [
      { itemId: 'cloth', qty: 2, weight: 0.6 },
      { itemId: 'wood', qty: 2, weight: 0.4 }
    ]
  }
};

/** Difficulty modes chosen at the main menu. Hard is the baseline tuning. */
export interface DifficultyMults {
  /** Multiplier on nightly enemy counts. */
  enemyCount: number;
  /** Multiplier on damage the player takes. */
  playerDamage: number;
  /** Multiplier on damage raft tiles take (enemies and rocks). */
  tileDamage: number;
  /** Landed hits before a hatchet breaks. */
  hatchetDurability: number;
  /** Peak rock suction toward the stone (px/s^2). */
  rockSuction: number;
  /** Average free pickups per daytime chunk — hard mode makes you hunt and chop. */
  pickupsPerChunk: number;
}

export const DifficultyConfig: Record<'easy' | 'hard', DifficultyMults> = {
  easy: {
    enemyCount: 0.5,
    playerDamage: 0.5,
    tileDamage: 0.5,
    hatchetDurability: 50,
    rockSuction: 26,
    pickupsPerChunk: 2.0
  },
  hard: {
    enemyCount: 1,
    playerDamage: 1,
    tileDamage: 1,
    hatchetDurability: 30,
    rockSuction: 52,
    pickupsPerChunk: 0.8
  }
};

/** Deck guns defend the boat, not the county: short reach, water targets only. */
export const DeckGunConfig = {
  /** Cannon auto-fire reach (px ≈ 5 tiles from the gun). */
  cannonRange: 80,
  /** Auto crossbow reach (px ≈ 7 tiles). */
  crossbowRange: 112
};

export const WeatherConfig = {
  /** Chance that rain falls at some point during each day. */
  rainChancePerDay: 0.55,
  rainDelayRange: [8, 35] as [number, number],
  rainDurationRange: [14, 26] as [number, number],
  /** Current speed multiplier while raining (ship + drift goods). */
  rainCurrentMult: 1.35
};

export const LanternConfig = {
  /** Radius of pushed-back darkness around a lit lantern (px). */
  radius: 52,
  /** Mosquitoes shy away inside this fraction of the light radius. */
  mosquitoShyRadius: 0.85
};

export const EnemyConfig = {
  piranha: {
    health: 3,
    speed: 55,
    damage: 1,
    tileDamage: 2,
    biteCooldown: 1.2,
    touchKnockback: 70
  },
  mosquito: {
    health: 2,
    speed: 46,
    damage: 1,
    biteCooldown: 1.6,
    jitter: 90
  },
  crocodile: {
    health: 14,
    /** Charge speed toward the hull — gators close fast. */
    speed: 62,
    /** The lunge itself is explosive: little warning, lots of speed. */
    lungeSpeed: 150,
    damage: 3,
    /** One bite breaks a base tile outright (reinforced planks survive one). */
    tileDamage: 10,
    biteCooldown: 2.2,
    /** Short telegraph before the bite lands. */
    latchSeconds: 0.35,
    /** After a bite the gator backs well off before charging again. */
    retreatSeconds: 3.5,
    retreatSpeed: 38,
    /** Knockback multiplier when the gator itself is struck (recoil). */
    hitRecoilMult: 1.3
  },
  boar: {
    health: 6,
    wanderSpeed: 18,
    chargeSpeed: 85,
    /** Radians/second the boar can bend its charge toward the player. */
    chargeTurnRate: 2.4,
    damage: 2,
    aggroRadius: 55,
    /** Short breather — boars stay on task once they've marked you. */
    chargeCooldown: 0.6,
    /** Food dropped when felled. */
    foodDrop: 2,
    /** Max alive at once. */
    maxAlive: 2,
    /** Seconds between spawn attempts during the day. */
    spawnInterval: 16,
    /** No boars on day 1 — let new expeditions find their feet. */
    fromDay: 2,
    /** Boars keep clear of trading posts (px). */
    traderAvoidRadius: 150
  },
  snake: {
    health: 2,
    damage: 1,
    /** Strike trigger distance (guards its tree). */
    aggroRadius: 26,
    strikeSpeed: 120,
    strikeSeconds: 0.35,
    recoverSeconds: 1.1,
    maxAlive: 3,
    spawnInterval: 13
  },
  fish: {
    health: 1,
    speed: 14,
    fleeSpeed: 40,
    fleeRadius: 28,
    foodDrop: 1,
    maxAlive: 5,
    spawnInterval: 8
  }
};

/**
 * Nights start gentle and get progressively harder.
 * count(night) = base + floor(bonus * (night - 1)), capped below.
 */
export const EncounterConfig = {
  night1: { piranhas: 2, mosquitoes: 1, crocodiles: 0 },
  perNightBonus: { piranhas: 1, mosquitoes: 1, crocodiles: 0.5 },
  caps: { piranhas: 10, mosquitoes: 7, crocodiles: 3 },
  maxAlive: 14,
  /** Seconds into night when crocodiles start showing up. */
  crocodileDelay: 25
};

/**
 * Enemy counts for a given night number (1-based). Adventure mode respects
 * the caps; endless mode never stops climbing.
 */
export function enemiesForNight(
  night: number,
  uncapped = false
): {
  piranhas: number;
  mosquitoes: number;
  crocodiles: number;
} {
  const n = Math.max(0, night - 1);
  const b = EncounterConfig.night1;
  const g = EncounterConfig.perNightBonus;
  const c = EncounterConfig.caps;
  const cap = (v: number, max: number) => (uncapped ? v : Math.min(max, v));
  return {
    piranhas: cap(b.piranhas + Math.floor(g.piranhas * n), c.piranhas),
    mosquitoes: cap(b.mosquitoes + Math.floor(g.mosquitoes * n), c.mosquitoes),
    crocodiles: cap(b.crocodiles + Math.floor(g.crocodiles * n), c.crocodiles)
  };
}

export const TraderConfig = {
  /** World timescale while the trade window is open (0 = full pause). */
  shopTimescale: 0,
  interactRadius: 26
};

export interface TraderPersonality {
  /** Specialty line shown in the shop. */
  specialty: string;
  /** Which catalog this brother carries. */
  type: 'shipwright' | 'outfitter';
  /** Prop displayed beside the stand. */
  prop: string;
}

/**
 * The two merchant brothers alternate days: Thayne outfits the traveler,
 * Blaine outfits the ship. Both buy anything and both stock the basics.
 */
export const TraderPersonalities: Record<string, TraderPersonality> = {
  Thayne: {
    specialty: 'Outfitter — blades, bows and armor for the traveler.',
    type: 'outfitter',
    prop: 'armor-stand'
  },
  Blaine: {
    specialty: 'Shipwright — rigging, guns and hull plating.',
    type: 'shipwright',
    prop: 'structure-cannon'
  }
};

/** Which brother minds the stand on a given day (they switch off). */
export function traderForDay(day: number): string {
  return day % 2 === 1 ? 'Thayne' : 'Blaine';
}

/** Upgradeable personal armor sold by the traders. */
export const ArmorConfig = {
  maxLevel: 3,
  basePrice: 8,
  pricePerLevel: 6,
  /** Hat: +1 max health per level. */
  hatHpPerLevel: 1,
  /** Shirt: 10% damage reduction per level. */
  shirtReductionPerLevel: 0.1,
  /** Shoes: +8% move speed per level. */
  shoesSpeedPerLevel: 0.08,
  /** Sprite colors per level (0 = unarmored look): worn on the explorer. */
  looks: {
    hat: [
      { main: '#5d4426', hi: '#7a5c34', name: 'felt hat' },
      { main: '#6b3a26', hi: '#8a5030', name: 'leather hood' },
      { main: '#6f7a80', hi: '#9aa7ad', name: 'iron cap' },
      { main: '#c9942e', hi: '#e8bf5e', name: 'gilded helm' }
    ],
    shirt: [
      { main: '#d5c9a8', shadow: '#b0a483', name: 'linen shirt' },
      { main: '#8a6d46', shadow: '#6e5636', name: 'leather jerkin' },
      { main: '#9aa0a4', shadow: '#6f767b', name: 'chain shirt' },
      { main: '#4a6a9a', shadow: '#33507a', name: 'captain’s coat' }
    ],
    shoes: [
      { main: '#15110b', name: 'worn boots' },
      { main: '#5d4426', name: 'trail boots' },
      { main: '#6f7a80', name: 'iron-toed boots' },
      { main: '#c9942e', name: 'gilded boots' }
    ]
  }
};

export const WorldGenConfig = {
  /** Chunk width in tiles. */
  chunkTiles: 30,
  /** Chunks kept generated ahead of / behind the camera. */
  chunksAhead: 2,
  chunksBehind: 1,
  /** Navigable water channel minimum height in tiles. */
  minChannelTiles: 7,
  /** Average pickups spawned per daytime chunk. */
  pickupsPerChunk: 2.2,
  /** Fraction of pickups that float in the river; the rest sit on the banks. */
  waterSpawnFraction: 0.3,
  /**
   * Pickup weights. Lumber is scarce — chop trees or buy it; cloth washes
   * up often enough to work toward a sail.
   */
  pickupWeights: [
    { itemId: 'wood', weight: 0.1 },
    { itemId: 'food', weight: 0.32 },
    { itemId: 'cloth', weight: 0.32 },
    { itemId: 'coconut', weight: 0.14 },
    { itemId: 'arrow', weight: 0.12 }
  ]
};

export const DynamiteConfig = {
  /** Fuse before the blast (seconds). */
  fuseSeconds: 1.4,
  /** Blast radius (px) and damage to water hostiles. */
  radius: 44,
  damage: 8,
  /** Powder plays no favorites: caught in your own blast, you bleed too. */
  selfDamage: 4,
  /** …and the planks under the blast are splintered as well. */
  selfTileDamage: 5
  // No throw range: a stick lands exactly where you click, however far.
};

/**
 * Enemy toughness tiers as nights wear on: normal, red-eyed, purple,
 * then striped. Tint is applied per corner (4 entries = striped banding).
 */
export const TierConfig: Array<{ minNight: number; healthMult: number; tint: number[] | null }> = [
  { minNight: 1, healthMult: 1, tint: null },
  { minNight: 3, healthMult: 1.5, tint: [0xff8a8a] },
  { minNight: 5, healthMult: 2, tint: [0xc08aff] },
  { minNight: 7, healthMult: 2.6, tint: [0xffd24d, 0x9a4dff, 0x9a4dff, 0xffd24d] }
];

export function tierForNight(night: number, endless = false): { healthMult: number; tint: number[] | null } {
  let out = TierConfig[0];
  for (const t of TierConfig) if (night >= t.minNight) out = t;
  // Endless mode: past the striped tier the stock just keeps toughening.
  const lastNight = TierConfig[TierConfig.length - 1].minNight;
  if (endless && night > lastNight) {
    return { healthMult: out.healthMult + 0.25 * (night - lastNight), tint: out.tint };
  }
  return out;
}
