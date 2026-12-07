# Decisions

## Settled

### A local browser is the first interface

2026-12-07: TypeScript, Vite and Canvas 2D make a responsive animated world directly
accessible without accounts or native installation. All simulation runs locally.
Revisit for larger populations or a need for true three-dimensional biomechanics.

### Selection acts on inherited traits with costs

2026-12-07: A deterministic individual-based ecology uses real heredity, mutation,
energy budgets, mortality, and reproduction. Locomotion, sensing, coloration and
behavior vary genetically. Habitats and predation change reproductive success;
there is no scripted evolution ladder or score that awards adaptations. This is
an artificial-life model, not a scientific reconstruction of biological evolution.

### Illustrate phenotype directly

2026-12-07: Procedural vector-like creatures and terrain expose morphological
variation through body size, legs, fins, wings and color. Rendering is separate from
the pure simulation. Locomotion is an energetic ecological model, not evolved joints
or a full aerodynamics solver. Revisit articulated physics after this sandbox is fun.

### Start immediately and let the player intervene

2026-12-07: Provide seeded habitat presets, organism inspection, time controls,
environment controls and in-world interventions. A running example provides a first
success before asking the player to design an experiment.

## Deferred

- Multiplayer, accounts, cloud hosting and payments: unnecessary for the local sandbox.
- A full Spore-like progression game: first establish an engaging living ecosystem.
- Evolved articulated skeletons and neural locomotor control: much larger physics and
  evaluation problem; the current genome controls morphology and behavioral tendencies.

## Open

None. Product and implementation choices for this first sandbox are delegated.
