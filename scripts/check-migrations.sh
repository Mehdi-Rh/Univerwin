#!/usr/bin/env bash
# R-DB-04, R-DB-05, R-MD-02: grep the SQL migrations for forbidden patterns.
# Usage: check-migrations.sh [dir-or-file...] (default: db/migrations)
set -uo pipefail
targets=("${@:-db/migrations}")
failed=0

report() {
  local message="$1" matches="$2"
  if [ -n "$matches" ]; then
    echo "check-migrations: $message" >&2
    echo "$matches" >&2
    failed=1
  fi
}

report "ENUM type found; use text + CHECK (R-DB-04)." \
  "$(grep -rniE --include='*.sql' 'as[[:space:]]+enum' "${targets[@]}")"
report "SQL function found; only set_updated_at() is allowed (R-DB-05)." \
  "$(grep -rniE --include='*.sql' 'create[[:space:]]+(or[[:space:]]+replace[[:space:]]+)?function' "${targets[@]}" | grep -v 'set_updated_at')"
report "_url column found; store a storage key (R-MD-02)." \
  "$(grep -rniE --include='*.sql' '[a-z0-9]_url([^a-z0-9_]|$)' "${targets[@]}")"

exit "$failed"
