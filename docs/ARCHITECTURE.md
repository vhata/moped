# Architecture

Moped runs entirely in the browser. A pure seeded simulation owns ecology and
heredity; a Canvas 2D renderer visualizes its state; DOM controls inspect and alter
experiments. Vite serves development and builds a static site. No network service
participates in the application.

## Layout

- `src/sim/types.ts`: the plain JSON world, organism, genome, food and statistics contract.
- `src/sim/genetics.ts`: PRNG, inheritance, movement, energetics and concealment equations.
- `src/sim/terrain.ts`: pure continuous terrain and habitat presets.
- `src/sim/index.ts`: creation, fixed steps, ecological behavior, interventions and summaries.
- `src/renderer.ts`: cached procedural terrain, genome-derived anatomy, animation,
  camera and hit testing. It reads simulation state and never changes ecology.
- `src/main.ts`: browser lifecycle, controls, inspection, goals and population chart.
- `src/storage.ts`: versioned local snapshot encoding/validation, using localStorage.
- `src/style.css`, `public/base.css`: responsive interface and reduced-motion treatment.
- `src/**/*.test.ts`: simulation and storage checks; `tests/`: browser workflow tests.

## Contracts

### Simulation state

`createWorld({ seed, preset, population?, settings? })` returns a mutable `World`.
Presets are `shore`, `wetland`, `canopy`. Coordinates span 1600 × 1000. Each organism
has eleven finite genes in [0,1], parent and lineage IDs, genealogical generation,
position/heading, age, energy, movement mode and behavioral state. `src/sim/types.ts`
is authoritative; [SIMULATION.md](SIMULATION.md) describes the actual mechanics.

`stepWorld(world, seconds)` consumes elapsed simulation seconds in fixed 0.1-second
steps and retains a partial accumulator. The browser requests at most 0.1 real
seconds per animation frame, times the chosen speed. It does not advance while a
dialog is open or the document is hidden; it never catches up an inactive tab.
The display's “day” is ten simulation seconds, not a biological time claim.

`terrainAt(world,x,y)` and genetic performance helpers are pure. `updateSettings`
clamps environmental controls; `intervene(world,kind,x,y)` changes ecology explicitly.
Kinds are food, seed, predator and meteor. Founders introduced by a player have new
lineages; they are not falsely counted as births from existing organisms.

### Rendering and inspection

The renderer consumes `World` and independent camera/selection options. Terrain
caches are keyed by seed, preset and sea level. Decorative randomness has a separate
local generator and never consumes the simulation PRNG. Organisms' actual genes
determine drawn body size, appendage length/area, pigment and markings; behavior and
movement determine illustrative stride/wingbeat and transparency.

The inspector compares genes with the founding cohort, retains the last observed
specimen when it dies, and offers the living-organism selector. The population chart
uses bounded simulation history. Observation goals read state and do not mutate it.

### Snapshots

`moped.world.v1` stores `{ format: 1, world, goal, goalCompleted }` as local JSON.
The world includes its PRNG state, step accumulator and counters for exact future
continuation. `decodeSnapshot` rejects unsupported versions, broken shapes, invalid
genes/coordinates/counters and oversized data before replacing a live world. Save
failures and restore failures are surfaced without claiming success. There is one
manual snapshot slot; no silent autosave replaces it. A breaking contract change
requires a format/version bump and explicit load handling.

### Browser evidence

Development mode exposes a read-only `window.__moped` interface with cloned snapshots,
UI status and world-to-screen coordinates for tests. It has no mutation shortcuts
and is removed from production builds. Browser tests interact through real controls.

## Invariants and checks

- Within the same JavaScript runtime and simulation version, identical seeds and
  ordered actions reproduce identical states across frame batches. Cross-runtime
  trigonometric rounding can eventually produce different ecological outcomes.
- Rendering and inspection never consume simulation randomness.
- Every birth inherits genes; mutation is bounded and independent of environmental goals.
- Ecological adaptations carry maintenance, mobility, feeding or opportunity costs.
- Extinction persists until an explicit intervention. Food, histories and population
  stay bounded; long multi-seed runs enforce finite state and real births/deaths.
- Storage round trips preserve exact deterministic futures and reject malformed data.

## Evidence limits

Tests establish mechanics and workflows, not biological realism or delight. The
movement animation illustrates ecological phenotype; it is not evolved joint physics.
The renderer's color balance, organism personality and the pleasure of discovery need
human play feedback. Browser and review evidence is recorded separately from that.
