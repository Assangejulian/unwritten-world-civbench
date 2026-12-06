#!/usr/bin/env bash
# Runs every prompt in prompts/ (or the names given as arguments), five at a time.
cd "$(dirname "$0")"
jobs_run(){ while [ "$(jobs -rp | wc -l)" -ge 5 ]; do sleep 3; done; }
if [ $# -eq 0 ]; then list=(prompts/*.txt); else list=(); for n in "$@"; do list+=("prompts/$n.txt"); done; fi
for f in "${list[@]}"; do jobs_run; ./gen-one.sh "$f" & sleep 2; done
wait; echo ALLDONE
