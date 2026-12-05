#!/usr/bin/env bash
# Runs unit atlases (with style references) and leader portraits, five at a time.
cd "$(dirname "$0")"
declare -A REFS=([swarmdrone]=observationdrone [autonomousinfantry]=specops [journalist]=rockband [camelrider]=heavychariot)
jobs_run(){ while [ "$(jobs -rp | wc -l)" -ge 5 ]; do sleep 3; done; }
for k in swarmdrone autonomousinfantry journalist camelrider; do jobs_run; REF="../unit-poses-20261019/${REFS[$k]}-raw.png" ./gen-ref.sh prompts/unit-$k.txt & sleep 2; done
for f in prompts/leader-*.txt; do jobs_run; ./gen-one.sh "$f" & sleep 2; done
wait; echo ALLDONE
