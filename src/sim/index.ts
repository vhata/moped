export * from './types';
export * from './genetics';
export * from './terrain';

import { clamp, concealment, detectionRange, foodSensingRange, GENE_KEYS, hashSeed, inheritGenes, isPredatorGenes, meanGenes, metabolicCost, movementFor, movementSpeed, random } from './genetics';
import { PRESETS, terrainAt } from './terrain';
import type { Genes, Intervention, Organism, Settings, Snapshot, Statistics, World, WorldEvent, WorldOptions } from './types';

export const FIXED_STEP = 0.1;
export const MAX_POPULATION = 220;
export const MAX_HISTORY = 360;
export const MAX_EVENTS = 60;
const FOOD_COUNT = 300;
const names = ['Moss', 'Clover', 'Fern', 'Ripple', 'Willow', 'Thistle', 'Reed', 'Lichen', 'Dew', 'Pebble', 'Bramble', 'Kelp'];
const squaredDistance = (a: {x:number;y:number}, b: {x:number;y:number}) => (a.x-b.x)**2 + (a.y-b.y)**2;
const isPredator = (o: Organism) => isPredatorGenes(o.genes);

export function summarize(world: World): Statistics {
  const mean = meanGenes(world.organisms.map(o => o.genes));
  let variance = 0;
  for (const o of world.organisms) for (const key of GENE_KEYS) variance += (o.genes[key] - mean[key]) ** 2;
  return {
    time: world.time, population: world.organisms.length,
    grazers: world.organisms.filter(o => !isPredator(o)).length,
    predators: world.organisms.filter(isPredator).length,
    generation: world.organisms.reduce((max,o) => Math.max(max,o.generation), 0),
    meanGenes: mean, diversity: world.organisms.length ? Math.sqrt(variance / (world.organisms.length * GENE_KEYS.length)) : 0,
    births: world.births, deaths: world.deaths, predations: world.predations,
    walking: world.organisms.filter(o => o.movement === 'walking').length,
    swimming: world.organisms.filter(o => o.movement === 'swimming').length,
    flying: world.organisms.filter(o => o.movement === 'flying').length,
  };
}

function addEvent(world: World, kind: WorldEvent['kind'], text: string, organism?: Organism): void {
  world.events.unshift({ id: world.nextEventId++, time: world.time, kind, text,
    ...(organism ? { organismId: organism.id, x: organism.x, y: organism.y } : {}) });
  if (world.events.length > MAX_EVENTS) world.events.length = MAX_EVENTS;
}

function founderGenes(world: World, hunter: boolean, niche: number): Genes {
  const jitter = (base: number, amount = 0.28) => clamp(base + (random(world) - 0.5) * amount);
  return {
    legs: jitter(niche === 0 ? 0.76 : 0.35), fins: jitter(niche === 1 ? 0.8 : 0.25),
    wings: jitter(niche === 2 ? 0.82 : 0.24), size: jitter(hunter ? 0.64 : niche === 2 ? 0.24 : 0.44),
    speed: jitter(hunter ? 0.66 : 0.5), sense: jitter(hunter ? 0.63 : 0.5),
    camouflage: jitter(0.46, 0.65), hue: jitter(hunter ? 0.055 : niche === 1 ? 0.48 : 0.3, 0.12),
    diet: jitter(hunter ? 0.88 : 0.12, 0.16), caution: jitter(hunter ? 0.2 : 0.65), fertility: jitter(0.5),
  };
}

function makeOrganism(world: World, genes: Genes, x: number, y: number, parent?: Organism): Organism {
  const id = world.nextId++;
  const lineage = parent?.lineage ?? id;
  x = clamp(x, 10, world.width - 10); y = clamp(y, 10, world.height - 10);
  const terrain = terrainAt(world,x,y);
  return {
    id, name: `${names[(lineage - 1) % names.length]} ${String(id).padStart(3,'0')}`, lineage,
    parentId: parent?.id ?? null, generation: parent ? parent.generation + 1 : 0, genes,
    x, y, heading: random(world) * Math.PI * 2,
    age: 0, energy: parent ? 42 : 66 + random(world) * 30,
    maxEnergy: 138 + genes.size * 30, radius: 5 + genes.size * 8,
    movement: movementFor(genes,terrain), behavior: 'wandering',
    children: 0, kills: 0, bornAt: world.time, lastBirth: world.time,
    targetX: x, targetY: y, decisionAt: 0,
  };
}

