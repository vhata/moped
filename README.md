# Moped

**A little world, becoming.**

Moped is an interactive evolution sandbox. Watch little organisms forage, hunt,
hide, swim, walk and fly through a living landscape. Look inside their genomes,
follow their descendants, and change the pressures that shape what survives.

## Start your world

Use Node 22.12+, 24, or 26+. In this directory:

```sh
npm ci
npm run dev
```

Open **http://127.0.0.1:5173**. The living shore starts immediately. No account,
API key, external service, or paid resource is needed. All ecology runs in your
browser. Keep the terminal running while you play; Ctrl+C stops the local server.

## Try this first

1. Click a creature. Its legs, fins, wings and coloring are drawn from its genes.
   **Follow** keeps it in view; **Next creature** and the selector work by keyboard too.
2. Choose **12×**, then **Population**. Watch births, deaths, surviving lineages and
   gene averages. A generation is a real parent-to-offspring step, not a timer.
3. Open the sliders on the left and raise **Water level**. Lowlands actually flood.
   Watch which bodies can reach food, and which descendants persist.
4. Plant food, introduce new grazers or predators, or strike a patch with a meteor.
   The changes show up in the field notes. **Save** stores one snapshot locally;
   **Restore** returns to its exact state, paused, including the random stream.
5. **New world** offers a shore, a flooded world and a tangled garden, a reproducible
   seed, and a goal to watch for. Goals observe the ecosystem; they never steer genes.

Drag to explore, scroll or use +/− to zoom, and press 0 to return to the whole world.
Space pauses; 1–5 choose tools; E opens environment controls; F follows; H opens the
field guide. Dialogs pause time while open. Hidden browser tabs do not catch up.
At narrow widths, **Inspect** opens the creature and population panel.

A saved snapshot stays in this browser's local storage. Saving again replaces the
previous snapshot. Replaying the same future requires the same simulation and browser
runtime version; floating-point differences between runtimes can change later outcomes.
Clearing browser data removes it. Starting a new world replaces
the current unsaved world but leaves the saved snapshot available.

## What “evolution” means here

Every organism carries eleven bounded genes. Reproduction copies a parent's genome
with random mutations. Food is finite and regrows; body maintenance, movement and
reproduction spend energy. Hunger, age and predators kill. Traits influence those
outcomes, so survivors leave unequal numbers of descendants. The simulation has no
upgrade ladder, desired genome, goal-driven mutation or automatic extinction rescue.

This is **real genetic mechanics in a simplified artificial-life model**. Founders
already vary in legs, fins and wings. Evolution changes that variation. It does not
invent arbitrary body plans or solve articulated walking physics. Reproduction is
asexual budding, behavior uses inherited tendencies with fixed steering rules, and
flight is an energy/mobility tradeoff, not an aerodynamics solver. Outcomes depend on
the seed and interventions; coexistence and any particular adaptation are not guaranteed.

Read [the living model](docs/SIMULATION.md) for equations, costs, limits and evidence.

## Development

```sh
npm run check        # strict TypeScript, simulation/storage tests, production build
npm run test:browser # interactive browser tests
npm run check:all    # both gates
npm run build       # static output in dist/
npm run preview     # locally serve the production build
```

If Playwright's browser is missing, run `npx playwright install chromium`.
[Architecture](docs/ARCHITECTURE.md), [decisions](docs/DECISIONS.md),
[checks](docs/CHECK-GATE.md), [validation evidence](docs/VALIDATION.md), and [the human play protocol](docs/FEEDBACK-LOG.md)
explain the project. MIT licensed; see [LICENSE](LICENSE).
