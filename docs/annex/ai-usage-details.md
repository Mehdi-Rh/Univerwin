# AI usage: details

Annex of the [AI usage one-pager](../one-pagers/ai-usage.md). Written from the full AI log for agents: [`docs/for-ai/ai-log.md`](../for-ai/ai-log.md) (entries L01–L19).

## How the work was split

| Phase | Date | What the AI did | What I did |
|---|---|---|---|
| Decode the brief | 2026-12-08 | Listed graded criteria, hard rules, top risks, a cut order | Chose 1 day + a night loop instead of 2 days |
| Requirements | 2026-12-08 | Numbered FR and NFR, traced both ways to the brief, found 10 gaps; proposed 10 small edtech additions | Approved them and locked the scope |
| Decisions | 2026-12-08 | Analysed six open points with their trade-offs | Chose each decision instead of asking the recruiter |
| Architecture and data model | 2026-12-08 | Wrote them, then a deep review that found 8 + 7 issues | Approved the fixes |
| UI | 2026-12-08 | Built the mockup board by board | Reviewed and locked each board |
| Tasks 01–35 | 2026-12-08 to 12-10 | One fresh session per task, one task at a time, mostly in the overnight loop | Fixed the loop, reviewed the morning report |
| Docs restructure | 2026-12-10 | Moved working notes, wrote AI docs and these one-pagers, ran the CI commands locally | Chose the structure and approved each step |

Models: from task 18 on, Opus for 9 units and Sonnet for 6 simpler screen units; a failed unit was retried on Opus.

## Examples

| # | What happened | What I decided | Why |
|---|---|---|---|
| 1 | The AI proposed 10 edtech additions (attempt timestamps, random certificate codes, no email on the public page, accessibility, low bandwidth, login rate limit…) and added nothing before approval | Kept all 10 | Each is a column, a setting or an attribute; no new screen or route |
| 2 | The architecture review found that a certificate was only checked after a video, not after the last required quiz | Kept the fix: both events trigger the check | Otherwise some learners never get a certificate |
| 3 | The AI proposed three parallel workers for the overnight build | Rejected: one simple sequential loop | Easier to trust and to debug at night |
| 4 | The loop's usage-limit check was too loose and matched a normal log line, so finished tasks were thrown away | Changed the check to match only real limit errors; recovered the work from git history | Found because a finished task was missing in the morning |
| 5 | The loop failed task 19 because it treated new screenshots as a change to a locked document | Excluded the screenshots folder from that check; restored the task | The code and tests were fine |
| 6 | One session deleted a unit test file while splitting commits; the same session restored it | Added a loop rule: a task that deletes a test file fails | A missing test is invisible in a green run |
| 7 | The AI found that two database checks in its own data model allowed empty values | Kept the fix (`IS NOT NULL`) with tests | Database guarantees, not hope |
| 8 | The accessibility check found 3 serious issues (low contrast, two buttons without a clear name) | Kept the fixes | Keyboard and screen-reader users must be able to finish a course |
| 9 | The spec said to delete the first-day H.264 test, but the loop forbids deleting test files | Still open | A passing extra test is the safe side |
| 10 | GitHub CI never ran: the account is locked for billing | Ran the same CI commands locally; they passed | Proof without waiting for the account |

## Guardrails

| Guardrail | How it is enforced |
|---|---|
| Locked scope | Requirements marked LOCKED; any change needs my OK |
| Conventions | Numbered rules; lint rules and shell checks (`pnpm check`) |
| Contract first | `pnpm check:gen` fails if a generated file is out of date |
| Tests per change | A task is done only when its checks pass; the loop re-runs them |
| No deleted tests | The loop fails a task that deletes a `*.spec.ts` file |
| Commit format | A `commit-msg` hook checks the one-line format; the AI's commit trailer is turned off |
| No push | The loop's settings deny `git push`, `rebase`, `reset`, `checkout`, `switch` |
| Decision log | Every guess is written with What / Why / Assumed / Undo |
