#!/usr/bin/env bash
# R-FE-03: web code uses logical CSS (ms-, pe-, start-, text-start), never left/right.
# Usage: check-css.sh [dir-or-file...] (default: apps/web/src apps/web/index.html)
set -uo pipefail
targets=("$@")
[ $# -eq 0 ] && targets=(apps/web/src apps/web/index.html)
pattern='(^|[^A-Za-z0-9_])(ml-|mr-|pl-|pr-|left-|right-|text-left|text-right|left:|right:)'

matches=$(grep -rnE --include='*.ts' --include='*.tsx' --include='*.css' --include='*.html' \
  "$pattern" "${targets[@]}")
if [ -n "$matches" ]; then
  echo "check-css: physical left/right CSS found; use logical properties (R-FE-03)." >&2
  echo "$matches" >&2
  exit 1
fi
