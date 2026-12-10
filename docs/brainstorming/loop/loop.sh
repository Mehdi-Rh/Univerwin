#!/usr/bin/env bash
# Manager loop: one task at a time. For each task it opens a fresh Claude session, waits for it to finish,
# checks the work, records the result, then opens a new session for the next task.
# Start: bash docs/brainstorming/loop/loop.sh     Stop after the current task: touch docs/brainstorming/loop/STOP     Morning: docs/brainstorming/loop/REPORT.md
set -uo pipefail
cd "$(dirname "$0")/../.."
REPO="$PWD"; L="docs/brainstorming/loop"; TRACKER="docs/brainstorming/tasks/README.md"
mkdir -p "$L/logs"; STATUS="$L/status.txt"; touch "$STATUS"   # lines "NN done|failed|needs-mehdi"

FIRST="${FIRST:-1}"; LAST="${LAST:-35}"   # 36 = manual audit by Mehdi (MANUAL-AUDIT.md), 37 cut
# Work units in order: one session each. "a+b" = two specs done in order in one session. Model per unit;
# a unit that failed once is retried on opus. Override: UNITS="18:opus 19:sonnet ..."
UNITS="${UNITS:-18:opus 19:opus 20+21:sonnet 22+23:sonnet 24:opus 25:opus 26+27:sonnet 28:opus 29:opus 30:opus 31:sonnet 32:sonnet 33:opus 34:opus 35:sonnet}"
PAUSE_AFTER="${PAUSE_AFTER:-}"   # check-in points: the loop stops itself after these (Mehdi reviews, deletes STOP)
model_id() { case "$1" in opus) echo claude-opus-5-5;; sonnet) echo claude-sonnet-5-5;; *) echo "$1";; esac; }
RUN_LIMIT="${RUN_LIMIT:-9000}"          # 150 min max per session
MAX_FAILS="${MAX_FAILS:-3}"             # failures in a row before the loop stops
LIMIT_WAIT="${LIMIT_WAIT:-1800}"; waited=0; limits=0; stopped=""   # usage limit: pause 30 min, retry the same task
CLAUDE_CMD="${CLAUDE_CMD:-claude}"; VERIFY_CMD="${VERIFY_CMD:-pnpm verify:task}"
COMMIT_RE='^(feat|fix|perf|refactor|test|docs|chore|ci|build)\([a-z0-9-]+\): .+$'

say() { echo "[$(date '+%H:%M')] $*" | tee -a "$L/logs/loop.log"; }
row() { grep -E "^\| $1 \|" "$TRACKER"; }
mark() { awk -v n="$1" '$1==n{print $2}' "$STATUS" | tail -1; }
done_() { case "$(mark "$1")" in done|cut) return 0;; esac; false || row "$1" | awk -F'|' '{print $8}' | grep -q done; }
deps() { row "$1" | awk -F'|' '{print $6}' | perl -CSD -ne 'if(/all Must/){print "$_\n" for map{sprintf"%02d",$_}1..35;next}
  while(/(\d\d)\s*[\x{2013}-]\s*(\d\d)/g){print sprintf("%02d\n",$_) for $1..$2} print "$1\n" while /\b(\d\d)\b/g'; }
limit() { perl -e '$t=shift;$p=fork;if(!$p){setpgrp;exec @ARGV}$SIG{ALRM}=sub{kill"TERM",-$p;exit 124};alarm $t;waitpid($p,0);exit($?>>8)' "$@"; }

# next unit: not handled yet, every dependency (outside the unit) done. Prints "wait" if some only wait on dependencies.
next_task() {
  local u ms m d ok st waiting=0
  for u in $UNITS; do
    ms=${u%%:*}; ms=${ms//+/ }; st=""
    for m in $ms; do case "$(mark "$m")" in done|cut) ;; failed|needs-mehdi) st=x;; *) [ "$st" = x ] || st=todo;; esac; done
    [ "$st" = todo ] || continue   # all members done/cut, or one failed: the report shows it
    ok=1
    for m in $ms; do for d in $(deps "$m"); do
      case " $ms " in *" $d "*) continue;; esac
      case "$(mark "$d")" in failed|needs-mehdi) ok=x;; esac; [ "$ok" = 1 ] && ! done_ "$d" && ok=0; done; done
    [ "$ok" = x ] && continue   # a dependency failed: skip, the report shows it
    [ "$ok" = 1 ] && { echo "$u"; return; }; waiting=1
  done
  [ "$waiting" = 1 ] && echo wait
}

