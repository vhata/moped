## Start here

Read `docs/STARTUP.md` before asking setup questions or treating placeholders as
requirements. Complete the scaffold from the user's product brief and the
repository, then continue the requested work. This is the repository's local
workflow; coordinating work or review does not require another workflow package.

## This project: Moped

Moped is a local browser evolution sandbox. Players observe inherited variation,
natural selection, predation and movement through an illustrated world, inspect
organisms, and change environmental pressures. It uses TypeScript and Canvas 2D;
there are no accounts or external application services.

Read these first:

- `docs/CHECK-GATE.md` — choose and apply the gate commands during startup.
- `TODO.md` — open work, and what blocks each item. Before you stop to ask a
  question, check whether it belongs here instead: write the entry with its
  `Blocked by:` line and carry on with something in **Ready**.
- `docs/ARCHITECTURE.md` — the layout and every contract between the parts. Read it
  before changing a seam, and update it in the same commit that changes one.
- `docs/DECISIONS.md` — what was decided and what was deliberately left out. Check the
  **Deferred** list before building something that was not asked for, and the
  **Open** list before asking a question that may already be settled.
- `docs/FEEDBACK-LOG.md` — what human reviewers reported, in rows. Add results here
  rather than leaving them in conversation, and read the last entry before changing
  anything it covers.

### Working agreements

- **Make reversible choices and proceed.** Use the brief, existing conventions and
  the simplest useful design. If the user says they do not know which interface or
  approach they want, that choice is delegated: choose, state the reason, record
  it, and build. Do not turn it into a preference questionnaire or confirmation.
- **Ask only for a fact or authority you need to proceed correctly.** First inspect
  the repository and available evidence. An unknown preference with a reasonable,
  reversible default is not a blocker. Record a real blocker in `TODO.md` if it is
  installed, otherwise here, and continue independent work.
- **Local implementation, checks and commits are authorized by the task.** Follow
  existing repository rules. Continue any setup commit made by the installer;
  `docs/STARTUP.md` also covers projects with no commits. Publishing, deploying,
  merging into an existing main
  branch, spending money and destructive operations need explicit authorization
  unless already granted. User instructions override these defaults.
- **The gate is `npm run check:all`.** It must pass before handing application work
  back. Each commit passes applicable checks described in `docs/CHECK-GATE.md`;
  setup checks apply before application tests exist.
- **Evidence before claims.** Run the check and read its output before saying
  something works. Tests establish mechanics, not biological realism or whether
  watching the creatures is delightful. Report browser and visual evidence separately.
- **Tests with behaviour changes; test-first for bug fixes.** Test meaningful
  simulation invariants and browser interactions, not implementation details.
- **Commit before moving on.** For work spanning several independently checkable
  changes, briefly identify intended commit boundaries before implementation.
  Include related tests and documentation in each change; keep unrelated changes
  in separate commits. Once a change passes its applicable checks, inspect the
  diff and commit it before starting the next independent change. Continue working
  after committing; do not accumulate completed changes until the entire task is
  finished. Keep necessary dependencies together so intermediate commits work;
  a small task may need only one commit. Honor explicit instructions to defer
  committing.
- **Commits:** use the project's configured author identity and existing message
  conventions. Do not invent an author or add agent attribution.
- **Independent review:** pair every author, including the coordinator, with a
  separate reviewer. Review actual changes and checks, fix actionable findings,
  and obtain verification before readiness. Concurrent writers use isolated worktrees.
- **Python:** standalone helpers use `/Users/jonathan.hitchcock/.venv/3.12/bin/python`.

### Keeping this current

When you learn something that cost you more than a few minutes to work out — a
workaround, a platform quirk, an assumption that turned out wrong — write it into
this file before you finish, under the heading it belongs to. The next session
starts where you stopped, not where you started.

### Browser development

- Vite 8 prevents two CLI dev servers for the same checkout even on different
  ports. The Playwright dev server uses `--bypass-lock` on its dedicated strict
  port 5174 so checks can run while the player's server stays on 5173. Keep
  `reuseExistingServer: false`; do not silently test a different running checkout.
- If the locked Playwright browser is absent but Chrome is already installed,
  `MOPED_BROWSER_CHANNEL=chrome npm run check:all` uses a temporary Chrome profile.
  See `docs/BROWSER-CHECKS.md` for setup and evidence limits.
- Exact replay means the same simulation and JavaScript runtime version. Node 26
  and Chrome 158 were observed to differ in trigonometric rounding; initially tiny
  heading differences eventually change ecological trajectories. Test deterministic
  batching within a runtime; do not compare long Node/Chrome worlds byte-for-byte.
