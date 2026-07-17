/** Data-driven item definitions. Add new items here — no inventory code changes needed. */

export interface WeaponStats {
  /** 'melee' swings an arc; 'ranged' fires a projectile; 'thrown' consumes the item. */
  kind: 'melee' | 'ranged' | 'thrown';
  damage: number;
  knockback: number;
  /** Seconds between uses. */
  cooldown: number;
  /** Melee reach / projectile speed. */
  range: number;
  projectileSpeed?: number;
  /** Item id consumed per shot (e.g. arrows for bow). */
  ammo?: string;
  /** Thrown/ranged projectile texture key. */
  projectileTexture?: string;
  /** Whether a thrown projectile can be picked back up. */
  recoverable?: boolean;
  /** Damage dealt to trees per melee hit (0 = can't chop). */
  treeDamage?: number;
  /** Projectiles pass through enemies, hurting everything on the line. */
  piercing?: boolean;
}

export interface ItemDef {
  id: string;
  name: string;
  /** Texture key for both icon and world sprite (generated procedurally). */
  icon: string;
  worldSprite: string;
  stackSize: number;
  sellValue: number;
  buyValue?: number;
  usable: boolean;
  throwable: boolean;
  /** Health restored when eaten. */
  food?: number;
  weapon?: WeaponStats;
  /** When set, build mode places this structure on an empty raft tile. */
  structureId?: string;
  description: string;
}

