import { terrainAt, sensingRange, isPredatorGenes, type World, type Organism, type Terrain } from './sim';

const TAU = Math.PI * 2;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function localRandom(seed: number): () => number {
  let value = seed;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
function seedNumber(seed: string): number {
  let n = 2166136261;
  for (let i = 0; i < seed.length; i++) n = Math.imul(n ^ seed.charCodeAt(i), 16777619);
  return n >>> 0;
}
function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, rotation = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), rotation, 0, TAU); ctx.fillStyle = fill; ctx.fill();
}
function line(ctx: CanvasRenderingContext2D, points: number[], color: string, width = 1) {
  ctx.beginPath(); ctx.moveTo(points[0], points[1]);
  for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}

/** Draw the genome's visible morphology. The simulation owns every trait and movement mode. */
export function drawOrganism(ctx: CanvasRenderingContext2D, o: Organism, time: number, scale = 1, specimen = false) {
  const g = o.genes;
  const r = (6.5 + g.size * 9) * scale;
  const moving = o.behavior !== 'resting' && o.behavior !== 'hiding';
  const phase = time * (moving ? 9 + g.speed * 11 : 2) + o.id * 2.3;
  const hue = g.hue * 360;
  const predator = isPredatorGenes(g);
  const saturation = 40 - g.camouflage * 13;
  const body = `hsl(${hue},${saturation}%,${55 - g.camouflage * 11}%)`;
  const dark = `hsl(${hue},${saturation + 7}%,25%)`;
  const light = `hsl(${hue},${saturation + 2}%,78%)`;
  ctx.save(); ctx.rotate(specimen ? -.45 : o.heading);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  // The shadow rises away from airborne bodies, making the movement mode legible.
  ctx.save(); ctx.translate(o.movement === 'flying' ? r * .5 : r * .12, r * .22);
  ellipse(ctx, 0, 0, r * 1.42, r * .65, 'rgba(5,22,18,.24)'); ctx.restore();
  if (o.behavior === 'hiding' && !specimen) ctx.globalAlpha = .5 + (1 - g.camouflage) * .3;
  // Paired legs with a simple alternating gait. Their length comes directly from the genome.
  if (g.legs > .12) {
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      const stride = Math.sin(phase + i * 1.9 + side * 1.5) * (moving && o.movement === 'walking' ? .35 : .05);
      const x = (i - 1) * r * .65;
      const reach = r * (.5 + g.legs * 1.25);
      line(ctx, [x, side * r * .35, x - r * (.27 + stride), side * reach * .72, x - r * (.65 + stride), side * reach], dark, r * .15);
      line(ctx, [x, side * r * .35, x - r * (.27 + stride), side * reach * .72, x - r * (.65 + stride), side * reach], light, r * .065);
      ellipse(ctx, x - r * (.65 + stride), side * reach, r * .08, r * .08, light);
    }
  }
  // Fins and tail flex in water; every creature can carry mixed appendages.
  if (g.fins > .18) {
    const sway = Math.sin(phase * .65) * .2;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(-r * .2, 0);
      ctx.quadraticCurveTo(-r * .25, side * r * (1 + g.fins), -r * (1.2 + sway), side * r * (1.05 + g.fins * .35));
      ctx.quadraticCurveTo(-r * .75, side * r * .4, -r * 1.1, side * r * .12);
      ctx.fillStyle = `hsla(${hue + 18},45%,65%,.76)`; ctx.fill();
      line(ctx, [-r * .3, side * r * .3, -r * .95, side * r * (1 + g.fins * .35)], `hsla(${hue},40%,85%,.45)`, r * .05);
    }
    ctx.beginPath(); ctx.moveTo(-r, 0);
    ctx.quadraticCurveTo(-r * 1.8, r * sway, -r * (1.8 + g.fins), r * (.55 + sway));
    ctx.quadraticCurveTo(-r * 2.1, 0, -r * (1.8 + g.fins), -r * .55 + r * sway);
    ctx.closePath(); ctx.fillStyle = light; ctx.globalAlpha *= .75; ctx.fill(); ctx.globalAlpha /= .75;
  }
  if (g.wings > .27) {
    const flap = o.movement === 'flying' ? .7 + Math.sin(phase * 1.5) * .26 : .55;
    for (const side of [-1, 1]) {
      const length = r * (.6 + g.wings * 2.5) * flap;
      ctx.beginPath(); ctx.moveTo(r * .35, 0);
      ctx.bezierCurveTo(r * 1.25, side * length * .8, r * .1, side * length * 1.32, -r * .75, side * length);
      ctx.bezierCurveTo(-r * 1.3, side * length * .65, -r * .7, side * r * .3, -r * .3, 0);
      ctx.fillStyle = `hsla(${hue + 25},49%,81%,${o.movement === 'flying' ? .7 : .43})`; ctx.fill();
      ctx.strokeStyle = `hsla(${hue + 10},36%,91%,.55)`; ctx.lineWidth = r * .045; ctx.stroke();
      line(ctx, [r * .2, 0, -r * .4, side * length * .9], `hsla(${hue},28%,91%,.4)`, r * .035);
      line(ctx, [-r * .03, side * length * .3, r * .5, side * length * .7], `hsla(${hue},28%,91%,.3)`, r * .03);
    }
  }
  // Three body segments, pigment markings and a highlight give creatures a tactile silhouette.
  const bodyGradient = ctx.createLinearGradient(0, -r, 0, r);
  bodyGradient.addColorStop(0, light); bodyGradient.addColorStop(.32, body); bodyGradient.addColorStop(1, dark);
  ctx.beginPath(); ctx.ellipse(-r * .45, 0, r * 1.05, r * .63, 0, 0, TAU); ctx.fillStyle = bodyGradient; ctx.fill();
  ctx.strokeStyle = `hsla(${hue},28%,20%,.6)`; ctx.lineWidth = r * .06; ctx.stroke();
  for (let i = 0; i < 3; i++) {
    ctx.beginPath(); ctx.ellipse(-r * (.2 + i * .34), 0, r * .12, r * (.52 - i * .06), 0, -Math.PI / 2, Math.PI / 2);
    ctx.strokeStyle = `hsla(${hue},34%,25%,.28)`; ctx.lineWidth = r * .08; ctx.stroke();
  }
  if (g.camouflage > .35) for (let i = 0; i < 5; i++) {
    ellipse(ctx, r * (-.9 + (i % 3) * .4), r * (i % 2 ? .25 : -.25), r * .12, r * .08, `hsla(${hue + 26},26%,24%,.5)`);
  }
  ellipse(ctx, r * .38, 0, r * .64, r * .53, body);
  ellipse(ctx, r * .93, 0, r * .44, r * .45, light);
  for (const side of [-1, 1]) {
    ellipse(ctx, r * 1.04, side * r * .29, r * .2, r * .19, '#edf1cc');
    ellipse(ctx, r * 1.13, side * r * .3, r * .095, r * .115, predator ? '#733d2c' : '#182c24');
    ellipse(ctx, r * 1.15, side * r * .32, r * .025, r * .03, '#fffbe7');
    // Sensing antennae have visible genetic variation as well.
    line(ctx, [r * 1.12, side * r * .25, r * (1.55 + g.sense * .4), side * r * (.4 + g.sense * .35)], light, r * .055);
    if (predator) line(ctx, [r * 1.25, side * r * .16, r * 1.65, side * r * .22, r * 1.5, side * r * .06], '#e9c6a0', r * .09);
  }
  ellipse(ctx, -r * .4, -r * .23, r * .65, r * .1, '#ffffe21b', .1);
  ctx.restore();
}