function randomPosition(world: World, aquatic?: boolean): {x:number;y:number} {
  let point = { x: 0, y: 0 };
  for (let attempt=0; attempt<60; attempt++) {
    point = { x: 20 + random(world) * (world.width-40), y: 20 + random(world) * (world.height-40) };
    if (aquatic === undefined || (terrainAt(world,point.x,point.y).habitat === 'water') === aquatic) break;
  }
  return point;
}

export function createWorld(options: WorldOptions = {}): World {
  const preset = options.preset ?? 'shore';
  const seed = String(options.seed ?? 'first-light');
  const settings = { ...PRESETS[preset].settings };
  const world: World = {
    version: 1, seed, preset, width: 1600, height: 1000, time: 0, tick: 0, accumulator: 0,
    rng: hashSeed(seed), nextId: 1, settings, organisms: [], foods: [], events: [], history: [],
    stats: {} as Statistics, founders: {} as Genes, births: 0, deaths: 0, predations: 0,
    maxGeneration: 0, nextEventId: 1,
  };
  if (options.settings) applySettings(world, options.settings);
  for (let i=0; i<FOOD_COUNT; i++) {
    const pos = randomPosition(world);
    world.foods.push({ id: i+1, ...pos, energy: 12 + random(world)*14, maxEnergy: 28, aquatic: terrainAt(world,pos.x,pos.y).habitat === 'water' });
  }
  const population = Math.round(clamp(options.population ?? 84, 0, MAX_POPULATION));
  for (let i=0; i<population; i++) {
    const hunter = i % 8 === 0;
    const niche = i % 3;
    const genes = founderGenes(world, hunter, niche);
    const pos = randomPosition(world, niche === 1 ? true : false);
    const organism = makeOrganism(world,genes,pos.x,pos.y);
    organism.age = random(world)*18;
    world.organisms.push(organism);
  }
  world.founders = meanGenes(world.organisms.map(o => o.genes));
  world.stats = summarize(world);
  world.history.push(snapshot(world.stats));
  addEvent(world, 'milestone', `${population} founders enter ${PRESETS[preset].name.toLowerCase()}.`);
  return world;
}

function snapshot(stats: Statistics): Snapshot {
  return { time: stats.time, population: stats.population, grazers: stats.grazers, predators: stats.predators,
    generation: stats.generation, meanGenes: { ...stats.meanGenes }, diversity: stats.diversity };
}

function applySettings(world: World, changes: Partial<Settings>): void {
  const bounds: Record<keyof Settings,[number,number]> = { seaLevel:[0.15,0.82],fertility:[0.2,2],mutation:[0,0.3],predation:[0,2] };
  for (const key of Object.keys(bounds) as (keyof Settings)[]) {
    const value = changes[key];
    if (value !== undefined && Number.isFinite(value)) world.settings[key] = clamp(value,...bounds[key]);
  }
}

export function updateSettings(world: World, changes: Partial<Settings>): void {
  applySettings(world,changes);
  // Environmental edits are visible while paused, without consuming time or randomness.
  for (const organism of world.organisms) organism.movement = movementFor(organism.genes,terrainAt(world,organism.x,organism.y));
  for (const food of world.foods) food.aquatic = terrainAt(world,food.x,food.y).habitat === 'water';
  world.stats = summarize(world);
}

