import './style.css';
import { createWorld, stepWorld, terrainAt, intervene, updateSettings, isPredatorGenes, PRESETS, GENE_KEYS, type World, type Preset, type GeneKey, type Intervention, type Settings, type Organism } from './sim';
import { WorldRenderer, drawSpecimen, habitatName } from './renderer';
import { icon } from './icons';
import { saveSnapshot, loadSnapshot, hasSnapshot, type Goal } from './storage';

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing interface element: ${selector}`);
  return element;
};
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
const percent = (value: number) => Math.round(value * 100);
const day = (time: number) => Math.floor(time / 10) + 1;
const geneNames: Record<GeneKey, string> = { legs: 'Legs', fins: 'Fins', wings: 'Wings', size: 'Body size', speed: 'Speed', sense: 'Sensing', camouflage: 'Camouflage', hue: 'Pigment', diet: 'Carnivory', caution: 'Caution', fertility: 'Fertility' };
const geneColors: Partial<Record<GeneKey, string>> = { legs: '#c5d99a', fins: '#94c9c2', wings: '#d1b9d9', camouflage: '#8caf83', speed: '#dcc18e', sense: '#c8c69d', diet: '#daa18b' };
const visibleGenes: GeneKey[] = ['legs', 'fins', 'wings', 'camouflage', 'speed', 'sense', 'diet'];
const goals: Record<Goal, { title: string; description: string; progress: (w: World) => number; detail: (w: World) => string }> = {
  generations: { title: 'A lineage that lasts', description: 'See a lineage reach generation 10. Each generation is an actual parent-to-offspring step.', progress: w => w.maxGeneration / 10, detail: w => `Generation ${w.maxGeneration} of 10` },
  swimmers: { title: 'Life takes to water', description: 'See at least half the population swimming, with 20 or more creatures alive.', progress: w => Math.min(w.stats.population / 20, w.stats.swimming / Math.max(1, w.stats.population) / .5), detail: w => `${w.stats.swimming} swimming · ${w.stats.population} alive` },
  flight: { title: 'A sky full of wings', description: 'After three generations, see at least half the population flying, with 20 or more creatures alive.', progress: w => Math.min(w.maxGeneration / 3, w.stats.population / 20, w.stats.flying / Math.max(1, w.stats.population) / .5), detail: w => `${w.stats.flying} flying · ${w.stats.population} alive · G${w.maxGeneration}` },
  camouflage: { title: 'The art of disappearing', description: 'Watch average camouflage reach 65%. Changing the environment may favor different survivors.', progress: w => w.stats.population > 0 ? w.stats.meanGenes.camouflage / .65 : 0, detail: w => `${percent(w.stats.meanGenes.camouflage)}% average · target 65%` },
  observe: { title: 'Let life surprise you', description: 'There is no destination. Follow a creature, watch its descendants, and see what persists.', progress: () => 0, detail: w => `${w.births.toLocaleString()} births so far` },
};

let world = createWorld({ seed: 'first-light', preset: 'shore' });
function firstSpecimen(w: World): number | null {
  const candidates = w.organisms.filter(o => !isPredatorGenes(o.genes) && o.genes.legs > .6);
  candidates.sort((a, b) => Math.hypot(a.x - w.width / 2, a.y - w.height / 2) - Math.hypot(b.x - w.width / 2, b.y - w.height / 2));
  return candidates[0]?.id ?? w.organisms[0]?.id ?? null;
}
let selectedId: number | null = firstSpecimen(world);
let hoverId: number | null = null;
let follow = false;
let paused = false;
let speed = 1;
let tool: 'inspect' | Intervention = 'inspect';
let tab: 'organism' | 'population' = 'organism';
let goal: Goal = 'generations';
let goalCompleted = false;
let presetChoice: Preset = 'shore';
let trails = true;
let senses = false;
let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let deadSpecimen: Organism | undefined;
let selectedRevision = '';
let lastEventIds = '';
let toastTimer: ReturnType<typeof setTimeout>;
let interventionCount = 0;

$('#app').innerHTML = `
<div class="app-shell">
  <header class="app-header">
    <a class="brand" href="./" aria-label="Moped home" style="text-decoration:none;color:inherit"><span class="brand-mark">${icon('leaf', 34)}</span><span class="wordmark">moped</span></a>
    <span class="brand-tagline">A little world, becoming.</span>
    <div class="header-spacer"></div>
    <div class="header-status"><span class="live-dot" id="live-dot"></span><span id="live-status">Life is unfolding</span></div>
    <div class="header-actions">
      <button class="button" id="new-world">${icon('plus', 15)} New world</button>
      <button class="icon-button" id="field-guide" title="Field guide (H)" aria-label="Open field guide">${icon('help', 20)}</button>
      <button class="icon-button" id="fullscreen" title="Fullscreen" aria-label="Enter fullscreen">${icon('expand', 18)}</button>
    </div>
  </header>
  <main class="main-layout">
    <section class="world-panel" aria-label="Living ecosystem">
      <canvas class="world-canvas" id="world-canvas" tabindex="0" aria-label="Evolution world. Drag to explore, scroll to zoom, click a creature to inspect it. Use the specimen selector in the inspector for keyboard access."></canvas>
      <div class="scene-top"><div class="scene-heading"><span class="eyebrow"><span class="live-dot"></span> Evolution, in the wild</span><h1 id="world-title">The living shore</h1><p id="world-subtitle">Meadow meets water. Life finds its own way.</p></div><div class="scene-badges"><button class="chip" id="seed-chip" title="Open world setup">${icon('dna', 13)}<span id="seed-label">first-light</span></button><span class="chip weather-chip">${icon('sun', 13)}<span id="day-label">Day 1</span></span></div></div>
      <div class="mobile-tabs"><button id="mobile-inspector" aria-label="Toggle creature inspector" aria-expanded="false">${icon('dna', 16)} Inspect</button></div>
      <nav class="tool-rail" aria-label="World tools">
        ${toolButton('inspect', 'cursor', 'Inspect a creature', '1')}
        ${toolButton('food', 'food', 'Plant food', '2')}
        ${toolButton('seed', 'sprout', 'Introduce grazers', '3')}
        ${toolButton('predator', 'predator', 'Introduce a predator', '4')}
        <div class="tool-separator"></div>
        ${toolButton('meteor', 'meteor', 'Meteor strike', '5')}
        <div class="tool-separator"></div>
        <button class="tool-button" id="environment-toggle" aria-label="Environment controls" aria-expanded="false">${icon('tune', 20)}<span class="tooltip">Shape the environment <kbd>E</kbd></span></button>
      </nav>
      <section class="controls-panel" id="environment-panel" aria-label="Environment controls" hidden>
        <div class="panel-title"><h2>Shape the pressures.</h2><button class="icon-button" id="environment-close" aria-label="Close environment controls">${icon('close', 15)}</button></div>
        <p class="body-copy">Change the world. Let life find the answer.</p>
        ${slider('seaLevel', 'Water level', 15, 80, 1, 'Higher water floods lowland food and habitat.')}
        ${slider('fertility', 'Food abundance', 20, 200, 5, 'How quickly edible plants grow back.')}
        ${slider('predation', 'Predation pressure', 0, 200, 5, 'How lethal predator encounters are.')}
        ${slider('mutation', 'Mutation rate', 0, 30, 1, 'Chance each gene mutates in a new offspring.')}
        <label class="toggle-row">Movement trails <input id="trails-toggle" type="checkbox" checked /></label>
        <label class="toggle-row">Show sensing radius <input id="senses-toggle" aria-describedby="sensing-help" type="checkbox" /></label>
        <p class="slider-help" id="sensing-help">Grazers: food search radius. Predators: maximum prey detection before camouflage and hiding.</p>
        <p class="panel-footnote">These change selection pressures, never the genes of living creatures. No adaptation is guaranteed.</p>
      </section>
      <div class="world-hint" id="world-hint" role="status"></div>
      <div class="map-legend"><span class="legend-item"><i class="legend-dot grazer"></i> Grazers</span><span class="legend-item"><i class="legend-dot predator"></i> Predators</span><span class="legend-item"><i class="legend-dot food"></i> Food</span></div>
      <div class="view-controls"><button class="icon-button" id="zoom-in" title="Zoom in (+)" aria-label="Zoom in">${icon('plus', 15)}</button><button class="icon-button" id="zoom-out" title="Zoom out (−)" aria-label="Zoom out">${icon('minus', 15)}</button><button class="icon-button" id="home-view" title="See whole world (0)" aria-label="Fit world in view">${icon('expand', 14)}</button></div>
      <div class="extinction-card" id="extinction-card" hidden><span class="eyebrow" style="justify-content:center">An ecosystem falls quiet</span><h2 style="margin-top:13px">A world without life.</h2><p>Every lineage has ended. Extinction is part of this model, too. Plant new founders or begin another experiment.</p><button class="button primary" id="extinction-reseed">${icon('sprout', 16)} Introduce new life</button></div>
      <div class="world-bottom"><div class="world-stats"><div class="world-stat"><span class="value" id="population-value">84</span><span class="label">Organisms</span></div><div class="world-stat"><span class="value" id="generation-value">0</span><span class="label">Generation</span></div><div class="world-stat"><span class="value" id="lineages-value">84</span><span class="label">Lineages</span></div></div>
        <div class="time-controls" aria-label="Time controls"><button class="pause-button" id="pause" aria-label="Pause simulation" title="Pause (Space)">${icon('pause', 16)}</button>${[1, 4, 12, 24].map(n => `<button class="speed-button ${n === 1 ? 'active' : ''}" data-speed="${n}" aria-label="${n} times speed" aria-pressed="${n === 1}">${n}×</button>`).join('')}<div class="time-divider"></div><button class="icon-button" id="step" aria-label="Advance one second" title="Advance one second while paused" disabled>${icon('arrow', 15)}</button></div>
      </div>
    </section>
    <aside class="sidebar" id="sidebar" aria-label="Ecosystem inspector">
      <div class="sidebar-tabs" role="tablist" aria-label="Inspector view"><button class="sidebar-tab active" id="organism-tab" role="tab" aria-selected="true" aria-controls="organism-panel">${icon('dna', 15)} Organism</button><button class="sidebar-tab" id="population-tab" role="tab" aria-selected="false" aria-controls="population-panel">${icon('chart', 15)} Population</button></div>
      <div id="organism-panel" role="tabpanel" aria-labelledby="organism-tab">
        <div class="empty-inspector" id="empty-inspector" hidden>${icon('dna', 30)}<h2>No living specimen</h2><p>This saved world is quiet. Introduce new founders, or start a new world, to inspect a living organism.</p></div>
        <div class="inspector" id="inspector-content"><div class="section-top"><span class="section-label">Under the lens</span><span class="status-badge" id="organism-kind">Grazer</span></div><h2 class="organism-name" id="organism-name">A new beginning</h2><p class="organism-subtitle" id="organism-subtitle">Founder · generation 0</p><div class="specimen-stage"><span class="specimen-id" id="specimen-id">SPECIMEN 001</span><canvas class="specimen-canvas" id="specimen-canvas" aria-label="Enlarged view of selected organism"></canvas><span class="specimen-scale">PHENOTYPE</span></div>
          <div class="organism-quickstats"><div class="quickstat"><strong id="organism-age">0</strong><span>Days alive</span></div><div class="quickstat"><strong id="organism-children">0</strong><span>Offspring</span></div><div class="quickstat"><strong id="organism-generation">0</strong><span>Generation</span></div></div>
          <div class="energy-label"><span>Energy reserves</span><span id="energy-value">100%</span></div><div class="energy-meter" role="meter" aria-label="Energy reserves" aria-valuemin="0" aria-valuemax="100" id="energy-meter"><div class="energy-fill" id="energy-fill"></div></div>
          <p class="behavior-line" id="behavior-line"></p><div class="inspector-actions"><button class="button small" id="follow" aria-pressed="false">${icon('target', 13)} Follow</button><button class="button small" id="next-creature">${icon('arrow', 13)} Next creature</button></div>
          <label class="sr-only" for="creature-select">Select organism</label><select id="creature-select" class="select-input" style="margin-top:9px;font-size:10px;padding:7px" aria-label="Select organism"></select>
          <p class="ancestry-line" id="ancestry-line"></p>
        </div>
        <section class="gene-section" id="organism-genes"><div class="gene-header"><span class="section-label">Inherited traits</span><span>0 — 100</span></div>${visibleGenes.map(key => `<div class="gene-row" title="${geneNames[key]}: genetic investment, not a level or earned upgrade"><span>${geneNames[key]}</span><div class="gene-track"><div class="gene-fill" id="gene-${key}" style="background:${geneColors[key] ?? '#c6dfa0'}"></div><i class="gene-baseline" id="baseline-${key}" title="Founding population average"></i></div><span class="gene-value" id="value-${key}">0</span></div>`).join('')}<p class="gene-footnote">Ticks mark the founding population’s average.<br>More investment brings benefits and costs.</p><button class="button small ghost" id="all-genes" style="padding-left:0;margin-top:6px">${icon('dna', 12)} View full genome</button></section>
      </div>
      <div id="population-panel" role="tabpanel" aria-labelledby="population-tab" hidden><section class="trend-section"><span class="section-label">The bigger picture</span><h2>Life, finding a way.</h2><p class="body-copy">Every line is a population. Every change has a story.</p><div class="chart-wrap"><canvas id="population-chart" aria-label="Population history: grazers and predators"></canvas></div><div class="chart-key"><span><i class="legend-dot grazer"></i> Grazers</span><span><i class="legend-dot predator"></i> Predators</span><span id="chart-duration">Since day 1</span></div><div class="metric-grid"><div class="metric"><strong id="births-value">0</strong><span>Births</span></div><div class="metric"><strong id="deaths-value">0</strong><span>Deaths</span></div><div class="metric"><strong id="diversity-value">0</strong><span>Gene diversity</span></div><div class="metric"><strong id="predations-value">0</strong><span>Successful hunts</span></div></div><span class="section-label">Moving through the world</span><div class="movement-strip"><span>${icon('walk', 14)}<b id="walking-value">0</b></span><span>${icon('water', 14)}<b id="swimming-value">0</b></span><span>${icon('wing', 14)}<b id="flying-value">0</b></span></div><span class="section-label">Change since founders</span>${(['legs', 'fins', 'wings', 'camouflage'] as GeneKey[]).map(key => `<div class="adaptation-row"><span>${geneNames[key]}</span><b id="trend-${key}">—</b></div>`).join('')}<p class="gene-footnote">Population means, in percentage points. Selection, drift, mutation and introduced founders can all move these values.</p><div class="goal-card" id="goal-card"><h3 id="goal-title"></h3><p id="goal-description"></p><div class="goal-progress"><span id="goal-fill"></span></div><small id="goal-detail"></small></div></section></div>
      <section class="feed-section"><div class="section-top"><span class="section-label">Field notes</span><span class="status-badge">LIVE</span></div><div class="event-list" id="event-list"></div></section>
    </aside>
  </main>
  <footer class="app-footer"><div class="footer-left"><span>HEREDITY · VARIATION · SELECTION</span><span class="keyboard-hint"><kbd>Space</kbd> pause <kbd>Scroll</kbd> zoom <kbd>Drag</kbd> explore</span></div><div class="footer-right"><span id="save-status">Your own little ecosystem</span><button id="save-world">${icon('save', 11)} Save</button><button id="load-world" disabled>${icon('load', 11)} Restore</button></div></footer>
