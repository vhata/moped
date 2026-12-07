import { describe, expect, it } from 'vitest';
import { createWorld, detectionRange, foodSensingRange, predatorSensingRange, sensingRange, isPredatorGenes, FIXED_STEP, GENE_KEYS, inheritGenes, intervene, MAX_EVENTS, MAX_HISTORY, MAX_POPULATION, metabolicCost, movementFor, movementSpeed, stepWorld, summarize, terrainAt, updateSettings } from './index';
import type { Genes, Terrain } from './types';

const genes: Genes = { legs:0.5,fins:0.5,wings:0.2,size:0.4,speed:0.5,sense:0.5,camouflage:0.5,hue:0.3,diet:0.1,caution:0.6,fertility:0.5 };
const meadow: Terrain = { habitat:'meadow',cover:0.25,elevation:0.6,moisture:0.5,hue:0.28 };
const water: Terrain = { habitat:'water',cover:0.2,elevation:0.2,moisture:0.8,hue:0.48 };
const forest: Terrain = { habitat:'forest',cover:0.86,elevation:0.6,moisture:0.8,hue:0.36 };

describe('heritable variation and meaningful phenotype', () => {
  it('copies the entire genome at zero mutation without mutating the parent', () => {
    const child=inheritGenes(genes,0,()=>0.4);
    expect(child).toEqual(genes);
    expect(child).not.toBe(genes);
  });
  it('mutates both directions while keeping every gene finite and bounded', () => {
    let state=1;
    const rng=()=>{ state=(Math.imul(state,1664525)+1013904223)>>>0; return state/4294967296; };
    let genome={...genes};
    const changes=new Set<number>();
    for(let i=0;i<200;i++) {
      const child=inheritGenes(genome,1,rng);
      changes.add(Math.sign(child.fins-genome.fins));
      for(const key of GENE_KEYS) expect(child[key]).toBeGreaterThanOrEqual(0);
      for(const key of GENE_KEYS) expect(child[key]).toBeLessThanOrEqual(1);
      genome=child;
    }
    expect(changes.has(-1)).toBe(true); expect(changes.has(1)).toBe(true);
    expect(genes.fins).toBe(0.5);
  });
  it('makes fins useful in water, legs on land, and wings costly but terrain-independent', () => {
    const swimmer={...genes,fins:0.95,legs:0.1};
    const walker={...genes,legs:0.95,fins:0.1};
    const flyer={...genes,wings:0.95};
    expect(movementSpeed(swimmer,water)).toBeGreaterThan(movementSpeed(walker,water)*3);
    expect(movementSpeed(walker,meadow)).toBeGreaterThan(movementSpeed(swimmer,meadow)*2);
    expect(movementFor(flyer,water)).toBe('flying');
    expect(movementSpeed(flyer,water)).toBe(movementSpeed(flyer,meadow));
    expect(metabolicCost(flyer,meadow)).toBeGreaterThan(metabolicCost(genes,meadow));
    expect(metabolicCost({...genes,speed:1},meadow)).toBeGreaterThan(metabolicCost({...genes,speed:0},meadow));
    expect(metabolicCost({...genes,fins:1},meadow)).toBeGreaterThan(metabolicCost({...genes,fins:0},meadow));
  });
  it('exposes diet-specific maximum sensing ranges while keeping concealment separate', () => {
    const grazer={...genes,sense:0.5,diet:0.579};
    const hunter={...grazer,diet:0.58};
    expect(isPredatorGenes(grazer)).toBe(false); expect(isPredatorGenes(hunter)).toBe(true);
    expect(foodSensingRange(grazer)).toBe(175);
    expect(predatorSensingRange(hunter)).toBe(144.5);
    expect(sensingRange(grazer)).toBe(foodSensingRange(grazer));
    expect(sensingRange(hunter)).toBe(predatorSensingRange(hunter));
    expect(detectionRange(hunter,{...grazer,camouflage:0},forest)).toBe(sensingRange(hunter));
    expect(detectionRange(hunter,{...grazer,camouflage:1,hue:forest.hue},forest)).toBeLessThan(sensingRange(hunter));
  });
  it('makes matching camouflage and cover reduce detection while tissue costs energy', () => {
    const hidden={...genes,camouflage:1,hue:forest.hue};
    const bright={...genes,camouflage:1,hue:(forest.hue+0.5)%1};
    expect(detectionRange(genes,hidden,forest)).toBeLessThan(detectionRange(genes,bright,forest));
    expect(detectionRange(genes,hidden,forest)).toBeLessThan(detectionRange(genes,{...hidden,camouflage:0},forest));
    expect(metabolicCost(hidden,forest)).toBeGreaterThan(metabolicCost({...hidden,camouflage:0},forest));
  });
});

