# Overnight manager loop

Start (normal Terminal, Docker running, Mac on power, your work committed):
    caffeinate -dims bash docs/brainstorming/loop/loop.sh

For each task from 01 to 37 (37 only runs if 36 is done), in order: wait until the tasks it needs are done ,
open a fresh Claude session, wait until it ends, check it (says done, `pnpm verify` green, one-line commits with no
trailer, no locked doc edited, no secret), then mark it done. If the check fails: undo to the last good commit (your own
untracked files are kept), try once more later, and stop after 3 failures in a row.

Stop after the current task: `touch docs/brainstorming/loop/STOP`. Morning: `docs/brainstorming/loop/REPORT.md`, logs in `docs/brainstorming/loop/logs/`.
Options: `MODEL=opus`, `FIRST=1 LAST=37`.
