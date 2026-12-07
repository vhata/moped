# Validation evidence

Local implementation and review, 2026-12-07. This evidence concerns an artificial-life
sandbox on this machine, not hosted service behavior or biological fidelity.

## Mechanical checks

The gate is `MOPED_BROWSER_CHANNEL=chrome npm run check:all` when using installed
Chrome. `npm run check:all` uses Playwright's bundled Chromium by default. The
integrated gate passed all 28 unit tests and 16 browser tests with the player
server still running, along with strict TypeScript and the production build.

- 22 simulation tests: inheritance, bounded mutation, energetic tradeoffs, actual
  selection, predation, genealogy, controls, fixed-step determinism, boundary births,
  paused flooding, explicit extinction and bounded long runs.
- 6 snapshot tests: exact state/future round trips, malformed data, identity and
  coordinate corruption, unsupported settings, and storage failure handling.
- 16 browser checks: real controls, presets, goals, pointer/keyboard inspection,
  interventions, saved descendants, extinction recovery, mobile layout, camera fit
  and a fresh production build. See [browser checks](BROWSER-CHECKS.md).
- Strict application TypeScript and a production build.

Each implementation author had a separate reviewer. Review covered the actual
simulation, rendering, interface, snapshots, configuration and browser tests. Findings
were reproduced, fixed and independently verified. There are no unresolved actionable
correctness findings from that review. Final human play review remains separate.

## An observed response to flooding

A read-only Node 26.13 headless experiment used seed `first-light`. Two shore worlds began
identically; one changed water level from 0.42 to 0.65 immediately after 120 simulated
seconds. Neither used feeding, added creatures, or directed mutations.

| Run at 600 seconds | Alive | Highest generation | Predators | Births | Deaths | Mean legs | Mean fins | Mean wings |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Shore | 142 | 13 | 12 | 811 | 753 | .92 | .32 | .36 |
| Flooded shore | 143 | 15 | 0 | 565 | 506 | .57 | .93 | .36 |
| Wetland preset | 49 | 13 | 34 | 654 | 689 | .42 | .31 | .81 |
| Canopy preset | 147 | 16 | 6 | 769 | 706 | .90 | .09 | .19 |

The paired worlds matched at 120 seconds. After flooding, mean fins rose from .343
to .928; the flooded population fell to 33 by 300 seconds and recovered to 143 by
600 seconds. Its predators disappeared and were not silently restored. All four
runs retained finite state and living populations throughout this sample.

These are observations from one seed. They are not universal adaptation guarantees,
and pooled trait means also change when the predator/grazer mixture changes. The
simulation tests separately isolate inherited swimming advantage under scarce food.
Headless timings of roughly 1–2 seconds per 600-second run exclude rendering and
are not browser performance benchmarks.

## Replay boundaries

Full initial states matched between Node 26.13 and Chrome 158 for `first-light`,
but the first movement step already differed at the final floating-point digit of
a heading. Direct sine/cosine/atan2 rounding differences were confirmed. By 300
seconds, different encounters produced different birth and death totals. Exact
replay is therefore scoped to the same simulation and JavaScript runtime version.
Within-runtime fixed-step batching and saved-state continuation are tested; this
cross-runtime difference is not hidden behind a universal determinism claim.

## Visual and interaction evidence

Agent visual inspection covered a 1440-pixel desktop and a 390-pixel mobile viewport,
including actual Chrome screenshots. Creature appendages, terrain, selected specimens,
population trends and narrow-screen controls were inspected. Browser tests retain
screenshots under ignored `test-results/`; selected handoff images are in ignored
`evidence/`. These captures are local application output, not design mockups.

The animation illustrates genetically determined morphology and analytic movement;
it does not demonstrate evolved joint control or scientific aerodynamics. Chrome
mobile emulation does not prove behavior on a physical phone, Safari or Firefox.
No human has yet judged the creature personality or whether the sandbox is hard to
stop watching. That review is recorded in [the feedback log](FEEDBACK-LOG.md).
