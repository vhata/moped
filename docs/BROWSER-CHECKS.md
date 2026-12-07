# Browser checks

`npm run test:browser` runs sixteen Playwright checks against local development and
production builds. The gate starts its own servers on 127.0.0.1 ports 5174 and 5175
and refuses to reuse existing servers, so a different checkout cannot accidentally
satisfy the normal gate. Stop another process using those ports before running it.
The test development server uses Vite's `--bypass-lock` to allow the same checkout
to remain open on the player's separate port (normally 5173). This bypasses only
Vite's duplicate-project process guard: `--strictPort` and Playwright's prohibition
on server reuse still enforce an isolated test server on 5174. Build and preview
are different Vite commands and do not conflict with an existing development server.

Use `npx playwright install chromium` once if Playwright's expected browser is
missing. To test an already installed Google Chrome instead:

```sh
MOPED_BROWSER_CHANNEL=chrome npm run test:browser
```

The override selects a browser; it does not install or modify the user's browser.
Playwright uses a temporary profile. During parallel development only,
`MOPED_TEST_ORIGIN=http://127.0.0.1:5173` can target a separately running development
checkout. Production is still built and served from the current test checkout.
Final integrated checks should omit this origin override.

## What is checked

- Pause/resume, exact fixed stepping, acceleration controls and keyboard shortcuts.
- Habitat presets, seeds and observation goals, including no founder-only flight win.
- Pointer inspection, native keyboard selection, follow, and complete genomes.
- Flooding while paused updates movement and aquatic food without changing genes,
  time or the random stream.
- Planting, founder/predator introduction and meteors change actual ecology.
- Saving after real reproduction preserves exact state and subsequent deterministic
  evolution, including after page reload.
- Corrupt snapshots fail without replacing the live world; an extinct snapshot has
  an empty inspector and explicit reseeding restores a usable live selection.
- Field-guide dialogs stop time while open.
- Zoom/pan and whole-world fit at desktop and narrow mobile aspect ratios.
- Mobile controls, inspector, setup and horizontal overflow.
- Production startup, snapshots and guide work without the development evidence
  interface or application requests to external services.

Tests use real UI events for actions and the read-only development interface for
state evidence. Damaged and extinct snapshots are explicit local-storage fixtures.
Any browser console error or unhandled rejection fails the corresponding case.
Native macOS select typeahead is used for keyboard selection; synthetic arrow keys
can leave a headless native select unchanged even when typeahead works.

## Visual artifacts and limits

Desktop and mobile checks save PNGs under `test-results/` and attach them to the
Playwright result. Look for `living-shore-desktop.png`, `population-desktop.png`,
`living-shore-mobile.png`, and `inspector-mobile.png`. Failures retain screenshots,
error context and traces; `npx playwright show-trace <trace.zip>` opens a trace.
Each run replaces its previous output, and these artifacts are ignored by Git.

These are functional browser checks with screenshots for inspection. They do not
use a pixel baseline, certify accessibility across assistive technologies, prove
Safari/Firefox behavior, or establish that watching the ecosystem is delightful.
Human play follows [the feedback protocol](FEEDBACK-LOG.md).
