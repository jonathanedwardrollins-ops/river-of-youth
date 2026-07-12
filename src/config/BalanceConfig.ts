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
  /** Wood required to place one raft tile. */
  woodPerTile: 1,
  /** Wood to repair a damaged tile to full. */
  repairWoodCost: 1,
  /** Wood to upgrade a healthy tile to reinforced planks. */
  upgradeWoodCost: 2,
  /**
   * Downstream current speed (px/s). The hull is locked to this — the ship
   * cannot speed up or slow down unless a mast + sail rig is constructed.
   */
  currentSpeed: 22,
  /** Vertical steering acceleration while at the wheel (px/s^2). */
  steerAccelY: 95,
  /** With a sail rig: A/D scale the target speed within this range. */
  sailSpeedMultMin: 0.35,
  sailSpeedMultMax: 1.9,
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

export const MAX_STACK = 20;
export const MAX_SLOTS = 10;

export const StartingLoadout = {
  wood: 2,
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
  /** Damage to a hull tile that grinds against a rock. */
  tileDamage: 3,
  /** Seconds between hits from the same rock. */
  hitCooldown: 1.2,
  /** Vertical shove away from the rock (px/s). */
  repulse: 34,
  /** Rocks per chunk: 0..max, weighted low. */
  maxPerChunk: 2,
  /** Collision radius around a rock's center (px). */
  radius: 8
};

export const MilestoneConfig = {
  /** World pixels per river mile (~68 s of drift). */
  pxPerMile: 1500,
  /** Coins found "cached by earlier expeditions" at each mile marker. */
  rewardCoins: 3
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
    speed: 30,
    lungeSpeed: 95,
    damage: 3,
    /** One bite breaks a base tile outright (reinforced planks survive one). */
    tileDamage: 10,
    /** Damage to a deckhand thrown overboard when the boat is shaken. */
    shakeDamage: 1,
    biteCooldown: 2.2,
    latchSeconds: 1.1,
    /** Knockback multiplier when the gator itself is struck (recoil). */
    hitRecoilMult: 2.2
  },
  boar: {
    health: 6,
    wanderSpeed: 18,
    chargeSpeed: 85,
    damage: 2,
    aggroRadius: 55,
    chargeCooldown: 1.6,
    /** Food dropped when felled. */
    foodDrop: 2,
    /** Max alive at once. */
    maxAlive: 2,
    /** Seconds between spawn attempts during the day. */
    spawnInterval: 16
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
  perNightBonus: { piranhas: 1.5, mosquitoes: 1, crocodiles: 1 },
  caps: { piranhas: 10, mosquitoes: 7, crocodiles: 3 },
  maxAlive: 14,
  /** Seconds into night when crocodiles start showing up. */
  crocodileDelay: 25
};

/** Enemy counts for a given night number (1-based). */
export function enemiesForNight(night: number): {
  piranhas: number;
  mosquitoes: number;
  crocodiles: number;
} {
  const n = Math.max(0, night - 1);
  const b = EncounterConfig.night1;
  const g = EncounterConfig.perNightBonus;
  const c = EncounterConfig.caps;
  return {
    piranhas: Math.min(c.piranhas, b.piranhas + Math.floor(g.piranhas * n)),
    mosquitoes: Math.min(c.mosquitoes, b.mosquitoes + Math.floor(g.mosquitoes * n)),
    crocodiles: Math.min(c.crocodiles, b.crocodiles + Math.floor(g.crocodiles * n))
  };
}

export const TraderConfig = {
  names: ['Wayne', 'Dwayne', 'Blaine', 'Zayne', 'Thayne'],
  /** World timescale while the trade window is open. */
  shopTimescale: 0.05,
  interactRadius: 26
};

/** Ship armaments only one brother carries. */
export const SHIP_ARMS = ['cannon', 'autocrossbow', 'cannonball'];

export interface TraderPersonality {
  /** Specialty line shown in the shop. */
  specialty: string;
  /** Carries cannons / auto crossbows / cannonballs. */
  armsDealer: boolean;
  /** Multiplier on everything the player sells to him. */
  sellMult: number;
  /** Per-item buy-price multipliers (default 1). */
  discounts: Record<string, number>;
}

export const TraderPersonalities: Record<string, TraderPersonality> = {
  Wayne: {
    specialty: 'Fair prices, no surprises.',
    armsDealer: false,
    sellMult: 1,
    discounts: {}
  },
  Dwayne: {
    specialty: 'Provisions cheap — wood & food a quarter off.',
    armsDealer: false,
    sellMult: 1,
    discounts: { wood: 0.75, food: 0.75 }
  },
  Blaine: {
    specialty: 'The armorer. Only Blaine sells ship guns.',
    armsDealer: true,
    sellMult: 1,
    discounts: { cannon: 0.9, autocrossbow: 0.9 }
  },
  Zayne: {
    specialty: 'Pays half again more for whatever you sell.',
    armsDealer: false,
    sellMult: 1.5,
    discounts: {}
  },
  Thayne: {
    specialty: 'Hunting gear — hatchets, arrows and spears cut-rate.',
    armsDealer: false,
    sellMult: 1,
    discounts: { hatchet: 0.7, arrow: 0.5, spear: 0.75 }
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
    { itemId: 'food', weight: 0.3 },
    { itemId: 'cloth', weight: 0.32 },
    { itemId: 'coconut', weight: 0.14 },
    { itemId: 'arrow', weight: 0.1 },
    { itemId: 'spear', weight: 0.04 }
  ],
  /** Chance each mid-river rock hides a gold nugget beside it. */
  goldPerRockChance: 0.5
};

export const HatchetConfig = {
  /** Landed hits before the hatchet breaks. */
  durability: 30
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

export function tierForNight(night: number): { healthMult: number; tint: number[] | null } {
  let out = TierConfig[0];
  for (const t of TierConfig) if (night >= t.minNight) out = t;
  return out;
}
