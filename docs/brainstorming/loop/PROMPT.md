You are one session started by an overnight manager loop. Build exactly this work and nothing else: task {{NN}} (`{{SPEC}}`).
Nobody will answer questions. Never ask questions and NEVER block: when something is unclear, conflicts with a doc, or
looks wrong (even in the loop itself), take the safest reasonable decision, write it down, and continue the task.
When you finish, the session is closed.

1. Read, in order: `CLAUDE.local.md`, `docs/brainstorming/LEARNINGS.md` (all), `docs/brainstorming/CONVENTIONS.md` (every rule ID your spec lists: grep each ID with its full text, e.g. `grep -n -A8 'R-FE-01' docs/brainstorming/CONVENTIONS.md`, in one command for all IDs),
   `docs/brainstorming/01-requirements.md`, `docs/brainstorming/07-test-strategy.md`, your spec and the docs its "Read first" names.
   UI tasks: the mockup boards are local files in `docs/brainstorming/mockup-src/` (e.g. `Lesson.dc.html`, `Builder.dc.html`, `States.dc.html`,
   `Main.dc.html` for foundations). The claude.ai links and `/mnt/project-files/` paths in specs point to these same files.
2. Build only your spec's Scope. Every Strict rule ID must be respected. Contract or migration touched → run `pnpm gen`
   and commit the generated files. Write every acceptance test; tag the CI-critical ones `@critical`.
   A step that needs GitHub or a push (watching a CI run) is NOT done by you: log it (step 5) and finish the rest. A "fresh clone" (task 36) = `git clone` of this folder into a temp folder.
3. Tests follow `docs/brainstorming/07-test-strategy.md` §2 (amended 2026-12-09). While coding: quick `pnpm typecheck` only.
   At the end, ONCE: `pnpm verify:task` (static checks + this task's, related, module and matrix tests; it runs the full
   suite by itself when shared code changed). Fix and re-run at most 3 times if red. The manager runs it again as the
   final check (full suite in tasks 18, 32, 36). Screenshots: your screen only, all screens if you changed shared UI.
   E2E only in tasks 34 and 36. Use `it.each` for similar cases. Never skip, delete or weaken a test.
   Docker: all images in `compose.yaml` are already downloaded. Never wait more than 2 minutes on a download: use
   `perl -e 'alarm 120; exec @ARGV' docker pull <image>`. If it fails, use an image already on this Mac (`docker images`),
   and note it under "Needs Mehdi". Do not try image after image.
4. Make one commit per meaningful change (use your spec's "Suggested commits" as the guide): not one giant commit,
   not tiny "wip"/"fix typo" commits. Each commit should build and make sense on its own. Each message is EXACTLY one line `type(scope): summary`, English, no body, no trailer,
   no Co-Authored-By. Use only `git commit -m "type(scope): summary"`. Never commit `docs/`, `CLAUDE.local.md`, `.env` or keys.
   Never push, rebase, reset, or switch branch. Leave the tree clean.
5. In `docs/`, the ONLY file you may edit is `docs/brainstorming/LEARNINGS.md`. Append `### {{NN}} · <date> · <title>` under "## Entries"
   (what happened, the fix, which later tasks it affects; or `no finding`).
   Every decision you take on your own (a gap, a conflict with a locked doc or a later spec, a problem in the loop) is
   appended to `docs/brainstorming/loop/DECISIONS-LOG.md` as one block: `### {{NN}} · <title>` then `- What:` `- Why:` `- Assumed:`
   `- Undo:` (how Mehdi can change it later). Also add one line `- {{NN}} · ...` under "## Needs Mehdi" in LEARNINGS so he
   reviews it. Then CONTINUE: a decision is never a reason to stop. Do not change task Status: the manager does it.
6. Work in few steps: chain commands with `&&` in one call (it stops at the first error). Write whole files at once and do
   not re-read a file you just wrote. Long output: on success show only the tail (`| tail -n 15`); on failure show the
   full error (re-run without `tail`, or `pnpm verify:task 2>&1 | tail -n 150`).
7. Last line of your output, exactly one of: `TASK_RESULT: done` (verify green, tree clean) ·
   `TASK_RESULT: blocked` (ONLY when no option works at all, e.g. a missing credential or service; explained in DECISIONS-LOG.md) · `TASK_RESULT: failed`.
