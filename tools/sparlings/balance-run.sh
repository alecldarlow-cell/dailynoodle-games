#!/bin/bash
# bash balance-run.sh <variant> <skill> <creatures> <trainings>: two shards in parallel, then the summary
v=$1; s=$2; n=${3:-8}; t=${4:-16}; mkdir -p /tmp/bal
node balance.js $v $s $n $t 0 2 > /tmp/bal/$v-$s-0.json & node balance.js $v $s $n $t 1 2 > /tmp/bal/$v-$s-1.json; wait
node balance-sum.js /tmp/bal/$v-$s-0.json /tmp/bal/$v-$s-1.json "$v $s"
