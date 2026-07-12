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
  swimSpeed: 38,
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
  /** Wood required to place one raft tile. */
  woodPerTile: 1,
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
  { minTiles: 17, slots: 10 }
];

export const MAX_STACK = 20;
export const MAX_SLOTS = 10;

export const StartingLoadout = {
  wood: 6,
  food: 4,
  coins: 15
};

export const CurrentConfig = {
  /** Flow speed applied to floating pickups/debris (px/s). */
  itemDrift: 18,
  /** Flow speed applied to a swimming player (px/s). */
  swimmerDrift: 12,
  /** Seconds before a floating pickup despawns. */
  pickupLifetime: 45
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
    tileDamage: 4,
    biteCooldown: 2.2,
    latchSeconds: 1.1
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

export const WorldGenConfig = {
  /** Chunk width in tiles. */
  chunkTiles: 30,
  /** Chunks kept generated ahead of / behind the camera. */
  chunksAhead: 2,
  chunksBehind: 1,
  /** Navigable water channel minimum height in tiles. */
  minChannelTiles: 7,
  /** Average pickups spawned per daytime chunk. */
  pickupsPerChunk: 2.4,
  /**
   * Drifting pickup weights. Lumber is scarce on the water — chop trees or
   * buy from the traders instead.
   */
  pickupWeights: [
    { itemId: 'wood', weight: 0.12 },
    { itemId: 'food', weight: 0.34 },
    { itemId: 'cloth', weight: 0.22 },
    { itemId: 'coconut', weight: 0.16 },
    { itemId: 'arrow', weight: 0.11 },
    { itemId: 'spear', weight: 0.05 }
  ]
};
