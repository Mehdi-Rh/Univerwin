PAIR: this session builds TWO tasks, in this order: {{SPECS}}.
- Read the shared docs ONCE, at the start, for both tasks: CLAUDE.local.md, LEARNINGS.md, requirements, test strategy, and
  the CONVENTIONS rule IDs of BOTH specs (one grep for all IDs). They stay in your context: never read them again in this
  session, even when a spec's "Read first" or "Learnings rule" says so.
- Start each task by reading only what is new for it: its own spec, its board, and any "Read first" doc not read yet.
- Finish the first task completely before you start the second: its Scope, its tests, `pnpm verify:task`, its own commits
  and its own LEARNINGS entry (`### <its number> · ...`, append only, no re-read). Then do the second the same way.
- Each task keeps its own acceptance tests, UI checks (screenshots against its board), Definition of done and its
  Strict-rule check of its own diff. Never mix the two in one commit.
- The last line is one TASK_RESULT for both: `done` only if both tasks are done.
