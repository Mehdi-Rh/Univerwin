# Manual audit (task 36, done by Mehdi)

The loop does not run task 36. Do these steps by hand after task 35, before 18:00. Tick each box.
Skipped on purpose (scope cut): the manual full CI job and the walk of the DEFAULT convention rules.

## 1. Full tests in this folder
- [ ] `pnpm verify` is green (full unit + integration suite). Paste the last lines into `docs/brainstorming/LEARNINGS.md`.
- [ ] `pnpm test:e2e` is green (needs the compose stack running with the seed).

## 2. Fresh clone (proves the recruiter can run it)
- [ ] `git clone <path-to-repo> /tmp/uw-fresh && cd /tmp/uw-fresh`
- [ ] Follow only the README: copy the env example, then `docker compose up`. No other manual step.
- [ ] Open the web app. Log in with each seed account from the README table.
- [ ] Learner: open a course, play a video (no skipping ahead), answer the quiz, see progress saved.
- [ ] Admin: create a course, build a chapter, upload an MP4, add a quiz.
- [ ] Certificate: a finished course gives a certificate; its public page works without login and shows no email.
- [ ] In the clone: `pnpm install && pnpm verify` is green.

## 3. Repo hygiene
- [ ] `git log --format=%B | grep -c .` equals `git rev-list --count HEAD` (every commit is one line).
- [ ] `git log --format=%B | grep -ci co-authored-by` is 0.
- [ ] `git ls-files | grep -E '^docs/|CLAUDE\.local\.md|(^|/)\.env$'` prints nothing.

## 4. Annex coverage table
- [ ] Walk the annex coverage table (annex §10 conventions, the [STRICT] rules in `docs/brainstorming/CONVENTIONS.md`, manual checklist section) and tick each line.

## 5. Anything left
- [ ] Fix small issues with `fix(<scope>): …` commits (one line). Note what is left in `docs/brainstorming/LEARNINGS.md`.