</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<dialog id="new-dialog" aria-labelledby="new-title"><div class="dialog-inner"><div class="dialog-heading"><div><span class="eyebrow">A new beginning</span><h2 id="new-title">What will life become?</h2></div><button class="icon-button" data-close="new-dialog" aria-label="Close world setup">${icon('close', 20)}</button></div><p class="dialog-intro">Choose the starting conditions. Introduce a little variation. Then give evolution room to surprise you.</p><div class="presets" role="group" aria-label="Starting habitat">${(Object.keys(PRESETS) as Preset[]).map(p => `<button class="preset-card ${p === 'shore' ? 'active' : ''}" data-preset="${p}" aria-pressed="${p === 'shore'}"><div class="preset-art ${p}">${icon(p === 'shore' ? 'sun' : p === 'wetland' ? 'water' : 'leaf', 22)}</div><div class="preset-description"><strong>${PRESETS[p].name}</strong><span>${PRESETS[p].description}</span></div></button>`).join('')}</div><div class="form-grid"><div class="form-field"><label for="world-seed">World seed · the same seed makes the same beginning</label><input class="text-input" id="world-seed" maxlength="64" value="first-light" spellcheck="false" /></div><div class="form-field"><label for="world-goal">Something to watch for</label><select class="select-input" id="world-goal">${Object.entries(goals).map(([key, value]) => `<option value="${key}">${value.title}</option>`).join('')}</select></div></div><div class="dialog-bottom"><p>Goals are invitations, not instructions to evolution. Save your current world before replacing it.</p><button class="button primary" id="begin-world">Let there be life ${icon('arrow', 16)}</button></div></div></dialog>
<dialog id="guide-dialog" aria-labelledby="guide-title"><div class="dialog-inner"><div class="dialog-heading"><div><span class="eyebrow">The field guide</span><h2 id="guide-title">Small lives. Real inheritance.</h2></div><button class="icon-button" data-close="guide-dialog" aria-label="Close field guide">${icon('close', 20)}</button></div><p class="dialog-intro">Moped is a tiny artificial-life ecosystem. There is no best creature, no upgrade tree, and no predetermined ending. Here is what makes it tick.</p><div class="guide-grid"><article class="guide-entry"><h3>${icon('dna', 19)} A genome in every creature</h3><p>Eleven heritable genes shape appendages, size, speed, senses, pigment, diet, caution and reproduction. Creatures reproduce by asexual budding: offspring inherit a parent’s genes with a small, random chance of mutation. Generation means lineage depth.</p></article><article class="guide-entry"><h3>${icon('leaf', 19)} Survival writes the next chapter</h3><p>Food supplies energy. Moving, maintaining a body and producing offspring spend it. Hunger, age and predators end lives. Creatures that survive and reproduce leave more of their genes in the world. Nothing awards them better traits.</p></article><article class="guide-entry"><h3>${icon('water', 19)} Every body is a compromise</h3><p>Legs help on land; fins help in water. Enough wings can sustain flight, at an energy cost. Large bodies and better senses have costs too. Anatomy is drawn from the genes, so descendants can look and move differently.</p></article><article class="guide-entry"><h3>${icon('eye', 19)} Sometimes, surviving means hiding</h3><p>Camouflage works with pigment and habitat cover to reduce how far predators can detect prey. Cautious creatures can hide or flee; predators hunt and consume prey. The world can lose whole lineages, and extinction is possible.</p></article><article class="guide-entry"><h3>${icon('tune', 19)} You set the pressures</h3><p>Flood lowlands, change food growth, adjust predation or mutation. Use the tools to plant food, introduce creatures, or strike a patch of the world with a meteor. Interventions change ecology, not existing genomes.</p></article><article class="guide-entry"><h3>${icon('chart', 19)} Look beyond one lifetime</h3><p>Try 12× speed and the Population tab. Watch generations and inherited traits, then inspect a descendant. Trends reflect selection, chance and introduced founders. Ten simulation seconds make one displayed day; a day is a convenient clock, not a biological claim.</p></article></div><div class="guide-note"><strong>Real genetic mechanics, a simplified world.</strong> This is an individual-based evolutionary model, not a biology research simulator. Movement uses genetic speed and energy rules; walking gaits and wingbeats are illustrations, not evolved joint physics. Founders already contain varied legs, fins and wings. Evolution changes that variation—it does not invent arbitrary new body plans. A population ceiling keeps the world responsive.</div><div class="keyboard-guide"><span><kbd>Space</kbd> Pause</span><span><kbd>1–5</kbd> Tools</span><span><kbd>E</kbd> Environment</span><span><kbd>F</kbd> Follow</span><span><kbd>+</kbd><kbd>−</kbd> Zoom</span><span><kbd>0</kbd> Whole world</span><span><kbd>H</kbd> Guide</span></div><div class="dialog-bottom"><p>Saved worlds stay in this browser. Nothing is sent to a server.</p><button class="button primary" data-close="guide-dialog">Back to the wild ${icon('arrow', 16)}</button></div></div></dialog>
<dialog id="genome-dialog" aria-labelledby="genome-title"><div class="dialog-inner"><div class="dialog-heading"><div><span class="eyebrow">The complete genome</span><h2 id="genome-title">Eleven small instructions.</h2></div><button class="icon-button" data-close="genome-dialog" aria-label="Close genome">${icon('close', 20)}</button></div><p class="dialog-intro" id="genome-summary"></p><div id="full-genome" style="margin-top:24px"></div><div class="guide-note">Each bar is a heritable value, from 0 to 1. Mutation changes some values at birth. A living organism’s genes stay fixed; environmental change affects which creatures survive and reproduce.</div></div></dialog>
`;

function toolButton(value: string, symbol: string, title: string, shortcut: string) { return `<button class="tool-button ${value === 'inspect' ? 'active' : ''}" data-tool="${value}" aria-label="${title}" aria-pressed="${value === 'inspect'}">${icon(symbol, 21)}<span class="tooltip">${title} <kbd>${shortcut}</kbd></span></button>`; }
function slider(key: keyof Settings, title: string, min: number, max: number, step: number, help: string) { return `<div class="slider-control"><label class="slider-label" for="setting-${key}"><span>${title}</span><output id="output-${key}"></output></label><input type="range" id="setting-${key}" data-setting="${key}" min="${min}" max="${max}" step="${step}" aria-describedby="help-${key}" /><p class="slider-help" id="help-${key}">${help}</p></div>`; }

const canvas = $<HTMLCanvasElement>('#world-canvas');
const renderer = new WorldRenderer(canvas);
renderer.resize(world);
renderer.fill(world);
const specimenCanvas = $<HTMLCanvasElement>('#specimen-canvas');
const chartCanvas = $<HTMLCanvasElement>('#population-chart');
const newDialog = $<HTMLDialogElement>('#new-dialog');
const guideDialog = $<HTMLDialogElement>('#guide-dialog');
const genomeDialog = $<HTMLDialogElement>('#genome-dialog');

function toast(message: string) {
  clearTimeout(toastTimer); $('#toast').textContent = message; $('#toast').classList.add('visible');
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 4200);
}
function setPaused(value: boolean) {
  paused = value; $('#pause').innerHTML = icon(paused ? 'play' : 'pause', 16);
  $('#pause').setAttribute('aria-label', paused ? 'Resume simulation' : 'Pause simulation');
  $('#pause').title = `${paused ? 'Resume' : 'Pause'} (Space)`;
  $<HTMLButtonElement>('#step').disabled = !paused;
  $('#live-status').textContent = paused ? 'A moment of stillness' : 'Life is unfolding';
  $('#live-dot').classList.toggle('paused', paused);
  updateUI();
}
function setSpeed(value: number) {
  speed = value;
  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach(button => { const active = Number(button.dataset.speed) === speed; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); });
}
function setTool(value: typeof tool) {
  tool = value; canvas.classList.toggle('placing', value !== 'inspect');
  document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(button => { const active = button.dataset.tool === value; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); });
  $('#world-hint').textContent = { inspect: '', food: 'Click anywhere to grow a patch of food. Esc returns to inspection.', seed: 'Click to introduce new grazers. These are new founders, not evolved descendants.', predator: 'Click to release a predator. Watch how the neighbors respond.', meteor: 'Click to strike a small area. Nearby life and food will be lost.' }[value];
}
function setTab(value: typeof tab) {
  tab = value;
  for (const key of ['organism', 'population']) { $(`#${key}-tab`).classList.toggle('active', key === value); $(`#${key}-tab`).setAttribute('aria-selected', String(key === value)); $(`#${key}-panel`).hidden = key !== value; }
  updateUI();
}
function setFollow(value: boolean) {
  follow = value; $('#follow').classList.toggle('active', follow); $('#follow').setAttribute('aria-pressed', String(follow));
  $('#follow').innerHTML = `${icon('target', 13)} ${follow ? 'Following' : 'Follow'}`;
}
function selectOrganism(organism: Organism, focus = false) {
  selectedId = organism.id; deadSpecimen = undefined; selectedRevision = '';
  if (focus) renderer.center(organism);
  setTab('organism'); updateUI();
}
function setEnvironment(open: boolean) {
  $('#environment-panel').hidden = !open; $('#environment-toggle').classList.toggle('active', open); $('#environment-toggle').setAttribute('aria-expanded', String(open));
}
function syncSettings() {
  for (const key of ['seaLevel', 'fertility', 'predation', 'mutation'] as (keyof Settings)[]) {
    $<HTMLInputElement>(`#setting-${key}`).value = String(Math.round(world.settings[key] * 100));
    $(`#output-${key}`).textContent = key === 'mutation' || key === 'seaLevel' ? `${Math.round(world.settings[key] * 100)}%` : `${world.settings[key].toFixed(2)}×`;
  }
}
function syncWorld() {
  $('#world-title').textContent = PRESETS[world.preset].name;
  $('#world-subtitle').textContent = { shore: 'Meadow meets water. Life finds its own way.', wetland: 'An island is only a beginning. The water is waiting.', canopy: 'Under the leaves, being unseen is an advantage.' }[world.preset];
  $('#seed-label').textContent = world.seed; syncSettings(); lastEventIds = ''; selectedRevision = '';
  $<HTMLButtonElement>('#load-world').disabled = !hasSnapshot();
}
function showNewWorld() {
  presetChoice = world.preset;
  document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(button => { const active = button.dataset.preset === presetChoice; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); });
  $<HTMLInputElement>('#world-seed').value = world.seed;
  $<HTMLSelectElement>('#world-goal').value = goal;
  newDialog.showModal();
}
function startWorld() {
  const seed = $<HTMLInputElement>('#world-seed').value.trim() || `wild-${Math.floor(Math.random() * 100000)}`;
  world = createWorld({ seed, preset: presetChoice }); goal = $<HTMLSelectElement>('#world-goal').value as Goal;
  goalCompleted = false; interventionCount = 0;
  selectedId = firstSpecimen(world); deadSpecimen = undefined; follow = false; setFollow(false); setTool('inspect');
  renderer.resize(world); renderer.fill(world); setSpeed(1); setPaused(false); syncWorld(); updateUI(); newDialog.close();
  toast('A new world begins. Every survivor has a chance to leave a lineage.');
}
function saveWorld() {
  try { saveSnapshot({ world, goal, goalCompleted }); $<HTMLButtonElement>('#load-world').disabled = false; $('#save-status').textContent = 'Snapshot saved in this browser'; toast('World saved in this browser. Restore brings you back to this exact moment.'); }
  catch { toast('This browser could not save the world. Browser storage may be full or unavailable.'); }
}
function restoreWorld() {
  try {
    const snapshot = loadSnapshot();
    if (!snapshot) { toast('There is no saved world in this browser yet.'); return; }
    world = snapshot.world; goal = snapshot.goal; goalCompleted = snapshot.goalCompleted;
    selectedId = firstSpecimen(world); deadSpecimen = undefined; setFollow(false); setTool('inspect');
    setPaused(true); renderer.fill(world); syncWorld(); updateUI(); toast('Saved world restored and paused. Resume whenever you’re ready.');
  } catch { toast('The saved world could not be read. Your current world is still here.'); }
}
function updateUI() {
  if (selectedId === null && !deadSpecimen && world.organisms.length > 0) selectedId = firstSpecimen(world);
  const stats = world.stats;
  $('#population-value').textContent = world.organisms.length.toLocaleString(); $('#generation-value').textContent = String(world.maxGeneration);
  $('#lineages-value').textContent = String(new Set(world.organisms.map(o => o.lineage)).size); $('#day-label').textContent = `Day ${day(world.time)}`;
  $('#extinction-card').hidden = world.organisms.length !== 0;
  const organism = world.organisms.find(o => o.id === selectedId);
  if (organism) deadSpecimen = { ...organism, genes: { ...organism.genes } };
  const specimen = organism ?? deadSpecimen;
  $('#empty-inspector').hidden = Boolean(specimen);
  $('#inspector-content').hidden = !specimen;
  $('#organism-genes').hidden = !specimen;
  $<HTMLButtonElement>('#next-creature').disabled = world.organisms.length === 0;
  $<HTMLSelectElement>('#creature-select').disabled = world.organisms.length === 0;
  $<HTMLButtonElement>('#follow').disabled = !organism;
  $<HTMLButtonElement>('#all-genes').disabled = !specimen;
  if (!specimen) {
    $('#organism-name').textContent = 'No living specimen';
    $('#organism-subtitle').textContent = '';
    $('#ancestry-line').textContent = '';
    if (follow) setFollow(false);
  }
  if (specimen) {
    $('#organism-name').textContent = specimen.name;
    $('#organism-kind').textContent = !organism ? 'Life ended' : isPredatorGenes(specimen.genes) ? 'Predator' : 'Grazer';
    $('#organism-kind').style.color = !organism ? '#dcaa93' : isPredatorGenes(specimen.genes) ? '#e1ac91' : '#b6cc9f';
    $('#organism-subtitle').textContent = `${specimen.parentId === null ? 'Founder' : `Child of #${specimen.parentId}`} · lineage #${specimen.lineage}`;
    $('#specimen-id').textContent = `SPECIMEN ${String(specimen.id).padStart(3, '0')}`;
    $('#organism-age').textContent = (specimen.age / 10).toFixed(1); $('#organism-children').textContent = String(specimen.children); $('#organism-generation').textContent = String(specimen.generation);
    const energy = organism ? Math.max(0, Math.min(100, percent(specimen.energy / specimen.maxEnergy))) : 0;
    $('#energy-value').textContent = `${energy}%`; $('#energy-fill').style.width = `${energy}%`; $('#energy-fill').style.background = energy < 25 ? '#dba28e' : '#c6dfa0'; $('#energy-meter').setAttribute('aria-valuenow', String(energy));
    const terrain = terrainAt(world, specimen.x, specimen.y);
    $('#behavior-line').innerHTML = `${icon(specimen.movement === 'flying' ? 'wing' : specimen.movement === 'swimming' ? 'water' : 'walk', 14)} ${organism ? `${specimen.behavior[0].toUpperCase()}${specimen.behavior.slice(1)} · ${habitatName(terrain)}` : 'This life ended. Its descendants may live on.'}`;
    const descendants = world.organisms.filter(o => o.parentId === specimen.id).length;
    $('#ancestry-line').textContent = specimen.children > 0 ? `${specimen.children} offspring born · ${descendants} direct children alive` : 'A life still waiting to leave its mark.';
    $<HTMLButtonElement>('#follow').disabled = !organism;
    if (!organism && follow) setFollow(false);
    for (const key of visibleGenes) { $(`#gene-${key}`).style.width = `${percent(specimen.genes[key])}%`; $(`#value-${key}`).textContent = String(percent(specimen.genes[key])); $(`#baseline-${key}`).style.left = `${percent(world.founders[key])}%`; }
  }
  const revision = `${world.organisms.map(o => o.id).join(',')}:${selectedId}`;
  const select = $<HTMLSelectElement>('#creature-select');
  if (revision !== selectedRevision && document.activeElement !== select) {
    select.innerHTML = (!organism && specimen ? `<option value="${specimen.id}">${escapeHtml(specimen.name)} · life ended</option>` : '') + world.organisms.map(o => `<option value="${o.id}">${escapeHtml(o.name)} #${o.id} · G${o.generation}</option>`).join('');
    if (selectedId !== null) select.value = String(selectedId); selectedRevision = revision;
  }
  const eventIds = world.events.slice(0, 3).map(e => e.id).join(',');
  if (eventIds !== lastEventIds) {
    $('#event-list').innerHTML = world.events.slice(0, 3).map(event => `<div class="event ${event.kind}"><i></i><button data-event="${event.id}" ${event.organismId === undefined && event.x === undefined ? 'disabled' : ''}><p>${escapeHtml(event.text)}</p><time>DAY ${day(event.time)}${event.organismId !== undefined ? ' · FIND IN WORLD' : ''}</time></button></div>`).join('');
    lastEventIds = eventIds;
  }
  $('#births-value').textContent = world.births.toLocaleString(); $('#deaths-value').textContent = world.deaths.toLocaleString();
  $('#diversity-value').textContent = stats.diversity.toFixed(2); $('#predations-value').textContent = world.predations.toLocaleString();
  $('#walking-value').textContent = String(stats.walking); $('#swimming-value').textContent = String(stats.swimming); $('#flying-value').textContent = String(stats.flying);
  for (const key of ['legs', 'fins', 'wings', 'camouflage'] as GeneKey[]) { const diff = (stats.meanGenes[key] - world.founders[key]) * 100; $(`#trend-${key}`).textContent = `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} pp`; $(`#trend-${key}`).style.color = diff >= 0 ? '#c6dfa0' : '#d5ae94'; }
  const objective = goals[goal]; const progress = Math.max(0, Math.min(1, objective.progress(world)));
  if (progress >= 1 && !goalCompleted && goal !== 'observe') { goalCompleted = true; toast(`A moment worth noticing: ${objective.title.toLowerCase()}. The world keeps going.`); }
  $('#goal-title').innerHTML = `${icon(goalCompleted ? 'sprout' : 'target', 15)} ${objective.title}${goalCompleted ? ' ✓' : ''}`;
  $('#goal-description').textContent = objective.description; $('#goal-fill').style.width = `${progress * 100}%`;
  $('#goal-detail').textContent = `${objective.detail(world)}${goalCompleted ? ' · observed' : ''}`;
  if (tab === 'population') drawChart();
}
function drawChart() {
  const ctx = chartCanvas.getContext('2d'); if (!ctx) return;
  const rect = chartCanvas.getBoundingClientRect(); if (!rect.width) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  chartCanvas.width = rect.width * dpr; chartCanvas.height = rect.height * dpr; ctx.scale(dpr, dpr);
  const width = rect.width, height = rect.height;
  const history = world.history.length ? world.history : [world.stats];
  const max = Math.max(30, ...history.map(s => s.population));
  ctx.font = '8px sans-serif'; ctx.textAlign = 'right';
  for (let i = 0; i < 4; i++) { const y = 7 + i * (height - 17) / 3; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width - 22, y); ctx.strokeStyle = '#ffffff0c'; ctx.lineWidth = 1; ctx.stroke(); ctx.fillStyle = '#718565'; ctx.fillText(String(Math.round(max * (1 - i / 3))), width, y + 3); }
  for (const key of ['grazers', 'predators'] as const) {
    const points = history.map((s, i) => ({ x: i / Math.max(1, history.length - 1) * (width - 25), y: height - 9 - s[key] / max * (height - 16) }));
    const color = key === 'grazers' ? '#c6dfa0' : '#d99a8e';
    ctx.beginPath(); ctx.moveTo(0, height - 9); for (const p of points) ctx.lineTo(p.x, p.y); ctx.lineTo(points.at(-1)!.x, height - 9); ctx.closePath();
    const gradient = ctx.createLinearGradient(0, 0, 0, height); gradient.addColorStop(0, `${color}2b`); gradient.addColorStop(1, `${color}00`); ctx.fillStyle = gradient; ctx.fill();
    ctx.beginPath(); points.forEach((p, i) => i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)); ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke();
    const last = points.at(-1)!; ctx.beginPath(); ctx.arc(last.x, last.y, 2.3, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
  }
  $('#chart-duration').textContent = `Days ${day(history[0].time)}–${day(world.time)}`;
}

