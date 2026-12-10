#!/usr/bin/env bash
# Scoped check for one task (docs/brainstorming/07-test-strategy.md §2). Static checks once, then this task's tests only.
# Full suite when FULL=1 or when shared code changed. TASK_BASE = commit the task started from (default HEAD).
set -euo pipefail
base="${TASK_BASE:-HEAD}"
changed=$({ git diff --name-only "$base"; git ls-files --others --exclude-standard; } | sort -u)

# One command per line: under `set -e`, a failure inside an `&&` list would not stop the script.
pnpm lint
pnpm typecheck
pnpm check
pnpm check:gen

shared='^(db/migrations/|packages/contracts/src/|apps/api/src/shared/|apps/api/src/modules/auth/|apps/api/src/(app|worker)\.module\.ts$|apps/api/test/|package\.json$|pnpm-lock\.yaml$|vitest\.config\.ts$)'
if [ "${FULL:-0}" = 1 ] || grep -qE "$shared" <<<"$changed"; then
  echo "verify:task: full suite"
  exec pnpm test
fi

files=()
while IFS= read -r f; do [ -f "$f" ] && files+=("$f"); done <<<"$changed"
specs=(apps/api/src/routes.spec.ts)
grep -q '^apps/api/' <<<"$changed" && specs+=(apps/api/test/matrix.int.spec.ts)
for m in $(grep -oE '^apps/api/src/modules/[^/]+' <<<"$changed" | sort -u); do
  while IFS= read -r s; do specs+=("$s"); done < <(find "$m" -name '*.int.spec.ts')
done

echo "verify:task: scoped (${#files[@]} changed files)"
pnpm exec vitest run "${specs[@]}"
if [ ${#files[@]} -gt 0 ]; then pnpm exec vitest related --run --passWithNoTests "${files[@]}"; fi
