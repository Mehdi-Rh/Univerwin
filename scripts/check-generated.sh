#!/usr/bin/env bash
# R-API-02, R-DB-02: regenerating must not change any generated file (no stale or hand-edited output).
set -euo pipefail
paths=(packages/contracts/generated apps/api/src/shared/db/types.ts)

fingerprint() {
  for path in "${paths[@]}"; do
    [ -e "$path" ] && find "$path" -type f -print0 | sort -z | xargs -0 shasum
  done
  return 0
}

before=$(fingerprint)
pnpm gen >/dev/null
after=$(fingerprint)

if [ "$before" != "$after" ]; then
  echo "check-generated: generated files changed after 'pnpm gen'; commit the regenerated output, never edit it by hand." >&2
  diff <(echo "$before") <(echo "$after") >&2 || true
  exit 1
fi