interface Ripple { x: number; y: number; radius: number; phase: number }
interface TrailPoint { x: number; y: number; t: number }
export interface RenderOptions {
  selected: number | null; hover: number | null; follow: boolean;
  trails: boolean; senses: boolean; reducedMotion: boolean;
}

export class WorldRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  width = 1; height = 1;
  camera = { x: 800, y: 500, zoom: 1 };
  private fit = 1;
  private terrainCanvas = document.createElement('canvas');
  private terrainKey = '';
  private ripples: Ripple[] = [];
  private trail = new Map<number, TrailPoint[]>();
  private lastTrail = -1;
  private seenEvents = new Set<number>();
  private particles: { x: number; y: number; start: number; color: string }[] = [];
  private previousWorld: World | null = null;
  private dpr = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Moped needs a browser with Canvas 2D support.');
    this.ctx = ctx;
  }
  resize(world: World) {
    const rect = this.canvas.getBoundingClientRect();
    this.width = rect.width; this.height = rect.height;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
    this.fit = Math.min(this.width / world.width, this.height / world.height);
  }
  home(world: World) { this.camera = { x: world.width / 2, y: world.height / 2, zoom: 1 }; }
  fill(world: World) { this.home(world); this.camera.zoom = Math.max(this.width / world.width, this.height / world.height) / this.fit; }
  get scale() { return this.fit * this.camera.zoom; }
  zoomBy(factor: number, x = this.width / 2, y = this.height / 2) {
    const before = this.screenToWorld(x, y);
    this.camera.zoom = clamp(this.camera.zoom * factor, .7, 5);
    const after = this.screenToWorld(x, y);
    this.camera.x += before.x - after.x; this.camera.y += before.y - after.y;
  }
  pan(dx: number, dy: number) {
    this.camera.x = clamp(this.camera.x - dx / this.scale, -200, 1800);
    this.camera.y = clamp(this.camera.y - dy / this.scale, -150, 1150);
  }
  center(o: Organism) { this.camera.x = o.x; this.camera.y = o.y; }
  screenToWorld(x: number, y: number) { return { x: (x - this.width / 2) / this.scale + this.camera.x, y: (y - this.height / 2) / this.scale + this.camera.y }; }
  worldToScreen(x: number, y: number) { return { x: (x - this.camera.x) * this.scale + this.width / 2, y: (y - this.camera.y) * this.scale + this.height / 2 }; }
  pick(world: World, x: number, y: number): Organism | undefined {
    const point = this.screenToWorld(x, y);
    let nearest: Organism | undefined; let distance = 28 / this.scale;
    for (const o of world.organisms) {
      const d = Math.hypot(point.x - o.x, point.y - o.y);
      if (d < Math.max(20, distance) && (!nearest || d < distance)) { nearest = o; distance = d; }
    }
    return nearest;
  }
  private buildTerrain(world: World) {
    this.terrainCanvas.width = world.width; this.terrainCanvas.height = world.height;
    const ctx = this.terrainCanvas.getContext('2d')!;
    const random = localRandom(seedNumber(world.seed));
    const cell = 5;
    const small = document.createElement('canvas'); small.width = world.width / cell; small.height = world.height / cell;
    const sc = small.getContext('2d')!; const pixels = sc.createImageData(small.width, small.height);
    for (let y = 0; y < small.height; y++) for (let x = 0; x < small.width; x++) {
      const t = terrainAt(world, x * cell, y * cell);
      const depth = world.settings.seaLevel - t.elevation;
      const shore = clamp(1 - Math.abs(depth) * 36, 0, 1);
      let rgb: number[];
      if (t.habitat === 'water') {
        const deep = clamp(depth * 6, 0, 1);
        rgb = [mix(63, 24, deep), mix(118, 65, deep), mix(111, 75, deep)];
        rgb = rgb.map((v, i) => mix(v, [129, 160, 129][i], shore * .48));
      } else {
        const lush = clamp((t.moisture - .35) * 1.6, 0, 1);
        rgb = [mix(130, 48, lush), mix(143, 86, lush), mix(87, 62, lush)];
        if (t.habitat === 'highland') rgb = [143, 148, 105];
        rgb = rgb.map((v, i) => mix(v, [190, 181, 132][i], shore * .85));
      }
      const texture = (random() - .5) * 6 + Math.sin(x * .18 + y * .05) * 1.5;
      const index = (y * small.width + x) * 4;
      for (let c = 0; c < 3; c++) pixels.data[index + c] = rgb[c] + texture;
      pixels.data[index + 3] = 255;
    }
    sc.putImageData(pixels, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(small, 0, 0, world.width, world.height);
    // Fine contour lines are computed from elevation, so flooding changes the shoreline itself.
    for (let y = 10; y < world.height - 10; y += 10) for (let x = 10; x < world.width - 10; x += 10) {
      const t = terrainAt(world, x, y);
      const band = (t.elevation - world.settings.seaLevel) * 75;
      if (t.habitat === 'water' && band > -4 && Math.abs(band - Math.round(band)) < .08) {
        ellipse(ctx, x, y, 4, 1, '#bed8b11f', Math.sin(y * .01));
      }
    }
    this.ripples = [];
    for (let i = 0; i < 3400; i++) {
      const x = random() * world.width, y = random() * world.height;
      const t = terrainAt(world, x, y);
      if (t.habitat === 'water') {
        if (i % 15 === 0) this.ripples.push({ x, y, radius: 8 + random() * 30, phase: random() * TAU });
        if (world.settings.seaLevel - t.elevation < .035 && i % 2 === 0) {
          for (let k = 0; k < 4; k++) line(ctx, [x + k * 3, y, x + k * 3 - 3, y - 9 - random() * 9], '#899a6465', 1.3);
        }
        continue;
      }
      if (t.habitat === 'forest' && i % 3 === 0) {
        const r = 7 + random() * 14;
        ellipse(ctx, x + 5, y + 5, r * 1.3, r * .8, '#172e2445');
        for (let k = 0; k < 4; k++) {
          const ox = (random() - .5) * r, oy = (random() - .5) * r;
          const shade = 29 + random() * 9;
          ellipse(ctx, x + ox, y + oy, r * (.5 + random() * .3), r * .6, `hsl(${100 + random() * 28},24%,${shade}%)`, random() * 2);
          ellipse(ctx, x + ox - 2, y + oy - 2, r * .4, r * .2, '#bfce7c13', -.5);
        }
      } else if (t.habitat === 'highland' && i % 5 === 0) {
        const r = 4 + random() * 10;
        ellipse(ctx, x + 2, y + 3, r * 1.2, r * .65, '#3b493c3a', -.3);
        ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x - r * .55, y - r * .65); ctx.lineTo(x + r * .6, y - r * .55); ctx.lineTo(x + r, y + r * .3); ctx.lineTo(x, y + r * .5); ctx.closePath();
        ctx.fillStyle = '#afb18c'; ctx.fill(); line(ctx, [x - r, y, x, y - r * .2, x + r * .6, y - r * .55], '#d8d4ac77', 1);
      } else {
        const shade = random() > .5 ? '#d5d6a22c' : '#294c2c35';
        for (let k = 0; k < 3; k++) line(ctx, [x + k * 3, y, x + k * 3 + (k - 1) * 2, y - 3 - random() * 5], shade, 1);
        if (i % 19 === 0) for (let k = 0; k < 3; k++) ellipse(ctx, x + random() * 9, y + random() * 7, 1.4, 1.2, ['#dbcf87', '#d3d8b1', '#cda2a4'][i % 3]);
      }
    }
    // A low contrast survey grid makes scale and movement readable without boxing in nature.
    ctx.strokeStyle = '#edffd908'; ctx.lineWidth = 1;
    for (let x = 0; x < world.width; x += 100) line(ctx, [x, 0, x, world.height], '#edffd907');
    for (let y = 0; y < world.height; y += 100) line(ctx, [0, y, world.width, y], '#edffd907');
    this.terrainKey = `${world.seed}:${world.preset}:${world.settings.seaLevel}`;
  }
  draw(world: World, clock: number, options: RenderOptions) {
    if (this.previousWorld !== world) {
      this.previousWorld = world; this.terrainKey = ''; this.trail.clear(); this.seenEvents.clear(); this.particles = []; this.lastTrail = -1;
      for (const event of world.events) this.seenEvents.add(event.id);
    }
    if (this.terrainKey !== `${world.seed}:${world.preset}:${world.settings.seaLevel}`) this.buildTerrain(world);
    const selected = world.organisms.find(o => o.id === options.selected);
    if (options.follow && selected) { this.camera.x = mix(this.camera.x, selected.x, .09); this.camera.y = mix(this.camera.y, selected.y, .09); }
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); ctx.clearRect(0, 0, this.width, this.height);
    ctx.fillStyle = '#203d35'; ctx.fillRect(0, 0, this.width, this.height);
    ctx.save(); ctx.translate(this.width / 2, this.height / 2); ctx.scale(this.scale, this.scale); ctx.translate(-this.camera.x, -this.camera.y);
    ctx.drawImage(this.terrainCanvas, 0, 0);
    const time = options.reducedMotion ? world.time : clock;
    for (const ripple of this.ripples) {
      const pulse = (Math.sin(time * .65 + ripple.phase) + 1) * .5;
      ctx.beginPath(); ctx.ellipse(ripple.x + Math.sin(time * .2 + ripple.phase) * 2, ripple.y, ripple.radius * (.7 + pulse * .3), 1.8, -.07, 0, Math.PI);
      ctx.strokeStyle = `rgba(192,219,193,${.06 + pulse * .09})`; ctx.lineWidth = .9; ctx.stroke();
    }
    for (const food of world.foods) {
      if (food.energy < food.maxEnergy * .08) continue;
      const growth = Math.sqrt(food.energy / food.maxEnergy);
      if (food.aquatic) {
        ellipse(ctx, food.x, food.y, 3.3 * growth, 2.7 * growth, '#a3bf7155');
        ellipse(ctx, food.x - .5, food.y - .5, 2.5 * growth, 2 * growth, '#aec77a');
        line(ctx, [food.x, food.y, food.x + 2 * growth, food.y - 2 * growth], '#456d4d', .7);
      } else {
        ellipse(ctx, food.x + 1, food.y + 1, 4.5 * growth, 2 * growth, '#2f542b55');
        for (let j = 0; j < 3; j++) {
          const a = j * 2.1 + food.id;
          line(ctx, [food.x, food.y, food.x + Math.cos(a) * 3 * growth, food.y + Math.sin(a) * 4 * growth], '#78934c', 1.2);
          ellipse(ctx, food.x + Math.cos(a) * 3 * growth, food.y + Math.sin(a) * 4 * growth, 1.8 * growth, 2.3 * growth, j === 1 ? '#ddd68a' : '#a5bd70', a);
        }
      }
    }
    if (options.trails) {
      if (world.time - this.lastTrail > .35) {
        const live = new Set(world.organisms.map(o => o.id));
        for (const id of this.trail.keys()) if (!live.has(id)) this.trail.delete(id);
        for (const o of world.organisms) {
          const points = this.trail.get(o.id) ?? []; points.push({ x: o.x, y: o.y, t: world.time });
          while (points.length > 26) points.shift(); this.trail.set(o.id, points);
        }
        this.lastTrail = world.time;
      }
      for (const o of world.organisms) {
        const points = this.trail.get(o.id); if (!points || points.length < 2) continue;
        ctx.beginPath(); ctx.moveTo(points[0].x, points[0].y);
        for (const p of points) ctx.lineTo(p.x, p.y);
        ctx.strokeStyle = `hsla(${o.genes.hue * 360},55%,76%,${o.id === options.selected ? .5 : .16})`; ctx.lineWidth = o.id === options.selected ? 1.8 : .8; ctx.stroke();
      }
    } else this.trail.clear();
    if (options.senses && selected) {
      ctx.beginPath(); ctx.arc(selected.x, selected.y, sensingRange(selected.genes), 0, TAU); ctx.fillStyle = '#d2e9a50a'; ctx.fill();
      ctx.setLineDash([3, 6]); ctx.strokeStyle = '#d2e9a54a'; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
    }
    for (const mode of ['ground', 'air']) for (const o of world.organisms) {
      if ((o.movement === 'flying') !== (mode === 'air')) continue;
      const isSelected = o.id === options.selected;
      if (o.id === options.hover && !isSelected) { ctx.beginPath(); ctx.arc(o.x, o.y, 27, 0, TAU); ctx.strokeStyle = '#eff8ce80'; ctx.lineWidth = 1 / this.scale; ctx.stroke(); }
      ctx.save(); ctx.translate(o.x, o.y); drawOrganism(ctx, o, world.time, 1.15); ctx.restore();
      if (isSelected) {
        ctx.beginPath(); ctx.arc(o.x, o.y, 28 + o.genes.size * 10, 0, TAU); ctx.strokeStyle = '#e2edb5ac'; ctx.lineWidth = 1 / this.scale; ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2; const r = 28 + o.genes.size * 10;
          line(ctx, [o.x + Math.cos(a) * r, o.y + Math.sin(a) * r, o.x + Math.cos(a) * (r + 4), o.y + Math.sin(a) * (r + 4)], '#e4edbd', 1.4 / this.scale);
        }
      }
    }
    // New life and interventions leave brief, subtle rings; event IDs prevent replay on pause.
    for (const event of world.events) if (!this.seenEvents.has(event.id)) {
      this.seenEvents.add(event.id);
      if (event.x !== undefined && event.y !== undefined && (event.kind === 'birth' || event.kind === 'intervention')) this.particles.push({ x: event.x, y: event.y, start: clock, color: event.kind === 'birth' ? '215,235,166' : '244,204,144' });
    }
    if (this.seenEvents.size > 300) this.seenEvents = new Set(world.events.map(e => e.id));
    this.particles = this.particles.filter(p => clock - p.start < 2);
    if (!options.reducedMotion) for (const p of this.particles) {
      const age = clock - p.start; ctx.beginPath(); ctx.arc(p.x, p.y, 7 + age * 20, 0, TAU); ctx.strokeStyle = `rgba(${p.color},${(1 - age / 2) * .5})`; ctx.lineWidth = 1.3; ctx.stroke();
    }
    ctx.restore();
    // Gentle edge shading keeps the environment luminous and the overlaid controls legible.
    const vignette = ctx.createRadialGradient(this.width * .5, this.height * .5, this.width * .2, this.width * .5, this.height * .5, this.width * .72);
    vignette.addColorStop(0, 'transparent'); vignette.addColorStop(1, '#071d1b70'); ctx.fillStyle = vignette; ctx.fillRect(0, 0, this.width, this.height);
    const shade = ctx.createLinearGradient(0, 0, 0, 150); shade.addColorStop(0, '#0b251b9c'); shade.addColorStop(1, 'transparent'); ctx.fillStyle = shade; ctx.fillRect(0, 0, this.width, 150);
    if (selected) {
      const p = this.worldToScreen(selected.x, selected.y); const label = `${selected.name} · G${selected.generation}`;
      ctx.font = '10px "Avenir Next", sans-serif'; const w = ctx.measureText(label).width + 18;
      const x = clamp(p.x - w / 2, 10, this.width - w - 10), y = p.y + (34 + selected.genes.size * 10) * this.scale;
      if (y > 120 && y < this.height - 90 && p.x > 0 && p.x < this.width) {
        ctx.beginPath(); ctx.roundRect(x, y, w, 23, 5); ctx.fillStyle = '#14291ee8'; ctx.fill(); ctx.strokeStyle = '#d6e6ad4a'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#e4eccb'; ctx.fillText(label, x + 9, y + 15);
      }
    }
  }
}

export function drawSpecimen(canvas: HTMLCanvasElement, organism: Organism | undefined, time: number) {
  const ctx = canvas.getContext('2d'); if (!ctx) return;
  const rect = canvas.getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) { canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, rect.width, rect.height);
  if (!organism) return;
  ctx.translate(rect.width / 2, rect.height / 2 + 3); drawOrganism(ctx, organism, time, Math.min(2.35, rect.height / 64), true);
}

export function habitatName(terrain: Terrain): string {
  return { water: 'open water', meadow: 'meadow', forest: 'forest cover', highland: 'rocky highland' }[terrain.habitat];
}
