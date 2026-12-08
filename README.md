# Moped

## Where this came from

I created an empty git repository, and then ran `./assemble.sh --target ${MOPED_REPO} --parts all` from a checkout of [teleos](https://github.com/vhata/teleos).

Then, in a Codex session in that repository, I pasted the prompt:

```
I want to watch organisms evolve things like walking, swimming, flying, hiding, camouflage, whatever it takes to survive in their environment, and I want to see them interact with each other. I want it to be proper evolution genetic stuff.  I want real graphics where you can actually see stuff instead of just lame ascii representations of things. I want it to be fun and interactive so I can set some starting goals and watch things happen.  But interactions are welcome too.  Maybe this could end up part of some game, like Spore was supposed to be.  Please make me happy with seeing evolution stuff.  I am going to bed now - I would like you to persist until there is something amazing to show me.  Don't forget to do proper git commit etiquette.  Love you bye.
```

This is the result.

## Agent's README contents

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
