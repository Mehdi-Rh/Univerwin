# AI usage

**In short:** I built this project with Claude Code (an AI coding agent). I used it to plan, review and write code, but I kept the decisions: scope, trade-offs and what to cut. The AI worked inside strict rules: a locked scope, written conventions, tests for every change, and one-line commits. Every guess it made alone was written down so I could check it. Full log: [annex](../annex/ai-usage-details.md).

## How the work was split

1. **Plan with the AI, decide myself.** The AI decoded the brief, wrote numbered requirements and found the gaps. I approved and locked the scope, chose the decisions and the time budget.
2. **Review before code.** The AI reviewed its own architecture and data model before any code was written. It found real problems early, for example a certificate that would never be issued when the last step was a quiz.
3. **Small tasks.** The work was cut into 37 task specs (small written tasks with tests). Each task ran in a fresh AI session, one at a time.
4. **An overnight loop.** All 35 built tasks ran unattended in a simple loop: one fresh AI session per task, then automatic checks (tests green, commit format, no locked document changed). A failed task was undone and retried once.
5. **A decision log.** When a task met a gap or a conflict, the AI took the safest choice, wrote it down with a way to undo it, and continued. I review that log.

Details: [How the work was split](../annex/ai-usage-details.md#how-the-work-was-split).

## Where the AI helped most

- Turning a long brief into traceable requirements and a test plan.
- Deep reviews that found bugs on paper, before code.
- Writing the large, repetitive parts: 41 routes, the permission matrix, screens with all their states.
- Finding 3 real accessibility issues with an automatic check.

## Where I had to step in

- **Too complex.** The AI first proposed three parallel workers for the night. I chose one simple loop.
- **Bugs in the AI's own tools.** A check for usage limits was too loose and made the loop throw away finished work; it was recovered from git history. Another check failed a finished task because screenshots changed.
- **A deleted test.** One session deleted a test file by mistake while splitting commits. It was restored, and the loop now fails any task that deletes a test file.
- **Spec against mockup.** When the written spec and the mockup did not match, the AI built the smallest honest version and logged it for me.

Each case, with what I decided and why: [Examples](../annex/ai-usage-details.md#examples).

## Rules that kept the AI safe

- The scope is locked; the AI may not add features.
- Generated code is never edited by hand.
- A task is done only when its tests pass; tests may not be skipped or deleted.
- Commits are one line, with no AI trailer.
- The AI never pushes to GitHub.

Details: [Guardrails](../annex/ai-usage-details.md#guardrails).

## Limits

- The overnight loop hit the usage limit 8 times and waited 240 minutes in total.
- Many decisions the AI took alone are still waiting for my review.
- The raw AI session logs are not in the repo: they are large and may contain local paths. The annex summarises them.
