# AI log

Purpose: Mehdi's working notes for the "AI-assisted development" part: what was asked, what the AI proposed, what was kept, changed or rejected, and why. Last update: 2026-12-10.

- **Tools:** Claude Code (CLI). Opus and Sonnet models, chosen per task (see L09). Interactive sessions for planning; tasks 01–35 each ran in a fresh session in the unattended overnight loop (loop logs `task-01.log`…`task-35`, 2026-12-08 20:56 onward; the earlier plan to drive 01–09 by hand was not followed).
- **Sources for each entry** are named in its last line. Raw loop logs (`docs/brainstorming/loop/logs/`) are not in git: they are large and may hold local paths. This log is their summary.
- **Exact prompts:** only the loop's prompt template and this session's requests were kept word for word. For other entries "I asked" is a summary. To add an exact prompt, paste it under the entry.
- **No personal data:** no emails, no secrets, no local paths.
- IDs: FR-/NFR- in [requirements](strategy/requirements.md), D-/A-/P-/AR-/LD- in [decisions](strategy/decisions.md).

Entry template:

```
### Lnn · date · stage (plan / research / implement / review / fix)
- I asked: prompt or short summary
- AI gave: what it proposed
- I decided: kept / changed / rejected
- Why: my reason, with requirement or decision ID
- Source: file where this is written down
```

## Summary

| Stage | Where AI helped most | Where I had to step in |
|---|---|---|
| Plan | Decoding the brief, tracing every brief line to a requirement, finding gaps | Choosing the time budget, approving edtech additions, cutting scope |
| Research | Architecture and data-model deep reviews found 8 + 7 real issues before any code | – |
| Implement | 35 task specs built one at a time, each with its tests | Loop design (too complex at first), false failures, a deleted test file |
| Review | axe found 3 real accessibility bugs; agents logged every decision they took alone | Many loop decisions still need my review (LD-01…LD-15) |
| Fix | Bugs were found by tests, checks or reading the report, not by luck | CI could not run on GitHub (account billing lock) |

## Entries

### L01 · 2026-12-08 · plan
- I asked: decode the brief (`test-academie.pdf`): what is graded, what to deliver, what is non-negotiable, where the risk is. (Summary.)
- AI gave: a graded-criteria table with "how a reviewer will probe it", the hard constraints of the annex, 9 top risks, and a cut order (outbox → charts as tables → single sort key).
- I decided: kept. I changed the time budget: the brief allows 2 days; I chose 1 day plus a night loop.
- Why: high quality on the graded points first; cuts decided in advance, not at the end.
- Source: `docs/brainstorming/00-evaluation.md` §1–§5.

### L02 · 2026-12-08 · plan
- I asked: write the requirements from the brief, with IDs, and check both ways (brief → requirement, requirement → brief). (Summary.)
- AI gave: FR and NFR lists with `[inferred]` and `[gap]` tags, full traceability tables, 10 gaps.
- I decided: kept and LOCKED the scope on 2026-12-08.
- Why: a locked scope stops agents from adding features (rule in `CLAUDE.local.md`).
- Source: `docs/brainstorming/01-requirements.md` §2–§6, §9.

### L03 · 2026-12-08 · plan
- I asked: review the requirements as an edtech team would. (Summary.)
- AI gave: 10 cheap additions E1–E10 (attempt timestamps, non-guessable certificate code, no email on the public page, data minimisation, short-lived video URLs, accessibility, low bandwidth, analytics ethics, login rate limit, indexed writes), each classed "already covered / cheap / out of scope". It added nothing until I approved.
- I decided: kept all 10 as NFR-EDU-1…10.
- Why: they are columns, settings or attributes; no new screen, route or dependency (01-requirements §9).
- Source: `docs/brainstorming/01-requirements.md` §7.

### L04 · 2026-12-08 · plan
- I asked: prepare questions for the recruiter on the open points. (Summary.)
- AI gave: six questions (active learners, completion rate, average score, archived course, video order, multi-answer scoring).
- I decided: changed. Nothing was sent; the AI analysed each point and I locked a decision with its trade-off (D-01…D-06).
- Why: a decision with a written reason is faster than waiting for an answer, and easy to change later.
- Source: `docs/brainstorming/ASSUMPTIONS.md` "Former stakeholder questions".

