# Check gate

Use Node 22.12+, 24, or 26+ (development uses Node 26), and `npm ci` to install the
locked development dependencies inside this repository.

- `npm run check`: strict TypeScript, deterministic simulation tests, production build.
- `npm run test:browser`: Playwright interaction checks against a local Vite server.
- `npm run check:all`: both; required before handing application changes back.

Every implementation commit must pass its applicable checks. Pure simulation
changes run TypeScript and their tests; integrated application changes run `check`.
Browser-facing changes also need the browser checks before readiness. Setup changes
before the application exists are checked for valid configuration, references,
license preservation, and removal of editorial placeholders; no dummy tests.

The first real test suite must demonstrate that a failing assertion fails the gate.
Use `npx playwright install chromium` if the browser is not already installed.
Screenshots and local browser artifacts belong in ignored `evidence/` or
`test-results/`; record the commands and conclusions in tracked documentation.

A green gate proves mechanical behavior, not that watching the ecosystem is fun.
Human observation follows [the feedback protocol](FEEDBACK-LOG.md).
