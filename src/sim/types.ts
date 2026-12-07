export type Preset = 'shore' | 'wetland' | 'canopy';
export type Habitat = 'water' | 'meadow' | 'forest' | 'highland';
export type Movement = 'walking' | 'swimming' | 'flying';
export type Behavior = 'wandering' | 'foraging' | 'hunting' | 'fleeing' | 'hiding' | 'resting';
export type Genes = Record<'legs' | 'fins' | 'wings' | 'size' | 'speed' | 'sense' | 'camouflage' | 'hue' | 'diet' | 'caution' | 'fertility', number>;
export type GeneKey = keyof Genes;
export interface Settings {
  /** Normalized elevation threshold, clamped to 0.15..0.82; not flooded area. */
  seaLevel: number;
  /** 0.2..2, food regrowth multiplier. */
  fertility: number;
  /** 0..0.3, probability per gene per birth. */
  mutation: number;
  /** 0..2, predator encounter lethality multiplier. */
  predation: number;
}
export interface Terrain { elevation: number; moisture: number; habitat: Habitat; cover: number; hue: number }
export interface Organism {
  id: number; name: string; lineage: number; parentId: number | null;
  generation: number; genes: Genes;
  x: number; y: number; heading: number; age: number; energy: number;
  maxEnergy: number; radius: number; movement: Movement; behavior: Behavior;
  children: number; kills: number; bornAt: number; lastBirth: number;
  targetX: number; targetY: number; decisionAt: number;
}
export interface Food { id: number; x: number; y: number; energy: number; maxEnergy: number; aquatic: boolean }
export interface WorldEvent {
  id: number; time: number; kind: 'birth' | 'death' | 'milestone' | 'intervention' | 'extinction';
  text: string; organismId?: number; x?: number; y?: number;
}
export interface Snapshot {
  time: number; population: number; grazers: number; predators: number;
  generation: number; meanGenes: Genes; diversity: number;
}
export interface Statistics extends Snapshot {
  births: number; deaths: number; predations: number;
  walking: number; swimming: number; flying: number;
}
export interface World {
  version: 1; seed: string; preset: Preset; width: number; height: number;
  time: number; tick: number; accumulator: number; rng: number; nextId: number;
  settings: Settings; organisms: Organism[]; foods: Food[];
  events: WorldEvent[]; history: Snapshot[]; stats: Statistics;
  founders: Genes; births: number; deaths: number; predations: number;
  maxGeneration: number; nextEventId: number;
}
export interface WorldOptions { seed?: string | number; preset?: Preset; population?: number; settings?: Partial<Settings> }
export type Intervention = 'food' | 'seed' | 'predator' | 'meteor';
