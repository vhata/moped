# The living model

Moped models evolution as inherited variation, finite resources, unequal survival
and reproduction. Every organism has an individual energy budget and a genome.
There is no desired genome, fitness score, upgrade tree, or goal-aware mutation.
The environment determines which traits pay their costs.

## Genome and reproduction

Eleven continuous genes range from zero to one: legs, fins, wings, body size, speed,
sensing, camouflage, pigment hue, diet, caution and fertility. `src/sim/types.ts`
defines the state; `genetics.ts` defines their physiological effects.

Organisms reproduce by asexual budding, a valid but simplified inheritance model.
A child copies its parent's complete haploid genome. Each gene independently has
`settings.mutation` probability of a symmetric random change of at most 0.24. Hue
wraps around the color wheel; other traits clamp to their allowed range. Mutation
never inspects the environment. Parent ID, founding lineage and genealogical depth
are retained on each child. The original population is generation zero.

A mature organism needs surplus energy and time since its last birth to reproduce.
A grazer spends 58 energy to create a child with 42; a predator spends 80. Predators
mature and reproduce more slowly, reflecting their higher trophic cost. Fertility
reduces maturation time and birth intervals but increases maintenance costs and
shortens lifespan. Body size increases reserves and capture advantage but increases
maintenance and the lift required for flight.

## Locomotion and behavior

Legs improve land speed, fins improve water speed, and enough wing area relative
to body size permits flight. These are continuous trait-to-performance equations,
not evolved articulated joints. Visible strides, swimming strokes and wingbeats
illustrate the phenotype; they do not solve biomechanics or aerodynamics.

Wings have maintenance and flight costs. Forest canopy reduces air speed. Aerial
feeding on rooted land plants loses efficiency to landing effort; aquatic harvest
rewards fins. Legs and fins cost energy even outside their favored habitat. Speed
has a quadratic exertion cost. Sensing expands food and predator search range and
costs energy. The shared `sensingRange(genes)` helper returns the current diet's
maximum radius: `95 + sense × 160` for food search and `72 + sense × 145` for
predator sight. Ecology and the inspector share `foodSensingRange`,
`predatorSensingRange` and `isPredatorGenes`; a visible maximum-radius overlay
does not imply predators can detect every camouflaged or hiding creature inside it.
Caution triggers escape earlier, trading feeding time for safety.

A grazer seeks nearby edible plants and flees predators; a well-camouflaged grazer
can hide in forest cover instead. Pigment matching, camouflage and cover reduce
predator detection. Cover also reduces capture success. Hiding conserves energy
but stops feeding. Predators pursue visible grazers and rest when satiated.
Capture is probabilistic and depends on size, speed, aerial separation, refuge and
the predation control. These are inherited behavioral tendencies with a fixed
steering policy, not an evolving neural network.

The diet gene selects a grazing or hunting mode at 0.58 and determines conversion
efficiency. The model does not claim formal biological species or speciation;
lineages are ancestry, and trophic labels are current phenotypes.

## Ecology and interventions

Three seeded maps share smooth terrain with a lowland channel, meadows, forests
and high ground. Sea level is an elevation threshold, not a percentage of flooded area. Changing
it updates the habitat, locomotion and plant classification even while paused. Three
hundred finite plant patches regrow with fertility and habitat. Grazers consume
the patches; predators obtain energy from kills. There is no hidden energy subsidy.
Organisms die from starvation, capture, age or an explicit meteor intervention.

The browser can change sea level, fertility, per-gene mutation probability and
predator capture pressure. Feeding replenishes nearby patches and relocates four;
it does not create unbounded resource objects. Seeding introduces eight new
founders; predator introduction adds three. An impact removes organisms and drains
plants within a fixed radius. All interventions consume the same seeded random
stream as ecology and are reproducible in the same order.

Populations can collapse, predators can disappear, and one strategy can displace
another. Extinction is retained until the player explicitly introduces organisms
or starts a new experiment. No creatures or species are silently restored. Flight,
camouflage or any other trait is not guaranteed to spread in every seed.

## Runtime contract

`createWorld({ seed, preset, population, settings })` creates a plain JSON state.
`stepWorld(world, seconds)` advances it in fixed 0.1-second steps, retaining partial
seconds in `accumulator`. Identical seeds, settings and ordered interventions
produce identical states independent of frame batching within the same JavaScript
runtime and simulation version. Different runtimes can round trigonometric functions
differently; tiny heading differences can eventually change encounters and descendants.
Cross-browser or cross-version trajectory identity is not guaranteed. The PRNG state is stored
in the world so exact JSON restoration also restores its future.

`terrainAt`, `summarize`, phenotype helpers and rendering are read-only and do not
consume random numbers. UI controls should use `updateSettings`; world editing
uses `intervene`. UI speed controls change how many fixed steps are requested,
not how much work happens inside a step.

The population cap is 220, the event log keeps the newest 60 events, and history
retains 360 samples at five-second intervals. Statistics refresh once per second;
interventions refresh immediately. Founder mean genes remain available when older
history is discarded. The cap is a browser performance bound, not a fitness rule.
The first actor rotates each step to avoid permanently favoring low organism IDs.
New positions and initial steering targets are clamped together inside the map,
including offspring born at an edge and organisms introduced near a corner.

`version: 1` identifies the persisted shape. Incompatible state or behavior changes
that make old snapshots invalid require a version bump and explicit load handling.

## Checks and evidence limits

`npm test` covers bounded and bidirectional mutation, zero-mutation inheritance,
parent/child energy accounting, terrain-dependent locomotion and costs, camouflage,
finite food, actual captures, explicit extinction recovery, deterministic frame
batching, exact saved-state continuation, controls and storage bounds. Controlled
scarce-food comparisons and a mixed population show inherited swimming ability
increasing reproductive success in water. Three seeds run through six simulated
minutes with real births, deaths and multiple generations.

These checks establish properties of this artificial-life model. They do not
establish biological fidelity, guaranteed ecosystem stability, or that a particular
run will be entertaining. Visual character and the pleasure of discovery need play.