function chooseBehavior(world: World, organism: Organism): void {
  const terrain = terrainAt(world, organism.x, organism.y);
  const hunter = isPredator(organism);
  const sight = foodSensingRange(organism.genes);
  let danger: Organism | undefined;
  let nearestDanger = (sight*(0.4+organism.genes.caution*0.6))**2;
  if (!hunter) for (const other of world.organisms) {
    if (!isPredator(other) || other.energy <= 0) continue;
    const distance = squaredDistance(organism,other);
    if (distance < nearestDanger) { danger = other; nearestDanger = distance; }
  }
  if (danger && organism.genes.caution > 0.14) {
    if (terrain.cover > 0.65 && organism.genes.camouflage > 0.55 && nearestDanger > 30*30) {
      organism.behavior = 'hiding'; organism.targetX = organism.x; organism.targetY = organism.y;
    } else {
      organism.behavior = 'fleeing';
      const direction = Math.atan2(organism.y-danger.y, organism.x-danger.x);
      organism.targetX = clamp(organism.x + Math.cos(direction)*150, 15,world.width-15);
      organism.targetY = clamp(organism.y + Math.sin(direction)*150, 15,world.height-15);
    }
  } else if (hunter && organism.energy > organism.maxEnergy*0.82) {
    organism.behavior='resting'; organism.targetX=organism.x; organism.targetY=organism.y;
  } else if (hunter) {
    let prey: Organism | undefined;
    let best = Infinity;
    for (const other of world.organisms) {
      if (other === organism || isPredator(other) || other.energy <= 0) continue;
      const otherTerrain = terrainAt(world,other.x,other.y);
      const range = detectionRange(organism.genes,other.genes,otherTerrain) * (other.behavior === 'hiding' ? 0.55 : 1);
      const distance = squaredDistance(organism,other);
      if (distance < range*range && distance < best) { prey=other; best=distance; }
    }
    if (prey) { organism.behavior='hunting'; organism.targetX=prey.x; organism.targetY=prey.y; }
    else wander(world,organism);
  } else if (organism.energy > organism.maxEnergy*0.9) {
    organism.behavior='resting'; organism.targetX=organism.x; organism.targetY=organism.y;
  } else {
    let food: World['foods'][number] | undefined;
    let best = Infinity;
    for (const candidate of world.foods) {
      if (candidate.energy < 4) continue;
      const distance = squaredDistance(organism,candidate);
      if (distance > sight*sight) continue;
      const candidateTerrain = terrainAt(world,candidate.x,candidate.y);
      // Food across unsuitable terrain is less attractive, but still reachable.
      const mobility = movementSpeed(organism.genes,candidateTerrain);
      const score = distance / (mobility * Math.sqrt(candidate.energy));
      if (score < best) { food=candidate; best=score; }
    }
    if (food) { organism.behavior='foraging'; organism.targetX=food.x; organism.targetY=food.y; }
    else wander(world,organism);
  }
  organism.decisionAt = world.time + 0.4 + random(world)*0.2;
}

function wander(world: World, organism: Organism): void {
  organism.behavior='wandering';
  if (squaredDistance(organism,{x:organism.targetX,y:organism.targetY}) < 25*25 || random(world) < 0.12) {
    const angle = organism.heading + (random(world)-0.5)*2.7;
    organism.targetX = clamp(organism.x + Math.cos(angle)*(90+random(world)*100), 20, world.width-20);
    organism.targetY = clamp(organism.y + Math.sin(angle)*(90+random(world)*100), 20, world.height-20);
  }
}