### L05 · 2026-12-08 · research
- I asked: a deep review of the architecture and data model before any code. (Summary.)
- AI gave: 8 architecture issues (for example: the certificate missed the "last required quiz passed" trigger; a per-tab counter would break ordering after a reload; the ffprobe URL must be signed for the internal host) and 7 data-model fixes (for example: a redundant "furthest position" column; an in-video quiz could point to another chapter's video).
- I decided: kept all fixes (AR-03, A-28, A-31, AR-05, AR-07).
- Why: each one would have been a real bug in progression or certificates (FR-PRG-5, FR-LRN-12).
- Source: `docs/brainstorming/05-architecture.md` "Deep review", `06a-data-model.md` "Deep review".

### L06 · 2026-12-08 · plan
- I asked: a plan to run the build overnight with agents. (Summary.)
- AI gave: three parallel workers in separate git worktrees.
- I decided: rejected. One simple loop: one task at a time, a fresh session per task, checks after each task, undo and retry once on failure.
- Why: the 3-worker design was too complex to trust overnight.
- Source: `docs/brainstorming/loop/HOW-TO.md`, `loop.sh`; tracker "Loop order from 18" in `docs/brainstorming/tasks/README.md`.

### L07 · 2026-12-08 · implement
- I asked (loop prompt template, kept word for word): "You are one session started by an overnight manager loop. Build exactly this work and nothing else: task {{NN}} … Nobody will answer questions. Never ask questions and NEVER block: when something is unclear, conflicts with a doc, or looks wrong (even in the loop itself), take the safest reasonable decision, write it down, and continue the task."
- AI gave: one decision block per open point in `DECISIONS-LOG.md` (What / Why / Assumed / Undo) and a line under "Needs Mehdi".
- I decided: kept. The log became LD-01…LD-15.
- Why: an unattended loop must not stop, but every guess must be easy to find and undo.
- Source: `docs/brainstorming/loop/PROMPT.md`, `DECISIONS-LOG.md`.

### L08 · 2026-12-08 · fix (bug the AI introduced in the loop)
- I asked: make the loop pause when the usage limit is hit. (Summary.)
- AI gave: first a word-based check that missed the real message ("hit your 5-hour limit"), then a loose check (`limit.*resets`) that also matched the normal `rate_limit_event` line every successful run writes.
- I decided: changed. The check now matches only the real errors (`"api_error_status":429|usage_limit_reached|"error":"rate_limit"`, `loop.sh` line 88).
- Why: the loose check marked finished tasks as failed and the loop threw the work away. It was recovered from `git reflog`. How I found it: a finished task was missing in the morning.
- Source: `docs/brainstorming/loop/loop.sh`; my session notes (not in the repo).

### L09 · 2026-12-09 · plan
- I asked: save usage; the weekly limit was the main risk. (Summary.)
- AI gave: a scoped check per task (`pnpm verify:task`) with the full suite only at fixed points; pairs of small tasks in one session; Sonnet for simpler screen tasks, Opus for the rest, retry on Opus.
- I decided: kept (07-test-strategy amended 2026-12-09). I also cut task 37 (outbox, D-07).
- Why: same tests, less usage. The loop still hit the usage limit 8 times (240 min of waiting in total).
- Source: `docs/brainstorming/07-test-strategy.md` §2, `tasks/README.md`, `loop/REPORT.md`.

### L10 · 2026-12-09 · fix (bug the AI introduced in the loop)
- I asked: nothing; task 19 was marked FAILED in the morning report.
- AI gave: the task 19 code was finished. The loop's "locked docs changed" check hashed the screenshots folder, which every screen task must write to.
- I decided: changed the loop to ignore the screenshots folder (LD-01) and restored task 19 by hand from its branch (LD-02).
- Why: a false failure; the tests were green (743 tests at that point).
- Source: `DECISIONS-LOG.md` "loop" and "19" entries; `LEARNINGS.md` 19.

### L11 · 2026-12-09 · fix (bug the AI introduced in the code history)
- I asked: nothing; found in the task 15 learnings.
- AI gave: its first commit for task 15 deleted `progression.spec.ts` by mistake while splitting commits. The same session restored it with a new commit.
- I decided: kept the fix, and the loop now fails any task that deletes a `*.spec.ts` file.
- Why: a deleted test is invisible in a green run. The new rule later blocked the planned removal of the H.264 spike (L14).
- Source: `LEARNINGS.md` 15.

### L12 · 2026-12-09 · review
- I asked: nothing; the task 24 session found it.
- AI gave: `scripts/verify-task.sh` (added for the scoped check on 2026-12-09) chains the static checks with `&&` under `set -e`, so a red lint does not stop it and it can end green.
- I decided: fixed on 2026-12-10 (commit `9a16efd`): one command per line, plus a test with a fake `pnpm` that fails on the old script (3 of 5 cases) and passes on the new one.
- Why: a check that can hide a red lint gives false confidence (LD-09). Mehdi asked for the fix after the docs restructure.
- Source: `DECISIONS-LOG.md` "24 · Loop: verify:task does not stop on a red static check".

### L13 · 2026-12-08 · implement
- I asked: task 04, write the migrations from the data model. (Task spec.)
- AI gave: it found that two CHECKs in its own earlier data model pass on NULL (`NULL > 0` is unknown, and CHECK accepts unknown): a `ready` video without duration, an in-video quiz without a second. The migrations add `IS NOT NULL`; tests cover both.
- I decided: kept.
- Why: NFR-DATA-2; a database guarantee instead of hope.
- Source: `LEARNINGS.md` 04.

### L14 · 2026-12-10 · review
- I asked: task 34, the e2e and an accessibility check. (Task spec.)
- AI gave: one e2e journey on its own compose project; axe found 3 serious issues (low contrast on durations, two buttons without a clear name), fixed in app code. It kept the H.264 spike test although the spec said to remove it, because the loop forbids deleting a test file.
- I decided: kept the fixes. The spike: OPEN (LD-14).
- Why: NFR-EDU-6; a real accessibility bug is worth more than the spec's file list.
- Source: `DECISIONS-LOG.md` 34; `LEARNINGS.md` 34.

### L15 · 2026-12-09 · implement
- I asked: screen tasks 20–32. (Task specs.)
- AI gave: when the locked mockup and the frozen contract did not match, it built the smallest honest version and logged it. Examples: catalogue counter without a total (no total in the API); stats KPIs derived from the existing route; "Éligible" instead of "Délivré" for certificates in the learners list.
- I decided: kept for now; review pending (LD-03…LD-13).
- Why: no contract change inside a web task; honest numbers over invented ones.
- Source: `DECISIONS-LOG.md` 20–32.

### L16 · 2026-12-08 · implement
- I asked: task 02, the compose stack. (Task spec.)
- AI gave: the official MinIO images can no longer be pulled; it used `cgr.dev/chainguard/minio:latest`, which builds MinIO from source. Not pinned (only `latest` is free).
- I decided: kept.
- Why: the stack stays MinIO (NFR-ARCH-2). Risk: an unpinned image can change.
- Source: `LEARNINGS.md` 02.

### L17 · 2026-12-10 · plan (this session)
- I asked (word for word, start): "Task: set up a documentation structure in this project. Adapt it to this project. Do not copy it blindly." Then: keep brainstorming docs apart from informative docs, everything in git, follow the AI material template.
- AI gave: a plan (move working notes to `docs/brainstorming/`, AI docs in `docs/for-ai/`, one-pagers and annexes for humans), 5 questions with a recommended answer each, and warnings: the repo is public and the raw loop logs (34 MB) may hold local paths; the docs test blocked links into `docs/`; code comments cite the old IDs.
- I decided: kept all 5 recommendations (raw logs stay out of git; keep old IDs; no test renaming; root `CLAUDE.md` only; 2 review stops).
- Why: no risk to the code; facts only from the repo.
- Source: this session; commits from `590e67d`.

### L18 · 2026-12-10 · review (this session)
- I asked: work carefully, no risk.
- AI gave: a backup and a full test run before any change, a link checker run before and after the move, and a check that the new docs test really fails on a bad file. It also caught its own mistakes before committing: two shell commands that failed safely (zsh word splitting, nothing changed), a wrong claim about the RTL test (it checks toasts, not the drawer), and a wrong claim about the word "apprenant·e". It found that GitHub CI never ran: "the account is locked due to a billing issue".
- I decided: kept. CI is proven by running the same commands locally (L19).
- Why: every claim in the docs must match the code (rule of this task).
- Source: this session; `docs/for-ai/handoff.md`.

### L19 · 2026-12-10 · review (this session)
- I asked: "if we can run it locally and prove that works so we just justify and say that my account has an issue and CIs dont work remotely".
- AI gave: ran the two CI commands locally (`pnpm verify:ci`, then the H.264 spike test) with timings. Result: see [handoff](handoff.md#ci).
- I decided: kept; the docs say CI did not run on GitHub because of the account, and show the local run.
- Why: NFR-TEST-4; the reviewer must see proof that the pipeline passes.
- Source: this session; local run log summarised in the handoff.