$('#pause').addEventListener('click', () => setPaused(!paused));
$('#step').addEventListener('click', () => { if (paused) { stepWorld(world, 1); updateUI(); } });
document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach(button => button.addEventListener('click', () => setSpeed(Number(button.dataset.speed))));
document.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(button => button.addEventListener('click', () => setTool(button.dataset.tool as typeof tool)));
$('#environment-toggle').addEventListener('click', () => setEnvironment($('#environment-panel').hidden === true));
$('#environment-close').addEventListener('click', () => setEnvironment(false));
$('#trails-toggle').addEventListener('change', event => { trails = (event.target as HTMLInputElement).checked; });
$('#senses-toggle').addEventListener('change', event => { senses = (event.target as HTMLInputElement).checked; });
document.querySelectorAll<HTMLInputElement>('[data-setting]').forEach(input => input.addEventListener('input', () => { updateSettings(world, { [input.dataset.setting!]: Number(input.value) / 100 }); syncSettings(); updateUI(); }));
$('#organism-tab').addEventListener('click', () => setTab('organism')); $('#population-tab').addEventListener('click', () => setTab('population'));
$('#follow').addEventListener('click', () => setFollow(!follow));
$('#next-creature').addEventListener('click', () => { const index = world.organisms.findIndex(o => o.id === selectedId); const next = world.organisms[(index + 1) % world.organisms.length]; if (next) selectOrganism(next, true); });
$('#creature-select').addEventListener('change', event => { const next = world.organisms.find(o => o.id === Number((event.target as HTMLSelectElement).value)); if (next) selectOrganism(next, true); });
$('#zoom-in').addEventListener('click', () => renderer.zoomBy(1.25)); $('#zoom-out').addEventListener('click', () => renderer.zoomBy(.8));
$('#home-view').addEventListener('click', () => { setFollow(false); renderer.home(world); });
$('#new-world').addEventListener('click', showNewWorld); $('#seed-chip').addEventListener('click', showNewWorld);
$('#begin-world').addEventListener('click', startWorld);
document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(button => button.addEventListener('click', () => { presetChoice = button.dataset.preset as Preset; document.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach(b => { b.classList.toggle('active', b === button); b.setAttribute('aria-pressed', String(b === button)); }); }));
$('#field-guide').addEventListener('click', () => guideDialog.showModal());
$('#all-genes').addEventListener('click', () => {
  const o = world.organisms.find(o => o.id === selectedId) ?? deadSpecimen; if (!o) return;
  $('#genome-summary').textContent = `${o.name} #${o.id} · generation ${o.generation} · ${o.parentId === null ? 'founder' : `inherited from parent #${o.parentId}`}`;
  $('#full-genome').innerHTML = GENE_KEYS.map(key => `<div class="gene-row" style="grid-template-columns:100px 1fr 35px;margin-top:18px"><span>${geneNames[key]}</span><div class="gene-track"><div class="gene-fill" style="width:${o.genes[key] * 100}%;background:${geneColors[key] ?? '#c6dfa0'}"></div><i class="gene-baseline" style="left:${world.founders[key] * 100}%"></i></div><span class="gene-value">${o.genes[key].toFixed(3)}</span></div>`).join(''); genomeDialog.showModal();
});
document.querySelectorAll<HTMLButtonElement>('[data-close]').forEach(button => button.addEventListener('click', () => $<HTMLDialogElement>(`#${button.dataset.close}`).close()));
for (const dialog of [newDialog, guideDialog, genomeDialog]) dialog.addEventListener('click', event => { const rect = dialog.getBoundingClientRect(); if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close(); });
$('#save-world').addEventListener('click', saveWorld); $('#load-world').addEventListener('click', restoreWorld);
$('#mobile-inspector').addEventListener('click', () => { const open = $('#sidebar').classList.toggle('mobile-open'); $('#mobile-inspector').setAttribute('aria-expanded', String(open)); });
$('#fullscreen').addEventListener('click', async () => {
  try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen(); }
  catch { toast('Fullscreen is unavailable in this browser. You can still zoom into the world.'); }
});
document.addEventListener('fullscreenchange', () => { $('#fullscreen').setAttribute('aria-label', document.fullscreenElement ? 'Exit fullscreen' : 'Enter fullscreen'); });
$('#event-list').addEventListener('click', event => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-event]'); if (!button) return;
  const entry = world.events.find(e => e.id === Number(button.dataset.event)); if (!entry) return;
  const organism = world.organisms.find(o => o.id === entry.organismId);
  if (organism) selectOrganism(organism, true);
  else if (entry.x !== undefined && entry.y !== undefined) { setFollow(false); renderer.camera.x = entry.x; renderer.camera.y = entry.y; toast('The event happened here. The creature may have moved on or died.'); }
  else toast('That creature is no longer alive. Its field note remains.');
});
$('#extinction-reseed').addEventListener('click', () => { intervene(world, 'seed', world.width * .4, world.height * .5); interventionCount++; updateUI(); toast('New founders introduced. A new chapter begins.'); });

