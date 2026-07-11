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
  /** Future: active ability id. */
  ability?: string;
  implemented: boolean;
}

export const StructureDefs: Record<string, StructureDef> = {
  crate: {
    id: 'crate',
    name: 'Storage Crate',
    sprite: 'structure-crate',
    maxHealth: 6,
    collides: true,
    interaction: 'none',
    implemented: true
  },
  mast: {
    id: 'mast',
    name: 'Mast',
    sprite: 'structure-crate',
    maxHealth: 12,
    collides: true,
    interaction: 'none',
    implemented: false
  },
  sail: {
    id: 'sail',
    name: 'Sail',
    sprite: 'item-sail',
    maxHealth: 8,
    collides: false,
    interaction: 'none',
    ability: 'wind-boost',
    implemented: false
  },
  steeringWheel: {
    id: 'steeringWheel',
    name: 'Steering Wheel',
    sprite: 'structure-crate',
    maxHealth: 10,
    collides: true,
    interaction: 'steer',
    implemented: false
  },
  cannon: {
    id: 'cannon',
    name: 'Cannon',
    sprite: 'structure-crate',
    maxHealth: 14,
    collides: true,
    interaction: 'fire',
    ability: 'cannon-shot',
    implemented: false
  },
  mountedCrossbow: {
    id: 'mountedCrossbow',
    name: 'Mounted Crossbow',
    sprite: 'structure-crate',
    maxHealth: 9,
    collides: true,
    interaction: 'fire',
    ability: 'bolt-shot',
    implemented: false
  }
};

export interface StructureInstance {
  def: StructureDef;
  cellKey: string;
  health: number;
}

export class StructureManager {
  /** cellKey -> structure */
  private byCell = new Map<string, StructureInstance>();

  place(defId: string, cellKey: string): StructureInstance {
    const def = StructureDefs[defId];
    if (!def) throw new Error(`Unknown structure: ${defId}`);
    const inst: StructureInstance = { def, cellKey, health: def.maxHealth };
    this.byCell.set(cellKey, inst);
    return inst;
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