function fixedStep(world: World): void {
  world.tick++;
  world.time = world.tick * FIXED_STEP;
  for (const food of world.foods) {
    const terrain = terrainAt(world,food.x,food.y);
    food.aquatic = terrain.habitat === 'water';
    const growth = terrain.habitat === 'highland' ? 0.45 : terrain.habitat === 'forest' ? 1.1 : 1;
    food.energy = Math.min(food.maxEnergy,food.energy + FIXED_STEP * world.settings.fertility * growth * 0.9);
  }
  const births: Organism[] = [];
  const killed = new Set<number>();
  // Rotating the first actor avoids giving low IDs permanent access to contested food.
  const offset = world.organisms.length ? world.tick % world.organisms.length : 0;
  for (let i=0;i<world.organisms.length;i++) {
    const organism = world.organisms[(i+offset)%world.organisms.length];
    if (organism.energy <= 0 || killed.has(organism.id)) continue;
    organism.age += FIXED_STEP;
    if (world.time >= organism.decisionAt) chooseBehavior(world,organism);
    const terrain = terrainAt(world,organism.x,organism.y);
    organism.movement = movementFor(organism.genes,terrain);
    const resting = organism.behavior === 'resting' || organism.behavior === 'hiding';
    if (!resting) {
      const dx = organism.targetX-organism.x, dy=organism.targetY-organism.y;
      const distance = Math.hypot(dx,dy);
      if (distance > 0.5) {
        const desired = Math.atan2(dy,dx);
        const turn = Math.atan2(Math.sin(desired-organism.heading),Math.cos(desired-organism.heading));
        organism.heading += clamp(turn,-0.48,0.48);
        const speed = movementSpeed(organism.genes,terrain) * (organism.behavior === 'fleeing' ? 1.15 : 1);
        const travel = Math.min(distance,speed*FIXED_STEP);
        organism.x = clamp(organism.x+Math.cos(organism.heading)*travel,10,world.width-10);
        organism.y = clamp(organism.y+Math.sin(organism.heading)*travel,10,world.height-10);
      }
    }
    organism.energy -= metabolicCost(organism.genes,terrain) * FIXED_STEP * (resting ? 0.65 : 1);
    if (isPredator(organism)) {
      // Encounters can fail. Size, speed, aerial separation and pressure change capture hazard.
      if (!resting && world.settings.predation > 0) for (const prey of world.organisms) {
        if (isPredator(prey) || prey.energy <= 0 || killed.has(prey.id)) continue;
        if (squaredDistance(organism,prey) > (organism.radius+prey.radius+3)**2) continue;
        const aerial = prey.movement === 'flying' && organism.movement !== 'flying' ? 0.18 : 1;
        const refuge = 1 - terrainAt(world,prey.x,prey.y).cover * concealment(prey.genes,terrainAt(world,prey.x,prey.y)) * 0.85;
        const advantage = clamp(0.5+(organism.genes.size-prey.genes.size)*0.5+(organism.genes.speed-prey.genes.speed)*0.3,0.15,0.95);
        if (random(world) < 1-Math.exp(-FIXED_STEP * 3 * advantage * aerial * refuge * world.settings.predation)) {
          killed.add(prey.id); prey.energy=0; world.predations++; organism.kills++;
          organism.energy = Math.min(organism.maxEnergy,organism.energy+58*(0.5+organism.genes.diet*0.5));
          break;
        }
      }
    } else if (!resting) {
      for (const food of world.foods) {
        if (food.energy <= 0 || squaredDistance(organism,food) > (organism.radius+8)**2) continue;
        const amount = Math.min(food.energy,18*FIXED_STEP,organism.maxEnergy-organism.energy);
        food.energy -= amount;
        // Aquatic plants reward fins; aerial feeding on rooted plants requires landing effort.
        const harvest = food.aquatic ? 0.3 + organism.genes.fins*0.7 : organism.movement === 'flying' ? 0.7 : 1;
        organism.energy += amount * (1-organism.genes.diet*0.7) * harvest;
      }
    }
    const hunter = isPredator(organism);
    const maturity = (hunter ? 24 : 9) + (1-organism.genes.fertility)*9;
    const cooldown = (hunter ? 28 : 8) + (1-organism.genes.fertility)*10;
    const reproductionThreshold = (hunter ? 128 : 108) + organism.genes.size*8;
    if (organism.age >= maturity && world.time-organism.lastBirth >= cooldown && organism.energy > reproductionThreshold
      && world.organisms.length+births.length < MAX_POPULATION) {
      organism.energy -= hunter ? 80 : 58;
      organism.lastBirth=world.time; organism.children++; world.births++;
      const genes = inheritGenes(organism.genes,world.settings.mutation,() => random(world));
      const angle=random(world)*Math.PI*2;
      const child=makeOrganism(world,genes,organism.x+Math.cos(angle)*18,organism.y+Math.sin(angle)*18,organism);
      births.push(child);
      if (child.generation > world.maxGeneration) {
        world.maxGeneration=child.generation;
        addEvent(world,'milestone',`Generation ${child.generation} begins with ${child.name}.`,child);
      } else if (world.births % 12 === 0) addEvent(world,'birth',`${child.name} inherits ${organism.name}'s traits.`,child);
    }
    const lifespan = 130 + (1-organism.genes.fertility)*95 + organism.genes.size*45;
    if (organism.age > lifespan) organism.energy=0;
  }
  const dead=world.organisms.filter(o => o.energy <= 0);
  world.deaths += dead.length;
  world.organisms=world.organisms.filter(o => o.energy > 0).concat(births);
  if (dead.length && world.organisms.length===0) addEvent(world,'extinction','The last organism has died. The world waits for a new beginning.');
  else if (dead.length && world.tick % 30===0) {
    const organism=dead[0];
    addEvent(world,'death',`${organism.name}'s life ends after leaving ${organism.children} offspring.`,organism);
  }
  if (world.tick % 10===0) world.stats=summarize(world);
  if (world.tick % 50===0) {
    world.history.push(snapshot(world.stats));
    if (world.history.length>MAX_HISTORY) world.history.shift();
  }
}

