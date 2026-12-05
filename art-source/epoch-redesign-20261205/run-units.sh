#!/usr/bin/env bash
cd "$(dirname "$0")"
declare -A REFS=([swarmdrone]=observationdrone [autonomousinfantry]=specops [journalist]=rockband [camelrider]=heavychariot)
for k in swarmdrone autonomousinfantry journalist camelrider; do REF="../unit-poses-20261019/${REFS[$k]}-raw.png" ./gen-ref.sh prompts/unit-$k.txt & sleep 2; done
wait; echo UNITSDONE
