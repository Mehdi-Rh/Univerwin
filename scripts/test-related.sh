#!/usr/bin/env bash
# Runs only the tests related to files changed since the last commit (tracked and new).
set -euo pipefail
changed=()
while IFS= read -r file; do
  [ -f "$file" ] && changed+=("$file")
done < <({ git diff --name-only HEAD; git ls-files --others --exclude-standard; } | sort -u)

if [ ${#changed[@]} -eq 0 ]; then
  echo "test-related: no changed files."
  exit 0
fi
exec pnpm exec vitest related --run --passWithNoTests "${changed[@]}"