# checksum of the locked docs (everything in docs/ except the loop, LEARNINGS, the tracker and this unit's specs)
locked_sum() { local ex=() f; for f in "$@"; do ex+=(! -path "$f"); done
  find docs -type f ! -path 'docs/brainstorming/loop/*' ! -path 'docs/for-ai/design/screens/*' ! -name LEARNINGS.md ! -path docs/brainstorming/tasks/README.md "${ex[@]}" -exec shasum {} + | shasum; }

# undo a failed session: back to the last good commit, delete only files the session created
new_files() { comm -13 <(echo "$pre" | sort) <(git ls-files -o --exclude-standard | sort); }
undo() { git reset -q --hard "$base"; new_files | while IFS= read -r f; do rm -f -- "$f"; done; }

report() {
  { echo "# Overnight report · $(date '+%Y-%m-%d %H:%M')"; echo
    echo "Usage limit hit $limits time(s), total wait $waited min."; echo
    echo "**Mehdi reviews docs/for-ai/design/screens after the screens are done** (no automatic visual check against the mockup)."; echo
    [ -n "$stopped" ] && { echo "**STOPPED: $stopped**"; echo; }
    for s in done cut manual failed needs-mehdi; do echo "## $s"; awk -v s="$s" '$2==s{print "- "$1}' "$STATUS"; echo; done
    echo "## Not started (waiting on a dependency)"
    for n in $(seq -f %02g "$FIRST" "$LAST"); do case "$(mark "$n")" in ""|tried) echo "- $n needs: $(deps "$n" | tr '\n' ' ')";; esac; done; echo
    echo "## Needs Mehdi (LEARNINGS.md)"; sed -n '/^## Needs Mehdi/,/^## Entries/p' docs/brainstorming/LEARNINGS.md | grep -E '^- ' || echo "None."; echo
    echo "## Commits"; git log --oneline -40 | sed 's/^/- /'; } > "$L/REPORT.md"
}