/** Advance elapsed simulation seconds through invariant fixed steps. Never uses wall time. */
export function stepWorld(world: World, seconds = FIXED_STEP): void {
  if (!Number.isFinite(seconds) || seconds < 0) throw new RangeError('Simulation duration must be finite and nonnegative.');
  world.accumulator += seconds;
  while (world.accumulator + 1e-10 >= FIXED_STEP) {
    world.accumulator -= FIXED_STEP;
    if (world.accumulator < 1e-10) world.accumulator=0;
    fixedStep(world);
  }
}

export function intervene(world: World, type: Intervention, x: number, y: number): void {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  x=clamp(x,20,world.width-20); y=clamp(y,20,world.height-20);
  if (type === 'food') {
    const nearby=[...world.foods].sort((a,b)=>squaredDistance(a,{x,y})-squaredDistance(b,{x,y})).slice(0,12);
    for (const food of nearby) { food.energy=food.maxEnergy; }
    // Reposition four existing patches, keeping resource count and save size bounded.
    for (let i=0;i<Math.min(4,nearby.length);i++) {
      const angle=random(world)*Math.PI*2, radius=random(world)*45;
      nearby[i].x=clamp(x+Math.cos(angle)*radius,10,world.width-10);
      nearby[i].y=clamp(y+Math.sin(angle)*radius,10,world.height-10);
      nearby[i].aquatic=terrainAt(world,nearby[i].x,nearby[i].y).habitat === 'water';
    }
    addEvent(world,'intervention','A fresh bloom of food changes the competition.');
  } else if (type === 'seed' || type === 'predator') {
    const count=Math.min(type === 'seed' ? 8 : 3,MAX_POPULATION-world.organisms.length);
    for (let i=0;i<count;i++) {
      const angle=random(world)*Math.PI*2, radius=random(world)*40;
      const aquatic=terrainAt(world,x,y).habitat==='water';
      const genes=founderGenes(world,type==='predator',aquatic ? 1 : i%3);
      world.organisms.push(makeOrganism(world,genes,x+Math.cos(angle)*radius,y+Math.sin(angle)*radius));
    }
    addEvent(world,'intervention',`${count} ${type==='predator' ? 'predators' : 'new founders'} introduced by you.`);
  } else if (type==='meteor') {
    const before=world.organisms.length;
    world.organisms=world.organisms.filter(o=>squaredDistance(o,{x,y})>125**2);
    world.deaths+=before-world.organisms.length;
    for (const food of world.foods) if (squaredDistance(food,{x,y})<140**2) food.energy=0;
    addEvent(world,'intervention',`A meteor strikes. ${before-world.organisms.length} organisms are lost.`);
    if (before>0 && world.organisms.length===0) addEvent(world,'extinction','The impact ends all living lineages.');
  }
  world.stats=summarize(world);
}
