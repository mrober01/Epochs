#!/bin/bash
# Every part of drag.test.mjs at every screen size, 5 browsers at a time. bash tests/drag.sh [part...]
cd "$(dirname "$0")/.."; D=$(mktemp -d); for p in ${@:-lesson move bar place}; do for m in up side desk; do echo "$m $p"; done; done | xargs -P 5 -L 1 bash -c 'timeout 100 node tests/drag.test.mjs $0 $1 > '"$D"'/$0-$1.txt 2>&1 || echo "$0 $1 failed"'
grep -h "FAIL\|lesson took" $D/*.txt; ! grep -q FAIL $D/*.txt && [ $(grep -l "ALL PASS" $D/*.txt | wc -l) = $(ls $D/*.txt | wc -l) ] && echo "DRAG: ALL PASS"
