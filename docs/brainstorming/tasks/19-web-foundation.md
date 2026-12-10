# 19 · Web foundation: tokens, primitives, layouts, error map

**Status:** done · **Lane:** E · web · **Size:** L

## Goal
The shared web base every screen reuses: design-system tokens in Tailwind, the small hand-made primitives, learner and admin layouts, router, query client, the RFC 9457 code → French message map, and session-expired handling.

## Scope
- Tailwind theme from the design system (indigo accent, Inter variable, radii 8/12, border-strong `#8190a5`, focus `#6366f1`), logical utilities only.
- `ui/` primitives from board 0: Button, Input/Textarea/Select/Checkbox/Switch, Card, StatusPill (icon + word), ProgressBar/Ring, Drawer, Dialog, Toast, Skeleton, EmptyState, ErrorState, LoadMore, DataTable, Tabs, Tooltip.
- Layouts: learner header (Catalogue, Mes formations, account menu with logout), admin sidebar + breadcrumb; mobile variants.
- React Router with lazy `/admin` bundle; role redirect after login (P-12); QueryClient; one `problemMessages` map (P-11) used by ErrorState and toasts; any 401 → `/login?next=…` with "Session expirée" toast.

## Out of scope
- Any page's content
- A component library (R-ST-04)

## Mockup
Live canvas: [maquette UI](https://claude.ai/artifact/LEQhrVkaY7VLS4Fh6eLzHD) · design system: [Univerwin DS](https://claude.ai/artifact/6Wu6XuTpDtjWECHYdv8FwP). The mockup is **LOCKED** (version 1796745110-dbd8): build what the board shows, no more, no less. Board sources: `/mnt/project-files/mockup-src/` (project files).
- **Board 0 · Fondations** (`Main.dc.html`)
- **Board 14 · États partagés** (`States.dc.html`)
- Board 14 holds the quiz sending state and the `quiz_not_answered` toast: build the toast variant here, screens use it.

## ⚠️ Strict rules: must be fully respected
These rules are not suggestions. Breaking one is a defect even if the feature works, and the task is **not done**.
Read each ID in [`docs/brainstorming/CONVENTIONS.md`](../CONVENTIONS.md) before writing code (don't copy the text here, follow it there). If a rule seems to block the task, stop, write it under **Needs Mehdi** in `docs/brainstorming/LEARNINGS.md`, and never bend the rule.

- **Every task:** R-ST-04, R-ST-05, R-NM-01, R-CD-01, R-CD-02, R-CD-03, R-GT-01, R-GT-02, R-GT-03, R-GT-04, R-GT-05
- **This task:** R-FE-01, R-FE-02, R-FE-03, R-FE-04, R-FE-05, R-NM-03, R-ED-06, R-API-02 (use generated hooks, never edit them), R-ST-04, R-ED-07 (lazy images in Card)

## Implements
- **Requirements:** NFR-UX-1…5, NFR-FE-1, NFR-EDU-6, FR-AUTH-2 (logout menu)
- **Decisions:** P-11, P-12, 06c tokens, components, layouts, deep review #8, #10, #12, design system (border-strong change)

## Touches
- **Files:** `apps/web/src/{ui,layouts,app,api/problem-messages.ts}/**`, `tailwind.config.ts`
- **Routes used:** GET `/v1/me`, POST `/v1/auth/logout`
- **Errors:** all codes of 06b get a French message in the map
- **Tables:** none

## Read first
- `docs/brainstorming/LEARNINGS.md` (all of it)
- `docs/brainstorming/CONVENTIONS.md` (the IDs above)
- `docs/brainstorming/07-test-strategy.md` (how to test, what is `@critical`)
- `docs/brainstorming/06c-ui-design.md` (tokens, components, layouts, states, accessibility)
- design system artifact

## Dependencies
- **Needs done:** 01, 05
- **Parallel:** Beside every API task. Blocks every screen task.

## Acceptance tests
- [ ] Every 06b error code has an entry in the message map (unit test over the contract's code list).
- [ ] A 401 from any query redirects to login with `next` and shows the toast.
- [ ] Primitives render in RTL (`dir=rtl` story or test page) without layout breaks.

**UI checks**
- [ ] Matches the board(s) at 1280 px and 375 px: `pnpm test:screens` (Playwright, tag `@local`) saves `docs/for-ai/design/screens/NN-<screen>-desktop.png` / `-mobile.png` for the morning review (docs/ is gitignored).
- [ ] Logic in this screen (formatting, state decisions, client checks) lives in pure functions or hooks with Vitest unit tests.
- [ ] Loading skeleton, empty state and error state are all reachable and match board 14 (États partagés).
- [ ] Every error code listed under *Touches* is handled through the shared code map (P-11), with its French message and action.
- [ ] Keyboard only: every control reachable, visible focus ring, labels on icon buttons (NFR-EDU-6).
- [ ] `pnpm check` passes: no physical CSS (R-FE-03), no `fetch` or direct client import in screens (R-FE-01).

## CI-critical tests (tag `@critical`)
None: this task's tests run locally and in the full pre-submit run only ([`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §3). Don't tag them `@critical`.

## Definition of done
- [ ] Tests written for every behaviour this task adds, per [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §2 (unit for rules, integration for routes, run-twice for jobs, screenshots for screens)
- [ ] `pnpm verify:task` green ([`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md) §2, amended 2026-12-09): static checks once + this task's, related, module and matrix tests; it runs the **full** suite by itself if the task touches migrations, contract, API kernel or test helpers. Full `pnpm verify` also at the end of tasks 18, 32 and 36. Screenshots: this task's screen only, all screens if shared UI changed.
- [ ] Every acceptance test above exists (`*.spec.ts` unit, `*.int.spec.ts` integration, beside the code) and passes; critical ones tagged `@critical`
- [ ] Contract or migration touched → `pnpm gen` run; generated files committed with their source, never edited by hand
- [ ] Commits: exactly one line `type(scope): summary`, English, no body, no trailer (no Co-Authored-By); small commits, no squash
- [ ] Diff re-read once against every Strict rule ID above
- [ ] `docs/brainstorming/LEARNINGS.md` updated (finding, or `NN · no finding`)
- [ ] Status set to `done` here and in `docs/brainstorming/tasks/README.md`

## Suggested commits
- `feat(web): add design tokens and base primitives`
- `feat(web): add learner and admin layouts`
- `feat(web): add router, query client and error map`

## Learnings rule
- **Before:** read `docs/brainstorming/LEARNINGS.md` from top to bottom.
- **After:** append one entry per finding: `### 19 · <date> · <title>`, what happened, the fix, which later tasks it affects.
- **A finding changes a later spec?** Edit that spec and add `> Changed by task 19: …` at its top.
- **It touches a LOCKED doc** (requirements, conventions, data model, API contract, UI design, assumptions)? Don't edit it. Add it under **Needs Mehdi** at the top of `docs/brainstorming/LEARNINGS.md`, then continue with the safest reading.
