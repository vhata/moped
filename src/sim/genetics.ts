import type { GeneKey, Genes, Habitat, Movement, Terrain, World } from './types';

export const GENE_KEYS: GeneKey[] = ['legs', 'fins', 'wings', 'size', 'speed', 'sense', 'camouflage', 'hue', 'diet', 'caution', 'fertility'];
export const clamp = (n: number, min = 0, max = 1): number => Math.max(min, Math.min(max, n));
export function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619);
  return hash >>> 0;
}
export function random(world: Pick<World, 'rng'>): number {
  world.rng = (world.rng + 0x6D2B79F5) >>> 0;
  let t = world.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function meanGenes(genomes: Genes[]): Genes {
  const result = Object.fromEntries(GENE_KEYS.map(key => [key, 0])) as Genes;
  if (!genomes.length) return result;
  for (const genes of genomes) for (const key of GENE_KEYS) result[key] += genes[key] / genomes.length;
  return result;
}
/** Haploid asexual inheritance. Independent mutations can be neutral, helpful or harmful. */
export function inheritGenes(parent: Genes, rate: number, rng: () => number): Genes {
  const child = { ...parent };
  for (const key of GENE_KEYS) {
    if (rng() < rate) {
      // Symmetric triangular mutation; no environmental knowledge or fitness target.
      const delta = (rng() - rng()) * 0.24;
      child[key] = key === 'hue' ? ((child[key] + delta) % 1 + 1) % 1 : clamp(child[key] + delta);
    }
  }
  return child;
}
export function movementFor(genes: Genes, terrain: Terrain): Movement {
  if (genes.wings > 0.6 + genes.size * 0.17) return 'flying';
  return terrain.habitat === 'water' ? 'swimming' : 'walking';
}
export function movementSpeed(genes: Genes, terrain: Terrain): number {
  const drive = 20 + genes.speed * 42;
  const movement = movementFor(genes, terrain);
  if (movement === 'flying') return drive * (0.75 + genes.wings * 0.5) / (0.85 + genes.size * 0.28) * (terrain.habitat === 'forest' ? 0.68 : 1);
  if (movement === 'swimming') return drive * (0.12 + genes.fins * 1.1) / (1 + genes.legs * 0.18);
  const roughness = terrain.habitat === 'highland' ? 0.7 : 1;
  return drive * (0.28 + genes.legs * 0.95) * roughness / (1 + genes.fins * 0.1);
}
/** Units of energy per second. Maintaining specialist tissues costs energy even off-terrain. */
export function metabolicCost(genes: Genes, terrain: Terrain): number {
  const maintenance = 0.35 + genes.size * 0.45 + genes.sense * 0.18 + genes.camouflage * 0.12
    + genes.legs * 0.12 + genes.fins * 0.12 + genes.wings * 0.35 + genes.fertility * 0.12;
  const exertion = 0.15 + genes.speed * genes.speed * 0.42;
  const flight = movementFor(genes, terrain) === 'flying' ? 0.55 + genes.size * 0.65 : 0;
  return maintenance + exertion + flight;
}
export const HABITAT_HUES: Record<Habitat, number> = { water: 0.48, meadow: 0.28, forest: 0.36, highland: 0.14 };
/** The same pigment/cover interaction used to explain camouflage in the inspector. */
export function concealment(genes: Genes, terrain: Terrain): number {
  const delta = Math.abs(genes.hue - terrain.hue);
  const match = 1 - Math.min(delta, 1 - delta) * 2;
  return clamp(genes.camouflage * (0.25 + match * 0.55 + terrain.cover * 0.2));
}
/** Current trophic phenotype; the same threshold is used by ecology and inspection. */
export const isPredatorGenes = (genes: Genes): boolean => genes.diet >= 0.58;
/** Maximum distance at which a grazer searches for plant food. */
export const foodSensingRange = (genes: Genes): number => 95 + genes.sense * 160;
/** Maximum predator sight before prey-specific camouflage and hiding reduce it. */
export const predatorSensingRange = (genes: Genes): number => 72 + genes.sense * 145;
/** Inspector radius for the current diet; threat/camouflage reductions are separate. */
export const sensingRange = (genes: Genes): number => isPredatorGenes(genes) ? predatorSensingRange(genes) : foodSensingRange(genes);
export function detectionRange(predator: Genes, prey: Genes, terrain: Terrain): number {
  return predatorSensingRange(predator) * (1 - concealment(prey, terrain) * 0.7);
}
