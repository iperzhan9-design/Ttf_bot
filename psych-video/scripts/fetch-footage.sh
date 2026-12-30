#!/usr/bin/env bash
# Downloads Pexels stock clips and cuts them into 1080x1920 / 30 fps segments.
set -euo pipefail
cd "$(dirname "$0")/.."
RAW=$(mktemp -d); trap 'rm -rf "$RAW"' EXIT
OUT=public/footage; mkdir -p "$OUT"
get() { [ -f "$RAW/$1.mp4" ] || curl -sfL -o "$RAW/$1.mp4" "https://videos.pexels.com/video-files/$1/$2.mp4"; }
get 7271365 7271365-hd_1080_1920_25fps
get 20042308 20042308-hd_1080_1920_30fps
get 7424116 7424116-uhd_2160_3840_30fps
get 7280524 7280524-hd_1080_1920_25fps
get 6716513 6716513-hd_1080_2048_25fps
get 7280177 7280177-hd_1080_1920_25fps
get 8134637 8134637-hd_1080_2048_25fps
get 8557555 8557555-hd_1080_1920_24fps
get 6608989 6608989-hd_1080_1920_25fps
get 7681927 7681927-hd_1080_1920_25fps
FIT="scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920"
# cut <id> <start> <duration> <name> [extra filter applied first]
cut() {
  ffmpeg -v error -y -ss "$2" -i "$RAW/$1.mp4" -t "$3" -an -vf "${5:+$5,}$FIT,fps=30" \
    -c:v libx264 -preset fast -crf 18 -g 15 -pix_fmt yuv420p "$OUT/$4.mp4"
}
cut 7271365 4.2 1.8 mirror_look
cut 7271365 13.6 1.8 mirror_down
cut 20042308 1.0 2.2 eye
cut 7424116 5.6 3.0 couple_wide
cut 7424116 3.0 3.0 critic "crop=iw*0.56:ih*0.56:iw*0.44:ih*0.24"
cut 7424116 8.8 3.6 target "crop=iw*0.56:ih*0.56:0:ih*0.24"
cut 7280524 9.0 3.4 sit
cut 6716513 0.0 3.4 cry
cut 7280177 8.0 3.4 corner
cut 6716513 13.0 3.4 cry_hand
cut 8134637 10.0 5.0 sign1
cut 8557555 0.5 5.0 sign2
cut 6608989 1.0 5.0 sign3
cut 7271365 13.8 3.4 before
cut 7271365 6.4 5.4 after
cut 7681927 9.0 4.4 walk
