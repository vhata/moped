import { GENE_KEYS, MAX_EVENTS, MAX_HISTORY, MAX_POPULATION, type World } from './sim';

export type Goal = 'generations' | 'swimmers' | 'flight' | 'camouflage' | 'observe';
export interface SavedWorld { world: World; goal: Goal; goalCompleted: boolean }
const KEY = 'moped.world.v1';
const GOALS: Goal[] = ['generations', 'swimmers', 'flight', 'camouflage', 'observe'];
const object = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const number = (value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
const integer = (value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER) => number(value, min, max) && Number.isInteger(value);
const string = (value: unknown, max = 200) => typeof value === 'string' && value.length <= max;
const oneOf = (value: unknown, choices: readonly string[]) => typeof value === 'string' && choices.includes(value);
const genes = (value: unknown) => object(value) && GENE_KEYS.every(key => number(value[key], 0, 1));
const all = (value: unknown, max: number, validate: (entry: unknown) => boolean) => Array.isArray(value) && value.length <= max && value.every(validate);
const snapshot = (value: unknown) => object(value) && ['time', 'population', 'grazers', 'predators', 'generation', 'diversity'].every(key => number(value[key])) && genes(value.meanGenes);

/** Reject incompatible or damaged local data before replacing the live world. */
export function decodeSnapshot(raw: string): SavedWorld {
  if (raw.length > 3_000_000) throw new Error('Saved world is too large.');
  const data: unknown = JSON.parse(raw);
  if (!object(data) || data.format !== 1 || !oneOf(data.goal, GOALS) || typeof data.goalCompleted !== 'boolean' || !object(data.world)) throw new Error('Unsupported saved world.');
  const w = data.world;
  if (w.version !== 1 || !string(w.seed, 64) || !oneOf(w.preset, ['shore', 'wetland', 'canopy']) || w.width !== 1600 || w.height !== 1000) throw new Error('Unsupported landscape.');
  if (!['time', 'accumulator'].every(key => number(w[key])) || !['tick', 'nextId', 'births', 'deaths', 'predations', 'maxGeneration', 'nextEventId'].every(key => integer(w[key])) || !integer(w.rng, 0, 0xffffffff)) throw new Error('Invalid world clock.');
  if (!number(w.accumulator, 0, .1) || Math.abs(Number(w.time) - Number(w.tick) * .1) > .00001) throw new Error('Invalid fixed-step clock.');
  if (!object(w.settings) || Object.keys(w.settings).some(key => !['seaLevel', 'fertility', 'mutation', 'predation'].includes(key)) || !number(w.settings.seaLevel, .15, .82) || !number(w.settings.fertility, .2, 2) || !number(w.settings.mutation, 0, .3) || !number(w.settings.predation, 0, 2)) throw new Error('Invalid environmental settings.');
  const ids = new Set<number>();
  if (!all(w.organisms, MAX_POPULATION, o => {
    if (!object(o) || !integer(o.id, 1) || ids.has(Number(o.id)) || !integer(o.lineage, 1) || !(o.parentId === null || integer(o.parentId, 1)) || !string(o.name, 100) || !genes(o.genes)) return false;
    ids.add(Number(o.id));
    return ['generation', 'children', 'kills'].every(key => integer(o[key])) && ['age', 'energy', 'maxEnergy', 'radius', 'bornAt', 'lastBirth', 'decisionAt'].every(key => number(o[key])) && number(o.heading, -1e10, 1e10) && number(o.x, 0, 1600) && number(o.y, 0, 1000) && number(o.targetX, 0, 1600) && number(o.targetY, 0, 1000) && Number(o.maxEnergy) > 0 && Number(o.energy) <= Number(o.maxEnergy) && oneOf(o.movement, ['walking', 'swimming', 'flying']) && oneOf(o.behavior, ['wandering', 'foraging', 'hunting', 'fleeing', 'hiding', 'resting']);
  }) || Number(w.nextId) <= Math.max(0, ...ids)) throw new Error('Invalid organisms.');
  if (!all(w.foods, 300, f => object(f) && integer(f.id, 1) && number(f.x, 0, 1600) && number(f.y, 0, 1000) && number(f.energy) && number(f.maxEnergy, .001) && Number(f.energy) <= Number(f.maxEnergy) && typeof f.aquatic === 'boolean')) throw new Error('Invalid food patches.');
  if (!all(w.events, MAX_EVENTS, e => object(e) && integer(e.id, 1) && number(e.time) && string(e.text, 500) && oneOf(e.kind, ['birth', 'death', 'milestone', 'intervention', 'extinction']) && (e.organismId === undefined || integer(e.organismId, 1)) && (e.x === undefined || number(e.x, 0, 1600)) && (e.y === undefined || number(e.y, 0, 1000)))) throw new Error('Invalid field notes.');
  if (!all(w.history, MAX_HISTORY, snapshot) || !snapshot(w.stats) || !object(w.stats) || !['births', 'deaths', 'predations', 'walking', 'swimming', 'flying'].every(key => integer((w.stats as Record<string, unknown>)[key])) || !genes(w.founders)) throw new Error('Invalid population history.');
  return { world: w as unknown as World, goal: data.goal as Goal, goalCompleted: data.goalCompleted };
}
export function saveSnapshot(snapshot: SavedWorld, storage: Pick<Storage, 'setItem'> = localStorage) {
  const serialized = JSON.stringify({ format: 1, ...snapshot });
  decodeSnapshot(serialized);
  storage.setItem(KEY, serialized);
}
export function loadSnapshot(storage: Pick<Storage, 'getItem'> = localStorage): SavedWorld | null {
  const saved = storage.getItem(KEY); return saved ? decodeSnapshot(saved) : null;
}
export function hasSnapshot(): boolean {
  try { return localStorage.getItem(KEY) !== null; } catch { return false; }
}
