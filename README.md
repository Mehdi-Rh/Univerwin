# Univerwin · Académie module

Video courses with in-video and end-of-chapter quizzes, server-enforced progression (no skipping ahead), certificates and admin statistics.

## Read this first

| Page | In one line |
|---|---|
| [Story](docs/one-pagers/story.md) | Why the project looks the way it does: the brief, how I worked, what I cut |
| [Architecture](docs/one-pagers/architecture.md) | The parts of the system and how data flows between them |
| [Design](DESIGN.md) | The tables, the anti-skip rules and how each statistic is computed |
| [Decisions and assumptions](docs/one-pagers/decisions-and-assumptions.md) | How each gap in the brief was filled, and why |
| [Tests](docs/one-pagers/tests.md) | What is tested, how to run it, and the CI status |
| [Production readiness](docs/one-pagers/production-readiness.md) | What is ready and what is missing before going live |
| [AI usage](docs/one-pagers/ai-usage.md) | How Claude Code was used, and where I stepped in |
| [User guide](docs/one-pagers/user-guide.md) | How to use the admin panel and how to follow a course |

## What it is

- **Admins** build courses on one page: chapters, videos uploaded straight to storage, quizzes placed inside a video or at the end of a chapter. They see statistics per course and per learner.
- **Learners** enrol, watch, answer quizzes and get a certificate that anyone can check with its code.
- **The server decides what counts:** it credits watch time (at most 2× real time), scores quizzes without ever sending the right answers, and keeps every attempt as it was.

Built on the brief's fixed stack: NestJS, Postgres 17, Kysely, BullMQ on Valkey, MinIO, TypeSpec, React with TanStack Query and Tailwind. Full stack and project layout: [setup details](docs/annex/setup-details.md#stack).

## Run it

You need **Docker** (with Compose) and nothing else.

```bash
cp .env.example .env    # optional: compose.yaml has the same defaults
docker compose up --build
```

Open **http://localhost:8080** and log in with a [seed account](#seed-accounts). Compose starts Postgres, Valkey and MinIO, runs the migrations and the seed, then starts the API, the worker and the web app. The MinIO console is on http://localhost:9001. Ports, variables, reset and troubleshooting: [setup details](docs/annex/setup-details.md#run-the-app).

## Seed accounts

Demo passwords only, not secrets.

| Role | Email | Password | State in seed |
|---|---|---|---|
| admin | amel@univerwin.dz | amel-demo | Amel Haddad: builds courses, sees the statistics |
| learner | sara@univerwin.dz | sara-demo | Sara: halfway through "Python débutant" (62 %, failed then retook a quiz), 25 % in "Sécurité des données" |
| learner | yacine@univerwin.dz | yacine-demo | Yacine: finished "Python débutant" (100 %), has a certificate |
| learner | lina@univerwin.dz | lina-demo | Lina: 25 % in "Python débutant"; has not started "Sécurité des données" (good for a fresh run) |

The seed also has 2 published courses (both quiz types, in-video and end-of-chapter; a multi-answer question in "Sécurité des données") and 1 draft course ("Git au quotidien", seen by the admin only). Activity is spread over the last 14 days. The seed runs on every `docker compose up` and does nothing when its data is already there.

## Run the tests

You need Node 24, pnpm (`corepack enable`) and **Docker running**: integration tests start their own Postgres, Valkey and MinIO.

```bash
pnpm install
pnpm test           # all unit + integration tests
pnpm test:critical  # only the high-risk tests (CI runs these on every push)
pnpm test:e2e       # the browser journey: watch a video, answer the quiz, progress saved
pnpm verify         # lint, typecheck, convention checks, generated files clean, all tests
pnpm verify:ci      # exactly what CI runs on every push
```

Every API route is called as anonymous, learner and admin from one table ([`matrix.ts`](apps/api/test/matrix.ts)). The progression, scoring and certificate rules have unit tests. One end-to-end test walks the learner journey with an accessibility check.

**CI status.** The GitHub workflow ([`ci.yml`](.github/workflows/ci.yml)) has not run on GitHub: the job was not started because the GitHub account is locked by a billing issue. The same CI commands pass locally: `pnpm verify:ci` in 189 s and the H.264 playback check (2026-12-10). Details: [Tests](docs/one-pagers/tests.md).

## Edtech considerations

- **Learning integrity:** progress is credited by the server, at most 2× real time, so seeking ahead or a fake request can't complete a video ([anti-skip rules](DESIGN.md#anti-skip-rules)).
- **Trust:** correct answers never leave the server (a test scans the quiz responses); each attempt keeps a snapshot of the quiz as the learner saw it, so editing a quiz never changes past results.
- **Privacy by default:** a learner can't read or act on a course they are not enrolled in; users hold only name, email, role and password hash, with no tracker or analytics script; video links are short-lived; the public certificate check returns name, course and date, never the email.
- **Accessibility:** the player and the quiz work with the keyboard alone; focus moves into the quiz and comes back after it; the score is announced to screen readers; icon buttons have labels; animations stop when the system asks for less motion. An axe check runs in the e2e.
- **Low bandwidth and mobile:** videos load only their metadata first (`preload="metadata"`, with a poster), cover images load lazily, progress reports are small and are queued and re-sent in order after a network drop, and the quiz is a full-screen sheet on mobile.
- **Scale for cohort peaks:** a progress write locks only one row (one learner, one video); every stats query is backed by an index, and stats are plain SQL at read time, easy to cache later.
- **Consistency:** scores, progress and certificates are written in database transactions (strict); statistics may be a little late. If the session store is down, requests are refused, never let through.

## More

- Full setup, environment variables, generated code and project layout: [setup details](docs/annex/setup-details.md).
- Simple guides for developers: [code structure](docs/dev-guide/1-code-structure.md) and [run and edit](docs/dev-guide/2-run-and-edit.md).
- Docs for AI agents (requirements, decisions, architecture, test plan, handoff): [`docs/for-ai/`](docs/for-ai/handoff.md).
- Working notes from planning and the build are kept in `docs/brainstorming/`.
