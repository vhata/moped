import { describe, expect, it } from 'vitest';
import { createWorld, stepWorld } from './sim';
import { decodeSnapshot, loadSnapshot, saveSnapshot, type SavedWorld } from './storage';

const saved = (): SavedWorld => ({ world: createWorld({ seed: 'snapshot-check' }), goal: 'generations', goalCompleted: false });
const encoded = () => ({ format: 1, ...saved() });

describe('browser snapshots', () => {
  it('round-trips exact state and its deterministic future', () => {
    let text = ''; const storage = { setItem: (_: string, value: string) => { text = value; }, getItem: () => text };
    const original = saved(); stepWorld(original.world, 20.03); saveSnapshot(original, storage);
    const restored = loadSnapshot(storage)!; expect(restored).toEqual(original);
    stepWorld(original.world, 30); stepWorld(restored.world, 30); expect(restored.world).toEqual(original.world);
  });
  it('returns null when no snapshot exists', () => expect(loadSnapshot({ getItem: () => null })).toBeNull());
  it('rejects unsupported and malformed data without returning a partial world', () => {
    for (const input of ['', '{', '{}', JSON.stringify({ ...encoded(), format: 2 })]) expect(() => decodeSnapshot(input)).toThrow();
    const invalid = encoded(); invalid.world.organisms[0].genes.wings = 1.5;
    expect(() => decodeSnapshot(JSON.stringify(invalid))).toThrow('Invalid organisms');
  });
  it('rejects corrupt clock, identity, terrain, and local settings', () => {
    const cases: ((s: ReturnType<typeof encoded>) => void)[] = [
      s => { s.world.tick = -1; }, s => { s.world.time = 30; }, s => { s.world.rng = -5; },
      s => { s.world.organisms[1].id = s.world.organisms[0].id; },
      s => { s.world.organisms[0].targetX = -10; },
      s => { s.world.settings.mutation = .8; }, s => { s.world.foods[0].energy = 1000; },
      s => { s.world.width = 500; },
    ];
    for (const corrupt of cases) { const s = encoded(); corrupt(s); expect(() => decodeSnapshot(JSON.stringify(s))).toThrow(); }
  });
  it('rejects unknown settings before replacing a running world', () => {
    const malformed = encoded();
    Object.assign(malformed.world.settings, { corruption: 1 });
    expect(() => decodeSnapshot(JSON.stringify(malformed))).toThrow('Invalid environmental settings');
  });
  it('lets storage failures reach the UI without pretending to save', () => {
    expect(() => saveSnapshot(saved(), { setItem: () => { throw new Error('Quota exceeded'); } })).toThrow('Quota exceeded');
  });
});
