/**
 * Reusable structure system. Most structures are data-only placeholders for
 * now; the storage crate is implemented to prove the pipeline. Structures sit
 * on a parent raft tile and soak damage aimed at that cell before the tile.
 */

export interface StructureDef {
  id: string;
  name: string;
  sprite: string;
  maxHealth: number;
  /** Blocks player movement on its cell. */
  collides: boolean;
  /** Interaction hook id ('none' for decorative). */
  interaction: 'none' | 'storage' | 'steer' | 'fire';
  /** Automated ability run by the scene. */
  ability?: 'bolt-shot' | 'cannon-shot' | 'wind-boost' | 'light';
  /** May only be placed on a cell already holding this structure (upgrades). */
  placeOn?: string;
  /** Cannot be damaged, and relocates instead of sinking with its tile. */
  indestructible?: boolean;
  implemented: boolean;
}

export const StructureDefs: Record<string, StructureDef> = {
  crate: {
    id: 'crate',
    name: 'Storage Crate',
    sprite: 'structure-crate',
    maxHealth: 6,
    // Nothing on deck blocks the crew — you can walk over every fitting.
    collides: false,
    interaction: 'none',
    implemented: true
  },
  steeringWheel: {
    id: 'steeringWheel',
    name: 'Steering Wheel',
    sprite: 'structure-wheel',
    maxHealth: 10,
    collides: false,
    interaction: 'steer',
    // The helm can never be lost: damage passes through, and it hops to a
    // surviving plank when its own tile goes down.
    indestructible: true,
    implemented: true
  },
  mast: {
    id: 'mast',
    name: 'Mast',
    sprite: 'structure-mast',
    maxHealth: 12,
    // Nothing on deck blocks the crew — you can walk over every fitting.
    collides: false,
    interaction: 'none',
    implemented: true
  },
  sailRig: {
    id: 'sailRig',
    name: 'Mast & Sail',
    sprite: 'structure-sailrig',
    maxHealth: 12,
    // Nothing on deck blocks the crew — you can walk over every fitting.
    collides: false,
    interaction: 'none',
    ability: 'wind-boost',
    placeOn: 'mast',
    implemented: true
  },
  cannon: {
    id: 'cannon',
    name: 'Cannon',
    sprite: 'structure-cannon',
    maxHealth: 14,
    // Nothing on deck blocks the crew — you can walk over every fitting.
    collides: false,
    interaction: 'none',
    ability: 'cannon-shot',
    implemented: true
  },
  mountedCrossbow: {
    id: 'mountedCrossbow',
    name: 'Auto Crossbow',
    sprite: 'structure-autocrossbow',
    maxHealth: 9,
    // Nothing on deck blocks the crew — you can walk over every fitting.
    collides: false,
    interaction: 'none',
    ability: 'bolt-shot',
    implemented: true
  },
  lantern: {
    id: 'lantern',
    name: 'Lantern',
    sprite: 'structure-lantern',
    maxHealth: 6,
    collides: false,
    interaction: 'none',
    ability: 'light',
    // Once bought, never lost: shrugs off damage and hops to a surviving
    // tile when its own plank goes down.
    indestructible: true,
    implemented: true
  }
};

export interface StructureInstance {
  def: StructureDef;
  cellKey: string;
  health: number;
  /** Seconds until an automated ability may fire again. */
  cooldown: number;
}

export class StructureManager {
  /** cellKey -> structure */
  private byCell = new Map<string, StructureInstance>();

  place(defId: string, cellKey: string): StructureInstance {
    const def = StructureDefs[defId];
    if (!def) throw new Error(`Unknown structure: ${defId}`);
    const inst: StructureInstance = { def, cellKey, health: def.maxHealth, cooldown: 0 };
    this.byCell.set(cellKey, inst);
    return inst;
  }

  /** Can defId go on this cell? (empty cell, or the upgrade base it needs) */
  canPlace(defId: string, cellKey: string): boolean {
    const def = StructureDefs[defId];
    if (!def) return false;
    const existing = this.byCell.get(cellKey);
    if (def.placeOn) return existing?.def.id === def.placeOn;
    return !existing;
  }

  /** First structure with the given def id, if any. */
  findByDef(defId: string): StructureInstance | undefined {
    for (const inst of this.byCell.values()) {
      if (inst.def.id === defId) return inst;
    }
    return undefined;
  }

  at(cellKey: string): StructureInstance | undefined {
    return this.byCell.get(cellKey);
  }

  remove(cellKey: string): void {
    this.byCell.delete(cellKey);
  }

  /**
   * Applies damage to the structure on a cell. Returns leftover damage that
   * should pass through to the raft tile, plus whether it broke.
   */
  absorbDamage(cellKey: string, amount: number): { leftover: number; broke: boolean } {
    const inst = this.byCell.get(cellKey);
    if (!inst) return { leftover: amount, broke: false };
    // Indestructible fixtures don't soak — damage passes through to the tile.
    if (inst.def.indestructible) return { leftover: amount, broke: false };
    const absorbed = Math.min(inst.health, amount);
    inst.health -= absorbed;
    if (inst.health <= 0) {
      this.byCell.delete(cellKey);
      return { leftover: amount - absorbed, broke: true };
    }
    return { leftover: 0, broke: false };
  }

  all(): StructureInstance[] {
    return [...this.byCell.values()];
  }

  clear(): void {
    this.byCell.clear();
  }
}
