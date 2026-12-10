# The story behind this project

**In short:** Univerwin asked for an "Académie" module: admins build video courses with quizzes, learners follow them, and the platform makes sure progress is real. This page tells how I approached it and why it looks the way it does. Each point is short and links to the full detail.

## 1. The brief, and what I read in it

The brief is a full product in miniature: a course builder, a video player that can't be skipped, two kinds of quizzes, certificates, statistics, all on a fixed stack. I first listed what is graded and how a reviewer would probe it: the data model, the anti-skip rules, the security of answers and roles, the API contract, the tests, and a design that weighs as much as the code. Everything below follows from that list. Details: [What is graded](../annex/story-details.md#what-is-graded).

## 2. How I worked

1. **Requirements first.** I turned the brief into numbered requirements, and every gap into a written decision instead of a guess: see [DECISIONS.md](decisions-and-assumptions.md).
2. **Design before code.** Screens were mocked first, so the API serves the screens and not the other way round.
3. **Contract first.** The API is written in TypeSpec; the typed client, the TanStack Query hooks and the database types are generated, never hand-written ([Generated code](../annex/setup-details.md#generated-code)).
4. **Tests decided up front.** Every route is tested for anonymous, learner and admin callers from one table ([`matrix.ts`](../../apps/api/test/matrix.ts)); the high-risk rules are tagged `@critical` and run on every push ([Run the tests](../../README.md#run-the-tests)).
5. **Small steps.** The work was split into small task specs, built one at a time, each one gated by lint, typecheck, convention checks and its tests, with one-line commits. How AI was used: [AI usage](ai-usage.md).

## 3. The key choices

- **The server decides what counts.** The browser only reports positions; the server credits time ([Anti-skip rules](../../DESIGN.md#anti-skip-rules)).
- **History is never rewritten.** Each quiz attempt keeps a snapshot of what the learner saw, and deleting content never deletes progress ([Tables](../../DESIGN.md#tables)).
- **Plain SQL, typed.** Kysely instead of an ORM, so constraints, indexes and the stats queries stay visible ([Statistics](../../DESIGN.md#statistics)).
- **Background jobs that can run twice.** Video checks and certificates run in a worker, and running a job twice gives the same result ([`certificate.processor.ts`](../../apps/api/src/modules/certificates/certificate.processor.ts)).
- **One way to fail.** Every error is `problem+json` with a stable code, mapped to one French message and action in the UI.

## 4. The hard parts

- **Anti-skip that is fair.** Credit is capped at 2× real time, duplicate and late reports are ignored, and a quiz inside a video blocks progress until it is answered ([`progression.ts`](../../apps/api/src/modules/learning/progression.ts)).
- **Scoring without leaking answers.** Learner endpoints never send which option is correct, and a test scans the responses to prove it ([`scoring.ts`](../../apps/api/src/modules/assessment/scoring.ts)).
- **Roles and drafts.** A draft course is invisible to learners, even by direct id, and a learner can't act on a course they are not enrolled in.
- **Certificates you can trust.** Issued once per learner and course, with a random code that can't be guessed; the public page never shows the email ([`eligibility.ts`](../../apps/api/src/modules/certificates/eligibility.ts)).
- **Numbers that agree.** The learner's progress and the admin's statistics use the same formula ([Statistics](../../DESIGN.md#statistics)).

## 5. What I left out, on purpose

To ship everything the brief requires on time, I cut what it does not require: the optional transactional outbox (jobs are queued after the commit and are safe to run twice), uploading several videos at once, some extra tooltips and confirmations in the course builder, and a CI run of the full test suite (CI runs the high-risk set; the full suite runs locally). Also left out: sign-up, PDF certificates, video transcoding and real-time updates, which the brief puts out of scope ([Spec gaps and decisions](decisions-and-assumptions.md)). Details: [Scope cuts](../annex/story-details.md#scope-cuts).

## 6. What comes next

- Add the transactional outbox, so a job can never be lost between the commit and the queue ([DECISIONS.md](decisions-and-assumptions.md)).
- Resumable and parallel video uploads for large files ([Edtech considerations](../../README.md#edtech-considerations)).
- A stats cache for large cohorts: the queries are indexed and ready for it ([Statistics](../../DESIGN.md#statistics)).
- PDF certificates and a certificate column in the learners list.

Full list and timeline: [What comes next](../annex/story-details.md#what-comes-next), [Timeline](../annex/story-details.md#timeline).

---

How to run it: [README.md](../../README.md) · The design on one page: [DESIGN.md](../../DESIGN.md) · The gaps in the brief and my decisions: [DECISIONS.md](decisions-and-assumptions.md)
