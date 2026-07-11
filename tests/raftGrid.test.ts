import { describe, expect, it } from 'vitest';
import { RaftGrid } from '../src/raft/RaftGrid';

const HP = 10;

function makeSquare(): RaftGrid {
  const g = new RaftGrid(0, 0, HP);
  g.addTile(1, 0, HP);
  g.addTile(0, 1, HP);
  g.addTile(1, 1, HP);
  return g;
}

describe('RaftGrid adjacency', () => {
  it('allows placement orthogonally adjacent to existing tiles', () => {
    const g = makeSquare();
    expect(g.canPlace(2, 0)).toBe(true);
    expect(g.canPlace(0, -1)).toBe(true);
  });

  it('rejects occupied cells', () => {
    const g = makeSquare();
    expect(g.canPlace(0, 0)).toBe(false);
  });

  it('rejects cells with no orthogonal neighbor (diagonals do not count)', () => {
    const g = makeSquare();
    expect(g.canPlace(2, 2)).toBe(false);
    expect(g.canPlace(5, 5)).toBe(false);
  });
});

describe('RaftGrid connectivity and detachment', () => {
  it('keeps everything connected through the core', () => {
    const g = makeSquare();
    expect(g.connectedToCore().size).toBe(4);
  });

  it('detaches tiles cut off from the core', () => {
    // Line: core(0,0) - (1,0) - (2,0). Destroying the middle strands (2,0).
    const g = new RaftGrid(0, 0, HP);
    g.addTile(1, 0, HP);
    g.addTile(2, 0, HP);
    const result = g.damageTile(1, 0, HP);
    expect(result.destroyed).toBe(true);
    expect(result.detached.map((t) => `${t.x},${t.y}`)).toEqual(['2,0']);
    expect(g.count).toBe(1);
  });

  it('keeps branches that remain connected', () => {
    const g = makeSquare();
    g.addTile(2, 0, HP);
    const result = g.damageTile(1, 1, HP);
    expect(result.destroyed).toBe(true);
    expect(result.detached).toHaveLength(0);
    expect(g.count).toBe(4);
  });

  it('re-anchors the core when the core tile itself is destroyed', () => {
    const g = new RaftGrid(0, 0, HP);
    g.addTile(1, 0, HP);
    const result = g.damageTile(0, 0, HP);
    expect(result.destroyed).toBe(true);
    expect(g.count).toBe(1);
    expect(g.has(1, 0)).toBe(true);
  });

  it('reports empty when the last tile dies', () => {
    const g = new RaftGrid(0, 0, HP);
    g.damageTile(0, 0, HP);
    expect(g.count).toBe(0);
  });
});

describe('RaftGrid damage', () => {
  it('applies partial damage without destroying', () => {
    const g = makeSquare();
    const result = g.damageTile(0, 0, 4);
    expect(result.destroyed).toBe(false);
    expect(g.get(0, 0)?.health).toBe(6);
  });

  it('accumulates damage to destruction', () => {
    const g = makeSquare();
    g.damageTile(1, 1, 6);
    const result = g.damageTile(1, 1, 6);
    expect(result.destroyed).toBe(true);
  });
});
