#!/bin/bash
# Runs several step files side by side, each in a fresh profile. Deletes nothing.
cd "$(dirname "$0")"
export RUN="/tmp/glide-t-$(date +%s)"
for n in "$@"; do ./run.sh "$n" 55 > "/tmp/glide-out-$n.txt" 2>&1 & done
wait
for n in "$@"; do echo "== $n"; grep -v "process_mac\|frame was disposed" "/tmp/glide-out-$n.txt"; done
echo "shots: $RUN"
