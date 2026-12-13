#!/bin/bash
# bash balance-run.sh <variant> <skill> [creatures] [trainings]: two shards in parallel, then one summary line. RANK=odds50 for the over-50% ranked rule.
v=$1; s=$2; n=${3:-12}; t=${4:-20}; mkdir -p /tmp/bal; p=/tmp/bal/${RANK:+o50-}$v-$s
node balance.js $v $s $n $t 0 2 > $p-0.json & node balance.js $v $s $n $t 1 2 > $p-1.json; wait
node balance-sum.js "$v $s" $p-0.json $p-1.json
