# Handoff

Purpose: read this first in a new session. Where the project stands, what changed last, what is risky, what is left. Update it at the end of every session. Last update: 2026-12-10.

## Read in this order

1. This file.
2. [`CLAUDE.md`](../../CLAUDE.md) (rules, folders, commands) and `CLAUDE.local.md` if it exists (private, not in git).
3. [`strategy/requirements.md`](strategy/requirements.md) → [`strategy/decisions.md`](strategy/decisions.md) → [`strategy/architecture.md`](strategy/architecture.md) → [`strategy/test-plan.md`](strategy/test-plan.md).
4. For UI work: [`design/README.md`](design/README.md) and [`ui-spec.md`](ui-spec.md).
5. History and raw working notes: `docs/brainstorming/` (LOCKED planning docs, task specs, loop notes). Read, do not edit, unless Mehdi asks.

## Status

| Area | Status | Proof |
|---|---|---|
| Scope (FR, NFR) | All Must items built (tasks 01–35 done). Could item (outbox, task 37) cut | `docs/brainstorming/loop/REPORT.md`; [requirements](strategy/requirements.md#known-differences-between-requirements-and-the-build) |
| Unit + integration tests | Green: 75 files, 1122 tests, 68 s (last full run, 2026-12-10, code of `e7f39fc` plus the way-home fix, then committed). The count grows with each new doc file (docs test) | `pnpm verify` |
| CI pipeline | Green **locally**; never ran on GitHub | [CI](#ci) |
| End-to-end | Green locally (E-02, 1.5 min) | [CI](#ci) |
| Final manual audit (task 36) | **Not done**: no box ticked | `docs/brainstorming/loop/MANUAL-AUDIT.md` |
| Docs | Restructured on 2026-12-10: brainstorming / for-ai / one-pagers / annex; all links checked | Commits below; `scripts/docs-links.spec.ts` |
| Push | Local `main` is ahead of `origin/main`. Nothing pushed in this session | `git status -sb` |

## CI

GitHub Actions has one run (commit `8dd87ed`, 2026-12-10). It did not start: "The job was not started because your account is locked due to a billing issue." So the workflow `.github/workflows/ci.yml` has never run on GitHub. This is an account problem, not a code problem.

Proof that the pipeline passes: the two CI commands were run locally, in the same order as the workflow.

| Step (same as `ci.yml`) | Result | Time |
|---|---|---|
| `pnpm verify:ci` (lint, typecheck, convention checks, generated files clean, `test:critical`, `test:e2e`) | exit 0. Critical: 25 files, 256 tests passed. E2E: 1 passed | 189 s in total; e2e 1.5 min |
| `pnpm --filter @univerwin/web exec playwright test e2e/h264.spec.ts` | exit 0, 3 passed | 6.5 s |

Run on 2026-12-10 09:31–09:35 (CET), commit `2c21e30`, macOS, Node v24.5.0, Docker 28.5.1. Limits: the real CI runs on Ubuntu with Playwright's Chrome; H.264 playback on Linux is not proven yet. To repeat: `pnpm verify:ci && pnpm --filter @univerwin/web exec playwright test e2e/h264.spec.ts`.

## Changes in this session (2026-12-10) and why

| Commit | Change | Why |
|---|---|---|
| `590e67d` | Working notes moved from `docs/` to `docs/brainstorming/`; screenshots to `docs/for-ai/design/screens/`; `docs/` now in git except raw loop logs; paths fixed in 14 screen tests, `scripts/verify-task.sh`, `CLAUDE.local.md` | Mehdi: keep brainstorming apart from informative docs, everything in git |
| `3c1b4b1` | `scripts/docs-links.spec.ts` checks every human and AI doc; human docs may not link to `docs/brainstorming/`; one-pagers ≤ 800 words | Links must never break; reviewers must not land in working notes |
| `3d264bd`, `2c21e30` | `docs/for-ai/strategy/` (requirements, decisions, architecture, test plan) | Clean, precise copies for agents, checked against the code |
| `3d7f1c8` | `docs/for-ai/design/`, `ui-spec.md` | Design rules and a per-screen spec |
| `3307b4e`, `0650421`, `854d511` | Measured CI times in the test plan; `ai-log.md`; this handoff; root `CLAUDE.md` | AI material from the template |
| `6d8d736` | `STORY.md` and `DECISIONS.md` moved (git rename) to `docs/one-pagers/story.md` and `decisions-and-assumptions.md` | Only `README.md` and `DESIGN.md` are required at the root by the brief |
| `db687e4` | Decisions one-pager rewritten as Decision / Reason / Alternative / Consequence; full list in the annex | Mehdi's format for decisions |
| `1aef57c` | One-pagers: architecture, tests, production readiness, AI usage; annexes for every one-pager plus `setup-details.md` and `design-details.md` | Human docs written from these AI docs |
| `abd680f` | README: "Read this first" table; setup, stack and layout moved to `docs/annex/setup-details.md`; seed accounts and edtech section unchanged; README ≤ 1000 words (test) | README is a one-pager |
| `bfb3256` | `DESIGN.md`: annex links; soft delete list now includes questions and options (it was missing them) | Links to details; fix a small error found in the migrations |
| `cf051f4` | Removed `docs/for-ai/design/screens/screens/` (88 old copies; each file also in the main folder; nothing referred to it) | Mehdi's OK |
| `a13f371` | AI docs: the loop built tasks 01–35 (loop logs and `status.txt`) | Fact checked in the loop files |
| `9a16efd` | `scripts/verify-task.sh` stops at the first failed static check; new test `scripts/verify-task.spec.ts` (U-47) fails on the old script | Fix LD-09 |
| `docs(one-pagers): add user guide…` | New one-pager `docs/one-pagers/user-guide.md` (admin panel and learner journey, 743 words) and annex `docs/annex/user-guide-details.md`; row added to the README "Read this first" table. Written from `ui-spec.md`, `requirements.md`, `DESIGN.md` and the UI labels in `apps/web/src` | Mehdi asked for a how-to-use page with short annexes |
| `e7f39fc` | `upload-url` accepts a new file for an interrupted upload (`uploading`) as well as `failed` (R8, A-10). Two new tests in `media.int.spec.ts` | "Renvoyer le fichier" was shown for an interrupted upload but the server refused it (409) |
| `fix(web): link the logo home…` | The logo in both layouts links home (`/` learner, `/admin` admin). The certificate page has the logo link and an "Accueil" button; the crash page (`RouteError.tsx`) has "Retour à l'accueil". `/` sends each role to its home and a visitor to the login. New checks in `certificate.spec.ts` and `foundations.spec.ts`; 4 certificate screenshots updated | Mehdi: every page needs a way back to the main page (the certificate page had none) |

Decisions taken with Mehdi in this session: keep every old ID (code comments cite them); do not rename tests to add test IDs (IDs are per file in the test plan); raw loop logs stay out of git; only a root `CLAUDE.md` (no `spec.md`, `tasks.md`, `PROMPT.md`, `context.md`, `progress.md`, `blockers.md`: the project is built and those exist in `docs/brainstorming/`).

## Known risks

| # | Risk | Impact | What to do |
|---|---|---|---|
| R1 | CI never ran on GitHub | A reviewer sees a red CI run | Fix the account billing, then re-run the workflow. Until then, point to [CI](#ci) |
| R2 | Task 36 (fresh clone, manual checks) not done | `docker compose up` on a clean machine is not proven after the last changes | Follow `docs/brainstorming/loop/MANUAL-AUDIT.md`. Note: its line "`docs/` must not be in git" is out of date (Mehdi changed this on 2026-12-10) |
| R4 | MinIO image `cgr.dev/chainguard/minio:latest` is not pinned | A new image could break the stack | Re-check on a fresh machine (R2) |
| R5 | Valkey has no volume in compose | A restart logs everyone out | Fine for a demo; add a volume for production |
| R6 | Repo is public and now holds `docs/brainstorming/` | Working notes are visible | Scanned for secrets, emails and local paths on 2026-12-10: none found (one local path replaced) |
| R7 | A lost probe job leaves a video `processing` (no outbox, D-07) | Admin sees a video stuck on "En traitement" | The builder does not retry (checked 2026-12-10). Today: delete the video and add it again. A fix would be a small retry action; needs Mehdi's OK (scope) |
| R8 | Fixed 2026-12-10: "Renvoyer le fichier" on an interrupted upload (`uploading`) was refused by the server (409). `upload-url` now accepts `failed` and `uploading`; `processing` and `ready` are still refused. Tests in `media.int.spec.ts` (the new one fails on the old server) | – | – |
| R10 | R-CD-02 (brief §10.10: "comments only for a why, one line") is broken on purpose: Mehdi asked on 2026-12-10 for short "what it does / does not do" comments on every function, component and CSS token, so he can change the code by hand. Added one area at a time, each checked by Mehdi | Reviewers may count it as a broken brief rule | Decided by Mehdi; note in `docs/brainstorming/CONVENTIONS.md` under the Code table. Write the same kind of comment in new code |
| R9 | 4 screen tests fail while the Docker app runs on port 8080 (calls the test does not fake reach the real API) | `pnpm test:screens` is red unless the Docker app is stopped | Stop the Docker app first; fix the tests with Mehdi's OK ([test plan](strategy/test-plan.md)) |

## Left for Mehdi

1. Fix the GitHub account billing lock, then run CI on GitHub once (R1).
2. Do the manual audit, task 36 (R2).
3. Decide LD-14: remove the H.264 spike test (`apps/web/e2e/h264.spec.ts`) and its CI step, or keep it. Advice: keep it. It plays both seed clips; the e2e plays only one.
4. Review the build-loop decisions LD-01…LD-15 ([decisions](strategy/decisions.md#build-loop-decisions-ld-)).
5. Confirm the review of the screenshots against the mockup ([ui-spec](ui-spec.md)).
6. Decide R9 (screen tests and the running Docker app). R7 needs a decision only if a retry action is wanted.
7. Push when ready (nothing is pushed by agents).

## Quick commands

```bash
docker compose up --build          # whole stack + seed, http://localhost:8080
pnpm install                       # Node 24, pnpm via corepack
pnpm gen                           # TypeSpec → client and zod; migrations → Kysely types (needs Docker)
pnpm verify                        # lint, typecheck, checks, generated files, all unit + integration tests
pnpm verify:ci                     # what CI runs on every push (critical tests + e2e)
pnpm test:critical                 # only @critical tests (about 27 s)
pnpm test:e2e                      # the learner journey on its own compose project
pnpm test:screens                  # screenshots into docs/for-ai/design/screens (local only)
pnpm exec vitest run scripts/docs-links.spec.ts   # doc links and page length
docker compose down -v             # fresh seed next time
```