let pointer: { id: number; x: number; y: number; startX: number; startY: number; dragged: boolean } | null = null;
canvas.addEventListener('pointerdown', event => {
  if (event.button !== 0) return; canvas.focus({ preventScroll: true }); canvas.setPointerCapture(event.pointerId);
  pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, dragged: false };
});
canvas.addEventListener('pointermove', event => {
  const rect = canvas.getBoundingClientRect();
  if (pointer && event.pointerId === pointer.id) {
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 5) pointer.dragged = true;
    if (pointer.dragged) { setFollow(false); renderer.pan(event.clientX - pointer.x, event.clientY - pointer.y); }
    pointer.x = event.clientX; pointer.y = event.clientY;
  } else hoverId = renderer.pick(world, event.clientX - rect.left, event.clientY - rect.top)?.id ?? null;
});
canvas.addEventListener('pointerup', event => {
  if (!pointer || event.pointerId !== pointer.id) return;
  const wasDragged = pointer.dragged; pointer = null; if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
  if (wasDragged) return;
  const rect = canvas.getBoundingClientRect(), x = event.clientX - rect.left, y = event.clientY - rect.top;
  if (tool === 'inspect') { const picked = renderer.pick(world, x, y); if (picked) { selectOrganism(picked); if (window.innerWidth <= 760) { $('#sidebar').classList.add('mobile-open'); $('#mobile-inspector').setAttribute('aria-expanded', 'true'); } } }
  else { const p = renderer.screenToWorld(x, y); if (p.x < 0 || p.x > world.width || p.y < 0 || p.y > world.height) return; intervene(world, tool, p.x, p.y); interventionCount++; updateUI(); }
});
canvas.addEventListener('pointercancel', () => { pointer = null; });
canvas.addEventListener('pointerleave', () => { hoverId = null; });
canvas.addEventListener('wheel', event => { event.preventDefault(); const rect = canvas.getBoundingClientRect(); renderer.zoomBy(Math.exp(-event.deltaY * .0015), event.clientX - rect.left, event.clientY - rect.top); }, { passive: false });