const defs: ItemDef[] = [
  {
    id: 'wood',
    name: 'Wood',
    icon: 'item-wood',
    worldSprite: 'item-wood',
    stackSize: 20,
    sellValue: 2,
    buyValue: 3,
    usable: false,
    throwable: false,
    description: 'Builds or repairs one raft tile.'
  },
  {
    id: 'food',
    name: 'Food',
    icon: 'item-food',
    worldSprite: 'item-food',
    stackSize: 20,
    sellValue: 2,
    buyValue: 3,
    usable: true,
    throwable: true,
    food: 2,
    weapon: {
      kind: 'thrown',
      damage: 1,
      knockback: 60,
      cooldown: 0.45,
      range: 140,
      projectileSpeed: 150,
      projectileTexture: 'item-food'
    },
    description: 'Eat with E, or throw it.'
  },
  {
    id: 'coconut',
    name: 'Coconut',
    icon: 'item-coconut',
    worldSprite: 'item-coconut',
    stackSize: 20,
    sellValue: 2,
    usable: true,
    throwable: true,
    food: 1,
    weapon: {
      kind: 'thrown',
      damage: 3,
      knockback: 110,
      cooldown: 0.6,
      range: 150,
      projectileSpeed: 165,
      projectileTexture: 'item-coconut'
    },
    description: 'Heavy. Throws hard.'
  },
  {
    id: 'cloth',
    name: 'Cloth',
    icon: 'item-cloth',
    worldSprite: 'item-cloth',
    stackSize: 20,
    sellValue: 2,
    buyValue: 4,
    usable: false,
    throwable: false,
    description: 'Nine make a sail.'
  },
  {
    id: 'sword',
    name: 'Sword',
    icon: 'item-sword',
    worldSprite: 'item-sword',
    stackSize: 1,
    sellValue: 10,
    usable: true,
    throwable: false,
    weapon: {
      kind: 'melee',
      damage: 4,
      knockback: 100,
      cooldown: 0.4,
      range: 24,
      treeDamage: 1
    },
    description: 'Quick steel. The frontier answer to teeth.'
  },
  {
    id: 'arrow',
    name: 'Arrow',
    icon: 'item-arrow',
    worldSprite: 'item-arrow',
    stackSize: 100,
    sellValue: 1,
    buyValue: 1,
    usable: false,
    throwable: false,
    description: 'Ammo for bow and crossbow.'
  },
  {
    id: 'bow',
    name: 'Bow',
    icon: 'item-bow',
    worldSprite: 'item-bow',
    stackSize: 1,
    sellValue: 8,
    buyValue: 16,
    usable: true,
    throwable: false,
    weapon: {
      kind: 'ranged',
      damage: 2,
      knockback: 40,
      cooldown: 0.45,
      range: 190,
      projectileSpeed: 220,
      ammo: 'arrow',
      projectileTexture: 'proj-arrow',
      piercing: true
    },
    description: 'Quick shots. Arrows skewer everything in line.'
  },
  {
    id: 'crossbow',
    name: 'Crossbow',
    icon: 'item-crossbow',
    worldSprite: 'item-crossbow',
    stackSize: 1,
    sellValue: 14,
    buyValue: 28,
    usable: true,
    throwable: false,
    weapon: {
      kind: 'ranged',
      damage: 5,
      knockback: 120,
      cooldown: 1.15,
      range: 210,
      projectileSpeed: 260,
      ammo: 'arrow',
      projectileTexture: 'proj-bolt',
      piercing: true
    },
    description: 'Slow, heavy hits. Bolts punch clean through.'
  },
  {
    id: 'hatchet',
    name: 'Hatchet',
    icon: 'item-hatchet',
    worldSprite: 'item-hatchet',
    stackSize: 5,
    sellValue: 2,
    buyValue: 5,
    usable: true,
    throwable: false,
    weapon: {
      kind: 'melee',
      damage: 3,
      knockback: 60,
      cooldown: 0.5,
      range: 20,
      treeDamage: 10
    },
    description: 'Fells a tree in 3 chops.'
  },
  {
    id: 'cannonball',
    name: 'Cannonball',
    icon: 'item-cannonball',
    worldSprite: 'item-cannonball',
    stackSize: 100,
    sellValue: 1,
    buyValue: 3,
    usable: false,
    throwable: false,
    description: 'Ammunition for a ship cannon. Trader stock only.'
  },
  {
    id: 'cannon',
    name: 'Cannon',
    icon: 'item-cannon',
    worldSprite: 'item-cannon',
    stackSize: 1,
    sellValue: 14,
    buyValue: 28,
    usable: false,
    throwable: false,
    structureId: 'cannon',
    description: 'Place on deck (B). Auto-fires cannonballs at night threats.'
  },
  {
    id: 'autocrossbow',
    name: 'Auto Crossbow',
    icon: 'item-crossbow',
    worldSprite: 'item-crossbow',
    stackSize: 1,
    sellValue: 10,
    buyValue: 20,
    usable: false,
    throwable: false,
    structureId: 'mountedCrossbow',
    description: 'Place on deck (B). Fires bolts at enemies by itself.'
  },
  {
    id: 'copper',
    name: 'Copper',
    icon: 'item-copper',
    worldSprite: 'item-copper',
    stackSize: 20,
    sellValue: 4,
    usable: false,
    throwable: false,
    description: 'A dull river nugget. Worth a few coins.'
  },
  {
    id: 'silver',
    name: 'Silver',
    icon: 'item-silver',
    worldSprite: 'item-silver',
    stackSize: 20,
    sellValue: 8,
    usable: false,
    throwable: false,
    description: 'A pale river nugget. Traders like these.'
  },
  {
    id: 'gold',
    name: 'Gold',
    icon: 'item-gold',
    worldSprite: 'item-gold',
    stackSize: 20,
    sellValue: 12,
    usable: false,
    throwable: false,
    description: 'A rare river nugget. Traders pay handsomely.'
  },
  {
    id: 'lantern',
    name: 'Lantern',
    icon: 'item-lantern',
    worldSprite: 'item-lantern',
    stackSize: 4,
    sellValue: 5,
    buyValue: 10,
    usable: false,
    throwable: false,
    structureId: 'lantern',
    description: 'Lights the dark, reveals ore, repels bugs. Never lost once aboard.'
  },
  {
    id: 'mast',
    name: 'Mast',
    icon: 'item-mast',
    worldSprite: 'item-mast',
    stackSize: 1,
    sellValue: 5,
    usable: false,
    throwable: false,
    structureId: 'mast',
    description: 'Place on deck (B). A sail needs one.'
  },
  {
    id: 'sail',
    name: 'Sail',
    icon: 'item-sail',
    worldSprite: 'item-sail',
    stackSize: 1,
    sellValue: 10,
    usable: false,
    throwable: false,
    structureId: 'sailRig',
    description: 'Rig onto a mast (B) to control the ship’s speed.'
  }
];

const byId = new Map(defs.map((d) => [d.id, d]));

export const ItemRegistry = {
  all: (): readonly ItemDef[] => defs,
  get(id: string): ItemDef {
    const def = byId.get(id);
    if (!def) throw new Error(`Unknown item id: ${id}`);
    return def;
  },
  has: (id: string) => byId.has(id)
};

/** The permanent oar is not an inventory item; defined separately. */
export const OAR_WEAPON: WeaponStats = {
  kind: 'melee',
  damage: 2,
  knockback: 130,
  cooldown: 0.5,
  range: 22,
  treeDamage: 3
};

/** Spear melee thrust stats (left-click close behavior handled by combat). */
export const SPEAR_MELEE: WeaponStats = {
  kind: 'melee',
  damage: 3,
  knockback: 70,
  cooldown: 0.55,
  range: 26,
  treeDamage: 1
};
