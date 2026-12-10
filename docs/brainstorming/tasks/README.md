# Roadmap · task specs (step 7)

**Status:** LOCKED by Mehdi (2026-12-08). Changes need his explicit OK; findings from tasks go through LEARNINGS.md.

Each task is small enough for one agent run. A task is picked only when every task in its *Needs* column is `done`. Order is risk-first: walking skeleton (with the H.264 playback check), DB + contract frozen early, auth/guard/errors, the progression and scoring rules, then features, seed, e2e, docs.

## Rules for every task (also written in each spec)
1. Read `docs/brainstorming/LEARNINGS.md`, then `docs/brainstorming/CONVENTIONS.md` for the rule IDs the spec lists. **The Strict rules must be fully respected; breaking one means the task is not done.**
2. Build only what the spec and its linked requirements say. LOCKED docs (requirements, conventions, data model, API contract, UI design, assumptions, mockup) are never edited by a task: conflicts go under **Needs Mehdi** in LEARNINGS.
3. UI tasks follow their board in the locked [mockup](https://claude.ai/artifact/LEQhrVkaY7VLS4Fh6eLzHD) (version 1796745110-dbd8).
4. Tests follow [`docs/brainstorming/07-test-strategy.md`](../07-test-strategy.md): locally every implementation gets its tests and the full suite runs; CI runs only `@critical`. Done = `pnpm verify` green, every acceptance test present and passing, generated files regenerated and committed, one-line `type(scope): summary` commits with no body and no trailer.
5. Append findings to `docs/brainstorming/LEARNINGS.md`; update or flag any later spec a finding invalidates.

## Waves
| Wave | Tasks |
|---|---|
| W0 · by hand, critical path | 01 |
| W1 · foundation, parallel | 02, 03, 04, 05, 08, 09 |
| W2 · kernel | 06, then 07 and 19 |
| W3 · API features, parallel | 10, 11, 12, 13, 14, 18 → then 15, 16, 17 |
| W4 · screens, parallel (each needs its API task) | 20–23, 26, 27, 31, 32 → 24 → 25; 28 → 29, 30 |
| W5 · integration | 33 → 34, 35 → 36 |
| Bonus | 37 cut (2026-12-09, Mehdi: reduce scope) |

**Loop order from 18 (2026-12-09, Mehdi):** one session per unit, in this order: 18 (Opus) → 19 (Opus) → 20+21 (Sonnet) → 22+23 (Sonnet) → 24 (Opus) → 25 (Opus) → 26+27 (Sonnet) → 28 (Opus) → 29 (Opus) → 30 (Opus) → 31 (Sonnet) → 32 (Sonnet) → 33 (Opus) → 34 (Opus) → 35 (Sonnet). "a+b" = both specs in one session, in order, separate commits, each with its own tests and DoD. A unit that fails once is retried on Opus. 36 is done by hand. Mehdi reviews `docs/for-ai/design/screens` after the screens are done.

**By hand** (graded heavily, foundational): 01–09. By hand means Mehdi drives Claude Code on them interactively and reviews each diff, not typing the code himself. Estimated agent time: about 16 h for 01–09 and about 60 h in total, so use parallel worktrees wherever the Parallel column allows. The overnight loop takes 10 onward, one task at a time, or several in parallel worktrees when the *Parallel* column allows.

## Tracker
| # | Task | Lane | Size | Needs | Boards | Status |
|---|---|---|---|---|---|---|
| 01 | [Monorepo and tooling](01-monorepo-and-tooling.md) | A | S | none | – | done |
| 02 | [Docker compose and images](02-docker-compose-and-images.md) | A | M | 01 | – | done |
| 03 | [CI pipeline and H.264 playback check](03-ci-and-h264-check.md) | A | S | 01 | – | done |
| 04 | [Database schema and Kysely types](04-database-schema-and-kysely-types.md) | A | M | 01 | – | done |
| 05 | [TypeSpec contract for all 41 routes](05-typespec-contract.md) | A | L | 01 | – | done |
| 06 | [API kernel and test harness](06-api-kernel-and-test-harness.md) | A | M | 04, 05 | – | done |
| 07 | [Auth, sessions and permission guard](07-auth-sessions-and-permission-guard.md) | A | M | 06 | – | done |
| 08 | [Progression engine (pure functions)](08-progression-engine-pure-functions.md) | B | M | 01 | – | done |
| 09 | [Scoring and certificate eligibility (pure functions)](09-scoring-and-eligibility.md) | B | S | 01 | – | done |
| 10 | [Admin courses: CRUD, publish, archive](10-admin-courses.md) | C | M | 05, 06, 07 | – | done |
| 11 | [Admin chapters and video editing, reorder](11-admin-chapters-videos.md) | C | M | 05, 06, 07 | – | done |
| 12 | [Media: presigned uploads, preview and probe job](12-media-uploads-probe.md) | C | M | 05, 06, 07; 02 for a MinIO with CORS | – | done |
| 13 | [Admin quizzes and questions](13-admin-quizzes-and-questions.md) | C | M | 05, 06, 07 | – | done |
| 14 | [Certificates: issue job and public check](14-certificates.md) | D | S | 05, 06, 07, 09 | – | done |
| 15 | [Learner catalogue, course page, enrolment, my courses](15-learner-courses-enrolment.md) | D | M | 05, 06, 07, 08, 14 | – | done |
| 16 | [Playback URL and progress reports](16-playback-and-progress.md) | D | M | 05, 06, 07, 08, 12 (signed read helper), 14 | – | done |
| 17 | [Quiz delivery and submission](17-quiz-submission.md) | D | M | 05, 06, 07, 09, 14 | – | done |
| 18 | [Admin statistics routes](18-admin-stats-api.md) | C | M | 05, 06, 07, 08 | – | done |
| 19 | [Web foundation: tokens, primitives, layouts, error map](19-web-foundation.md) | E | L | 01, 05 | 0, 14 | done |
| 20 | [Login screen](20-login-screen.md) | E | S | 07, 19 | 1 | done |
| 21 | [Catalogue screen](21-catalogue-screen.md) | E | S | 15, 19 | 3 | done |
| 22 | [Mes formations (learner home)](22-mes-formations-learner-home.md) | E | S | 15, 19 | 2 | done |
| 23 | [Course page](23-course-page.md) | E | M | 15, 19 | 4 | done |
| 24 | [Lesson player](24-lesson-player.md) | E | L | 16, 19 | 5, 6 | done |
| 25 | [Quiz overlay, end-of-chapter quiz and feedback](25-quiz-overlay-and-feedback.md) | E | M | 17, 24 | 5, 6, 14 | done |
| 26 | [Certificate pages](26-certificate-pages.md) | E | S | 14, 19 | 7 | done |
| 27 | [Admin home and new course](27-admin-home-and-new-course.md) | F | M | 10, 18, 19 | 8, 9 | done |
| 28 | [Course builder: structure, reorder, settings, status](28-builder-structure.md) | F | L | 10, 11, 19 | 9, 10 | done |
| 29 | [Builder uploads](29-builder-uploads.md) | F | M | 12, 28 | 10 | done |
| 30 | [Quiz drawer](30-quiz-drawer.md) | F | M | 13, 28 | 11 | done |
| 31 | [Course stats screen](31-course-stats-screen.md) | F | M | 18, 19 | 12 | done |
| 32 | [Learners list and learner detail](32-learners-list-and-learner-detail.md) | F | M | 18, 19 | 13 | done |
| 33 | [Seed](33-seed.md) | G | M | 02, 04, 09, 12, 14 (and the content rules of 10–13) | – | done |
| 34 | [End-to-end test and accessibility check](34-e2e-and-a11y.md) | G | M | 24, 25, 33 | 5 | done |
| 35 | [Deliverable docs: README, DESIGN, DECISIONS](35-deliverable-docs.md) | G | M | 33 (accounts); can draft earlier | – | done |
| 36 | [Final audit and fresh-clone run](36-final-audit.md) | G | S | all Must tasks | – | manual (Mehdi, `docs/brainstorming/loop/MANUAL-AUDIT.md`) |
| 37 | [(Could) Transactional outbox](37-outbox-bonus.md) | H | S | 36 green | – | cut |

Lanes: A foundation · B core rules · C admin API · D learner API · E learner web · F admin web · G integration · H bonus. Sizes: S ≈ 1 h, M ≈ 2 h, L ≈ 3 h+ of agent time.

## Coverage check
- **41 routes:** auth/me 07 (3) · public certificate 14 (1) · learner 15 (4), 16 (2), 17 (2) · admin courses 10 (6) · chapters + video edit/order 11 (7) · media 12 (5) · quizzes/questions 13 (7) · stats 18 (4). Total 41.
- **15 boards:** 0 → 19 · 1 → 20 · 2 → 22 · 3 → 21 · 4 → 23 · 5, 6 → 24, 25 · 7 → 26 · 8, 9 → 27 (9 also 28) · 10 → 28, 29 · 11 → 30 · 12 → 31 · 13 → 32 · 14 → 19, 25.
- **Every FR** has a task (see each spec's *Implements*); NFRs are carried by the Strict rules lists and the audit in 36.
- **Cut order if late** (from PLAN): 37 outbox → stats charts become tables (31) → single sort key (18, 32). Never cut: anti-skip (08, 16, 24), permission matrix, snapshots (17), e2e (34), seed (33).
