#!/bin/bash
# usage: test/run.sh <steps name>   runs in an isolated profile under /tmp/glide-t
cd "$(dirname "$0")/.."; N=$1; R="${RUN:-/tmp/glide-t-solo}/$N"; mkdir -p $R/dl
export GLIDE_TEST="$PWD/test/drive.js" STEPS="$PWD/test/$N.js" GLIDE_DATA=$R/data GLIDE_DOWNLOADS=$R/dl OUT=$R/shots
node_modules/electron/dist/Electron.app/Contents/MacOS/Electron . > $R/log.txt 2>&1 & P=$!
for i in $(seq 1 ${2:-80}); do kill -0 $P 2>/dev/null || break; sleep 1; done
kill $P 2>/dev/null && echo "TIMED OUT"; grep -v '^$' $R/log.txt | cut -c1-300 | head -80