fails=0
say "manager loop start (tasks $FIRST-$LAST)"
while [ ! -f "$L/STOP" ]; do
  u=$(next_task)
  [ -z "$u" ] && { say "no task left"; break; }
  if [ "$u" = wait ]; then report; sleep 300; continue; fi              # Mehdi is still on 01-09
  if [ -n "$(git status --porcelain --untracked-files=no)" ]; then say "folder has unsaved changes, waiting"; sleep 300; continue; fi

  pre=$(git ls-files -o --exclude-standard)   # your own untracked files: never touched
  n=${u%%:*}; ms=${n//+/ }; model=${u##*:}
  for m in $ms; do [ "$(mark "$m")" = tried ] && model=opus; done   # second try always on opus
  specs=(); for m in $ms; do specs+=("$(ls docs/brainstorming/tasks/$m-*.md)"); done
  base=$(git rev-parse HEAD); log="$L/logs/task-$n.log"; locked=$(locked_sum "${specs[@]}")
  prompt=$(sed -e "s|{{NN}}|${n//+/ and }|g" -e "s|{{SPEC}}|${specs[*]}|g" "$L/PROMPT.md")
  if [ ${#specs[@]} -gt 1 ]; then prompt="$prompt
$(sed -e "s|{{SPECS}}|${specs[*]}|g" "$L/PAIR.md")"; fi
  say "task $n: new session ($model)"
  TASK_BASE="$base" limit "$RUN_LIMIT" "$CLAUDE_CMD" -p "$prompt" \
    --dangerously-skip-permissions --settings "$L/claude-settings.json" --strict-mcp-config --mcp-config "$L/mcp-empty.json" \
    --output-format stream-json --verbose --model "$(model_id "$model")" > "$log" 2>&1   # session ends = closed

  if tail -n 30 "$log" | grep -qE '"api_error_status":429|usage_limit_reached|"error":"rate_limit"'; then
    limits=$((limits + 1)); waited=$((waited + LIMIT_WAIT / 60))
    say "usage limit hit on task $n, work undone, waiting $((LIMIT_WAIT / 60)) min then retrying it (not a failure)"
    undo
    if [ "$limits" -gt 40 ]; then stopped="usage limit hit more than 40 times, stopped before task $n"; say "$stopped"; break; fi
    report; sleep "$LIMIT_WAIT"; continue; fi

  # checks: agent says done, verify green, clean tree, one-line commits, locked docs untouched
  why=""
  grep -q 'TASK_RESULT: blocked' "$log" && why="needs-mehdi"
  [ -z "$why" ] && ! grep -q 'TASK_RESULT: done' "$log" && why="agent did not finish"
  [ -z "$why" ] && { [ -n "$(git status --porcelain --untracked-files=no)" ] || [ -n "$(new_files)" ]; } && why="uncommitted changes"
  [ -z "$why" ] && [ "$(git rev-list --count "$base..HEAD")" = 0 ] && why="no commit"
  for h in $(git rev-list "$base..HEAD"); do
    m=$(git log -1 --format=%B "$h" | sed '/^[[:space:]]*$/d')
    { [ "$(echo "$m" | wc -l)" -eq 1 ] && echo "$m" | grep -qE "$COMMIT_RE"; } || why="${why:-bad commit message: $m}"
  done
  git diff --name-only "$base..HEAD" | grep -qE '(^|/)\.env$|^docs/|CLAUDE\.local\.md' && why="${why:-secret or docs file committed}"
  [ "$locked" = "$(locked_sum "${specs[@]}")" ] || why="${why:-a locked doc was edited}"
  git diff -M --diff-filter=D --name-only "$base..HEAD" | grep -qE '\.spec\.tsx?$' && why="${why:-a test file was deleted}"
  case " $ms " in *" 18 "*|*" 32 "*|*" 36 "*) full=1;; *) full=0;; esac   # full suite at the wave points (07-test-strategy §2)
  [ -z "$why" ] && { TASK_BASE="$base" FULL="$full" limit 2400 $VERIFY_CMD >> "$log" 2>&1 || why="$VERIFY_CMD red"; }

  if [ -z "$why" ]; then
    fails=0; say "task $n DONE"
    for m in $ms; do echo "$m done" >> "$STATUS"; perl -i -pe "s/^(\| $m \|.*\| )todo( \|)/\${1}done\${2}/" "$TRACKER"; done
    for f in "${specs[@]}"; do perl -i -pe 's/^(\*\*Status:\*\* )todo/${1}done/' "$f"; done
    for m in $ms; do case " $PAUSE_AFTER " in *" $m "*) touch "$L/STOP"; say "check-in point after task $m: loop paused (delete docs/brainstorming/loop/STOP to go on)";; esac; done
  else
    git diff "$base" > "$L/logs/task-$n.diff"; git branch -f "failed/task-$n" HEAD
    undo
    if [ "$why" = needs-mehdi ]; then for m in $ms; do echo "$m needs-mehdi" >> "$STATUS"; done; say "task $n NEEDS MEHDI (see LEARNINGS)"
    else
      fails=$((fails + 1)); say "task $n FAILED: $why"
      for m in $ms; do if grep -q "^$m tried" "$STATUS"; then echo "$m failed" >> "$STATUS"; else echo "$m tried" >> "$STATUS"; fi; done
      [ "$fails" -ge "$MAX_FAILS" ] && { stopped="$fails failures in a row, last task $n"; say "$fails failures in a row, stopping"; break; }
    fi
  fi
  report
done
report; say "manager loop end"
