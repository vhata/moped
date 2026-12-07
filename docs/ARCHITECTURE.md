# Architecture

Moped runs entirely in the browser. A pure seeded simulation owns ecology and
heredity; a Canvas 2D renderer visualizes its state; DOM controls inspect and alter
experiments. This initial setup records the implementation contracts below.

## Layout

- `src/sim/`: deterministic model, genes, world generation and simulation tests;
  never imports the DOM or renderer.
- `src/renderer.ts`: terrain, organisms, camera and hit testing; reads simulation
  state, never changes ecology.
- `src/main.ts`: browser lifecycle, controls, inspection and experiment persistence.
- `src/style.css`: responsive application interface.
- `tests/`: browser tests for the user-visible workflow.

## Contracts

The simulation's exported types and functions in `src/sim/` are the source of truth
for the renderer/UI seam. Simulation coordinates use a fixed rectangular world,
time advances in fixed steps independent of animation frames, and genes remain
finite and bounded. User interventions go through explicit simulation functions.
The architecture will be updated with exact API shapes alongside implementation.

## Invariants

- Rendering never consumes simulation randomness or changes genetic state.
- An identical seed, settings and sequence of interventions produces identical state.
- Births inherit parental genes with bounded mutation; no spontaneous replacement
  creatures are added after extinction without a user action.
- Every adaptation has a survival benefit and an energy or opportunity cost.
- A reported generation is genealogical depth, not elapsed time.

## Evidence limits

Tests can establish inheritance and ecological pressure; they cannot establish
biological realism, visual delight or emergent complexity in every seeded run.
