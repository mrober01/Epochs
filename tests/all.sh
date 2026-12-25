#!/bin/bash
# Every check at once. Browser tests share the graphics card, so 5 of those at a time; rules tests use spare processor cores. Server must be running, dist/ built. bash tests/all.sh
cd "$(dirname "$0")/.."; D=$(mktemp -d); T0=$SECONDS
run() { local n="$1"; shift; local t=$SECONDS; if timeout 300 "$@" > "$D/$n.txt" 2>&1; then echo "ok   $n ($((SECONDS-t))s)"; else echo "FAIL $n ($((SECONDS-t))s)  see $D/$n.txt"; echo "$n" >> $D/failed; fi; }; export -f run; export D
( cat <<'E'
stand node tests/stand.test.mjs
story node tests/story.test.mjs
advise node tests/advise.test.mjs
ai3 node tests/sim.test.mjs ai 3
ai6 node tests/sim.test.mjs ai 6
ai8 node tests/sim.test.mjs ai 8
sim node tests/sim.test.mjs quick
daily node tests/daily.test.mjs
easy node tests/easy.test.mjs
first node tests/first.test.mjs
smash node tests/smash.test.mjs
garrison node tests/garrison.test.mjs
fight node tests/fight.test.mjs
modes node tests/modes.test.mjs
weapons node tests/weapons.test.mjs
chaos node tests/chaos.test.mjs
stomp node tests/dino.test.mjs
who node tests/who.test.mjs
blitz-rules node tests/blitz.test.mjs rules
blitz-nothing node tests/blitz.test.mjs nothing
blitz-attack node tests/blitz.test.mjs attack
blitz-green node tests/blitz.test.mjs green
blitz-drag node tests/blitz.test.mjs drag
soak0 node tests/soak.mjs 0 plains 5
soak4 node tests/soak.mjs 4 river 6
soak6 node tests/soak.mjs 6 islands 7
E
) | xargs -P 13 -L 1 bash -c 'run "$@"' _ &
( for s in 360x640 390x664 390x844 667x375 844x390 820x1180 1440x810; do echo "menus-$s env SIZE=$s node tests/menus.test.mjs"; done
for s in lesson move bar place; do for m in up side desk; do echo "drag-$m-$s node tests/drag.test.mjs $m $s"; done; done
for m in auto touch mouse save low; do echo "ui-$m node tests/ui.test.mjs $m"; done
for i in 0 1 2 3; do echo "layout-$i env PART=$i node tests/layout.test.mjs"; echo "layout-simple-$i env PART=$i SIMPLE=1 node tests/layout.test.mjs"; done
for m in up side desk small; do echo "smash-$m node tests/smashui.test.mjs $m"; done
for m in up side desk small; do echo "stomp-$m node tests/stompui.test.mjs $m"; echo "who-$m node tests/whoui.test.mjs $m"; done
for m in up side desk; do echo "quick-$m node tests/quick.test.mjs $m"; done
for m in up side desk "up simple" "side simple"; do echo "select-${m// /-} node tests/select.test.mjs $m"; done
echo "troops node tests/troops.test.mjs"; echo "cinema node tests/cinema.test.mjs"; echo "dist node tests/dist.test.mjs" ) | xargs -P 5 -L 1 bash -c 'run "$@"' _ &
wait; grep -h "FAIL" $D/*.txt | sort | uniq | head -40; [ -e $D/failed ] && echo "FAILED: $(tr '\n' ' ' < $D/failed)" || echo "EVERYTHING PASSED in $((SECONDS-T0))s"; [ ! -e $D/failed ]