document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if ([newDialog, guideDialog, genomeDialog].some(dialog => dialog.open)) return;
  const target = event.target as HTMLElement;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable) return;
  if (event.code === 'Space' && target.tagName !== 'BUTTON') { event.preventDefault(); setPaused(!paused); }
  else if ('12345'.includes(event.key) && event.key.length === 1) setTool((['inspect', 'food', 'seed', 'predator', 'meteor'] as const)[Number(event.key) - 1]);
  else if (event.key.toLowerCase() === 'e') setEnvironment($('#environment-panel').hidden === true);
  else if (event.key.toLowerCase() === 'h') guideDialog.showModal();
  else if (event.key.toLowerCase() === 'f' && world.organisms.some(o => o.id === selectedId)) setFollow(!follow);
  else if (event.key === '+' || event.key === '=') renderer.zoomBy(1.25);
  else if (event.key === '-') renderer.zoomBy(.8);
  else if (event.key === '0') { setFollow(false); renderer.home(world); }
  else if (event.key === 'Escape') { setTool('inspect'); setEnvironment(false); $('#sidebar').classList.remove('mobile-open'); $('#mobile-inspector').setAttribute('aria-expanded', 'false'); }
  else if (event.key.startsWith('Arrow') && target === canvas) { event.preventDefault(); setFollow(false); renderer.pan(event.key === 'ArrowLeft' ? 35 : event.key === 'ArrowRight' ? -35 : 0, event.key === 'ArrowUp' ? 35 : event.key === 'ArrowDown' ? -35 : 0); }
});
// Tabs support arrow keys without trapping focus.
$('.sidebar-tabs').addEventListener('keydown', event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); setTab(tab === 'organism' ? 'population' : 'organism'); $(`#${tab}-tab`).focus(); } });
new ResizeObserver(() => { renderer.resize(world); if (tab === 'population') drawChart(); }).observe(canvas);
window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', event => { reducedMotion = event.matches; });

syncWorld(); updateUI();
let previousTime = performance.now(), lastUI = 0;
function frame(now: number) {
  const elapsed = Math.min(.1, Math.max(0, (now - previousTime) / 1000)); previousTime = now;
  const modalOpen = newDialog.open || guideDialog.open || genomeDialog.open;
  if (!paused && !document.hidden && !modalOpen) stepWorld(world, elapsed * speed);
  renderer.draw(world, now / 1000, { selected: selectedId, hover: hoverId, follow, trails, senses, reducedMotion });
  if (tab === 'organism') drawSpecimen(specimenCanvas, world.organisms.find(o => o.id === selectedId) ?? deadSpecimen, world.time);
  if (now - lastUI > 250) { updateUI(); lastUI = now; }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
// Read-only browser evidence seam: no hidden simulation mutation or fitness shortcuts.
if (import.meta.env.DEV) {
  Object.defineProperty(window, '__moped', { value: {
    snapshot: () => structuredClone(world),
    status: () => ({ paused, speed, tool, selectedId, goal, goalCompleted, interventionCount, camera: { ...renderer.camera } }),
    screenPosition: (id: number) => { const o = world.organisms.find(o => o.id === id); return o ? renderer.worldToScreen(o.x, o.y) : null; },
  } });
}
