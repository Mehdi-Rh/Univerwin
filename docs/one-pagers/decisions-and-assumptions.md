# Decisions and assumptions

**In short:** the brief leaves some points open. Instead of waiting, I took a decision for each one, close to the brief's intent and easy to change. Each decision has an ID; the code cites the same ID. Full list with every alternative: [annex](../annex/decisions-and-assumptions-details.md).

## The decisions that matter most

**D-06 · Multi-answer scoring**
- Decision: all-or-nothing per question; score = right questions / questions.
- Reason: partial credit needs a weighting the brief does not give.
- Alternative: partial credit per option.
- Consequence: feedback per question is simply right or wrong.

**A-30 · Credited watch time**
- Decision: credit = min(position − already credited, 2 × server time since the last report).
- Reason: the brief says the server never trusts the position.
- Alternative: trust the browser, or store watched seconds as a bitmap.
- Consequence: skipping ahead gains at most 2× real time. See [DESIGN.md](../../DESIGN.md#anti-skip-rules).

**D-05 · Video order**
- Decision: free navigation; anti-skip only inside a video; the chapter quiz opens after the chapter's last video.
- Reason: the brief asks for anti-skip inside a video, not for locked order.
- Alternative: lock videos in order.
- Consequence: completion still needs every video.

**D-04 · Archived course**
- Decision: hidden from the catalogue, no new enrolment; enrolled learners can finish and get the certificate.
- Reason: retire content without breaking promises to learners.
- Alternative: cut enrolled learners off.
- Consequence: draft stays the only state hidden from learners.

**A-12 and A-13 · History is never rewritten**
- Decision: each attempt keeps a snapshot (a frozen copy) of the quiz; deleting content hides it but keeps progress and attempts.
- Reason: the brief protects history.
- Alternative: re-score old attempts; delete in cascade.
- Consequence: deleted items stop counting in progress; there is no restore screen.

**D-07 · No transactional outbox**
- Decision: the brief's bonus is not built. A job is queued just after the database commit.
- Reason: it was the first item cut; jobs are idempotent (safe to run twice).
- Alternative: build the outbox.
- Consequence: a lost certificate job is queued again from "Mes formations". A lost video check leaves the video "En traitement"; the admin deletes it and adds it again.

Details: [Learning rules](../annex/decisions-and-assumptions-details.md#learning-rules) · [Content and lifecycle](../annex/decisions-and-assumptions-details.md#content-and-lifecycle).

## How the statistics are defined

| ID | Statistic | Definition |
|---|---|---|
| D-01 | Active learners (7 days) | Enrolled learners with a progress report or quiz attempt in the last 7 days |
| D-02 | Completion rate | Completed enrolments / all enrolments |
| D-03 | Average quiz score | Mean of each learner's **best** score per quiz |
| A-14 | Course progress % | (completed videos + passed required quizzes) / (videos + required quizzes); the same for learner and admin |

Reasons and the other formulas: [Statistics definitions](../annex/decisions-and-assumptions-details.md#statistics-definitions).

## Smaller product choices

- Speeds up to 2× only, because the server credits at most 2× (P-07).
- Free seeking once a video is validated at 90 % (P-13).
- Certificates: one per learner and course, printable HTML page, 12-character random code (A-26).
- The upload bar uses XHR (the browser's older request API), because `fetch` cannot show upload progress (P-02).

More: [Product choices](../annex/decisions-and-assumptions-details.md#product-choices).

## Assumptions and limits

- Accounts come only from the seed; there is no sign-up or password reset.
- The UI is in French; code, routes and the database are in English.
- Data stays small, so statistics are plain SQL with no cache.
- The demo runs without HTTPS.
- The course stats screen shows 4 tiles built from the existing route; the learners list shows "Éligible" instead of "Délivré" for certificates.

Details: [Assumptions](../annex/decisions-and-assumptions-details.md#assumptions).
