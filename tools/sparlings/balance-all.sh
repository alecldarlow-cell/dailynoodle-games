#!/bin/bash
# The standard Sparlings balance run, then the scorecard. How to use it and how to tune from it: BALANCE.md.
#
#   bash balance-all.sh [variant=live] [creatures=24] [trainings=20] [extra arguments for balance-score.js]
#
# Nine lines for the variant: a good, an average and a sloppy bot teacher on Ombly with one ranked bout a training, the same three with
# ranked bouts only while the chance shown is over 50%, and an average teacher on Dorbel, Kivit and Lankit. For `live` it also reruns the
# species comparison (species.js). Output goes to $BAL_OUT (default /tmp/bal). Two processes at a time; about 25 minutes at 24 creatures on two cores.
set -e
cd "$(dirname "$0")"
v=${1:-live}; n=${2:-24}; t=${3:-20}; shift $(( $# > 3 ? 3 : $# ))
out=${BAL_OUT:-/tmp/bal}; mkdir -p "$out"
line() { # line <rank rule: every|odds50> <variant> <skill>
  local p="$out/$([ "$1" = odds50 ] && echo o50-)$2-$3"
  RANK=$1 node balance.js "$2" "$3" "$n" "$t" 0 2 > "$p-0.json" & local a=$!
  RANK=$1 node balance.js "$2" "$3" "$n" "$t" 1 2 > "$p-1.json"; wait $a
  echo "  done: $2, $3 teacher, ranked rule $1"
}
[ "$v" = live ] && node balance-live-check.js
for s in good ok poor; do line every "$v" $s; done
for s in good ok poor; do line odds50 "$v" $s; done
for sp in sp2 sp3 sp4; do line every "${v}_$sp" ok; done
if [ "$v" = live ]; then node species.js > "$out/species-live.txt"; echo "  done: species"; fi
BAL_OUT="$out" node balance-score.js --variant "$v" "$@"
