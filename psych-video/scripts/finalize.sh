#!/usr/bin/env bash
# Cuts the AAC encoder padding so the container is exactly 50.000 s.
set -euo pipefail
cd "$(dirname "$0")/.."
ffmpeg -v error -y -i out/psych.mp4 -c:v copy -af "atrim=0:50" -c:a aac -b:a 256k -t 50 -movflags +faststart out/psych_50s.mp4