describe('deterministic ecology', () => {
  it('reproduces identical worlds and interventions regardless of frame batching', () => {
    const a=createWorld({seed:'repeat'}),b=createWorld({seed:'repeat'});
    expect(a).toEqual(b);
    for(let i=0;i<100;i++) stepWorld(a,FIXED_STEP);
    stepWorld(b,10);
    intervene(a,'food',420,300); intervene(b,'food',420,300);
    updateSettings(a,{seaLevel:0.55}); updateSettings(b,{seaLevel:0.55});
    for(let i=0;i<100;i++) stepWorld(a,FIXED_STEP);
    stepWorld(b,10);
    expect(a).toEqual(b);
    expect(createWorld({seed:'different'}).organisms).not.toEqual(a.organisms);
  });
  it('terrain and summary inspection do not consume randomness', () => {
    const world=createWorld(); const rng=world.rng;
    for(let i=0;i<100;i++) terrainAt(world,i*13,i*7);
    summarize(world);
    expect(world.rng).toBe(rng);
  });
  it('births spend parental energy and inherit real ancestry', () => {
    const world=createWorld({population:1,settings:{mutation:0}});
    world.foods=[];
    const parent=world.organisms[0]; parent.genes={...genes}; parent.age=30; parent.energy=140; parent.lastBirth=-30;
    stepWorld(world,0.1);
    expect(world.births).toBe(1); expect(parent.children).toBe(1);
    const child=world.organisms.find(o=>o.parentId===parent.id)!;
    expect(child).toBeDefined(); expect(child.genes).toEqual(parent.genes);
    expect(child.generation).toBe(1); expect(child.lineage).toBe(parent.lineage);
    expect(parent.energy+child.energy).toBeLessThan(140);
    expect(child.energy).toBe(42);
  });
  it('keeps introduced organisms and their initial steering targets inside the world', () => {
    const world=createWorld({population:0});
    intervene(world,'seed',0,0);
    intervene(world,'seed',world.width,world.height);
    for(const o of world.organisms) {
      expect(o.targetX).toBe(o.x); expect(o.targetY).toBe(o.y);
      expect(o.targetX).toBeGreaterThanOrEqual(0); expect(o.targetX).toBeLessThanOrEqual(world.width);
      expect(o.targetY).toBeGreaterThanOrEqual(0); expect(o.targetY).toBeLessThanOrEqual(world.height);
      expect(o.movement).toBe(movementFor(o.genes,terrainAt(world,o.x,o.y)));
    }
  });
  it('keeps naturally born children and their steering targets inside world edges', () => {
    for(let seed=0;seed<12;seed++) {
      const world=createWorld({seed,population:1,settings:{mutation:0}}); world.foods=[];
      const parent=world.organisms[0]; parent.genes={...genes}; parent.age=30; parent.energy=140; parent.lastBirth=-30;
      parent.x=seed%2 ? 10 : world.width-10; parent.y=seed%2 ? 10 : world.height-10;
      parent.targetX=parent.x; parent.targetY=parent.y; parent.decisionAt=100;
      stepWorld(world,0.1);
      const child=world.organisms.find(o=>o.parentId===parent.id)!;
      expect(child).toBeDefined();
      expect(child.targetX).toBe(child.x); expect(child.targetY).toBe(child.y);
      expect(child.x).toBeGreaterThanOrEqual(0); expect(child.x).toBeLessThanOrEqual(world.width);
      expect(child.y).toBeGreaterThanOrEqual(0); expect(child.y).toBeLessThanOrEqual(world.height);
      expect(child.movement).toBe(movementFor(child.genes,terrainAt(world,child.x,child.y)));
    }
  });
  it('finite food is consumed and slowly regrows, without free energy', () => {
    const world=createWorld({population:1}); const organism=world.organisms[0];
    organism.genes={...genes}; organism.energy=40; organism.decisionAt=100; organism.targetX=organism.x; organism.targetY=organism.y;
    world.foods=[{id:1,x:organism.x,y:organism.y,energy:10,maxEnergy:28,aquatic:false}];
    stepWorld(world,0.1);
    expect(organism.energy).toBeGreaterThan(40); expect(world.foods[0].energy).toBeLessThan(10);
    world.organisms=[]; const remaining=world.foods[0].energy; stepWorld(world,1);
    expect(world.foods[0].energy).toBeGreaterThan(remaining); expect(world.foods[0].energy).toBeLessThan(remaining+2);
  });
  it('predation kills prey and nourishes a predator through real encounters', () => {
    const world=createWorld({population:2,settings:{predation:2}});
    world.foods=[];
    const [hunter,prey]=world.organisms;
    hunter.genes={...genes,diet:1,size:1,speed:1}; prey.genes={...genes,diet:0,size:0,speed:0,caution:0,wings:0};
    hunter.energy=40; prey.energy=40;
    hunter.x=prey.x=400; hunter.y=prey.y=400;
    hunter.targetX=prey.targetX=400; hunter.targetY=prey.targetY=400;
    hunter.decisionAt=prey.decisionAt=100;
    stepWorld(world,5);
    expect(world.predations).toBe(1); expect(world.deaths).toBe(1);
    expect(world.organisms).toHaveLength(1); expect(hunter.energy).toBeGreaterThan(40);
  });
  it('does not resurrect extinct lineages and permits explicit reintroduction', () => {
    const world=createWorld({population:1}); world.foods=[]; world.organisms[0].energy=0.001;
    stepWorld(world,200);
    expect(world.organisms).toHaveLength(0); expect(world.births).toBe(0);
    expect(world.events.some(e=>e.kind==='extinction')).toBe(true);
    intervene(world,'seed',400,400);
    expect(world.organisms).toHaveLength(8); expect(world.organisms.every(o=>o.parentId===null)).toBe(true);
  });
  it('updates paused organisms and plant habitats when the water level changes', () => {
    const world=createWorld({population:1,settings:{seaLevel:0.15}});
    const organism=world.organisms[0]; organism.genes={...genes};
    organism.x=800; organism.y=500; organism.movement='walking';
    world.foods=[{id:1,x:800,y:500,energy:10,maxEnergy:28,aquatic:false}];
    const before={time:world.time,tick:world.tick,rng:world.rng};
    updateSettings(world,{seaLevel:0.82});
    expect(terrainAt(world,800,500).habitat).toBe('water');
    expect(organism.movement).toBe('swimming');
    expect(world.foods[0].aquatic).toBe(true);
    expect(world.stats.swimming).toBe(1); expect(world.stats.walking).toBe(0);
    expect({time:world.time,tick:world.tick,rng:world.rng}).toEqual(before);
  });
  it('clamps controls, rejects invalid time, and bounds intervention resources', () => {
    const world=createWorld({population:220});
    updateSettings(world,{seaLevel:99,mutation:-1,fertility:Number.NaN,predation:99});
    expect(world.settings.seaLevel).toBe(0.82); expect(world.settings.mutation).toBe(0); expect(world.settings.predation).toBe(2);
    expect(Number.isFinite(world.settings.fertility)).toBe(true);
    expect(()=>stepWorld(world,-1)).toThrow(); expect(()=>stepWorld(world,Infinity)).toThrow();
    for(let i=0;i<80;i++) { intervene(world,'seed',0,0); intervene(world,'food',400,400); }
    expect(world.organisms.length).toBe(MAX_POPULATION); expect(world.foods.length).toBe(300); expect(world.events.length).toBeLessThanOrEqual(MAX_EVENTS);
  });
  it('produces more descendants from strong swimmers in an all-water comparison', () => {
    const strong=createWorld({seed:'swimming-selection',population:50,settings:{seaLevel:0.82,mutation:0,predation:0}});
    strong.foods=strong.foods.slice(0,65);
    const weak=structuredClone(strong);
    for(const world of [strong,weak]) for(const o of world.organisms) {
      o.genes={...genes,legs:0.1,wings:0.1,fins:world===strong ? 0.95 : 0.05};
      o.energy=75; o.x=(o.id%10)*145+60; o.y=Math.floor(o.id/10)*150+80;
    }
    stepWorld(strong,150); stepWorld(weak,150);
    expect(strong.births).toBeGreaterThan(weak.births);
    expect(strong.organisms.length).toBeGreaterThan(weak.organisms.length);
  });
  it('selects inherited swimming traits within a competing population', () => {
    const world=createWorld({seed:'mixed',population:60,settings:{seaLevel:0.82,predation:0,mutation:0}});
    world.foods=world.foods.slice(0,65);
    for(const o of world.organisms) {
      o.genes={...genes,legs:0.1,wings:0.1,fins:o.id%2 ? 0.95 : 0.05}; o.energy=75;
    }
    stepWorld(world,240);
    const strong=world.organisms.filter(o=>o.genes.fins>0.5);
    const weak=world.organisms.filter(o=>o.genes.fins<0.5);
    expect(strong.length).toBeGreaterThan(weak.length*2);
    expect(strong.some(o=>o.generation>1)).toBe(true);
  });
  it('resumes an exact saved state with the same future, including its random stream', () => {
    const world=createWorld({seed:'saved'}); stepWorld(world,17.35);
    const restored=JSON.parse(JSON.stringify(world));
    stepWorld(world,19.65); stepWorld(restored,19.65);
    expect(restored).toEqual(world);
  });
  it('bounds long history without losing the founder comparison', () => {
    const world=createWorld({population:0});
    const founders={...world.founders}; stepWorld(world,1900);
    expect(world.history).toHaveLength(MAX_HISTORY);
    expect(world.history[0].time).toBeGreaterThan(0);
    expect(world.founders).toEqual(founders);
  });
  it.each(['first-light','darwin','tidal'])('stays bounded and alive across generations for seed %s', seed => {
    const world=createWorld({seed});
    stepWorld(world,360);
    expect(world.births).toBeGreaterThan(20); expect(world.deaths).toBeGreaterThan(10);
    expect(world.maxGeneration).toBeGreaterThan(2); expect(world.organisms.length).toBeGreaterThan(5);
    expect(world.organisms.length).toBeLessThanOrEqual(MAX_POPULATION);
    expect(world.history.length).toBeLessThanOrEqual(MAX_HISTORY); expect(world.events.length).toBeLessThanOrEqual(MAX_EVENTS);
    expect(new Set(world.organisms.map(o=>o.id)).size).toBe(world.organisms.length);
    for(const o of world.organisms) {
      expect(Number.isFinite(o.energy+o.x+o.y+o.heading)).toBe(true);
      expect(o.x).toBeGreaterThanOrEqual(0); expect(o.x).toBeLessThanOrEqual(world.width);
      expect(o.y).toBeGreaterThanOrEqual(0); expect(o.y).toBeLessThanOrEqual(world.height);
      for(const key of GENE_KEYS) expect(o.genes[key]).toBeGreaterThanOrEqual(0);
      for(const key of GENE_KEYS) expect(o.genes[key]).toBeLessThanOrEqual(1);
    }
  });
});
