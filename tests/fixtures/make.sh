#!/usr/bin/env bash
# Generates the small media files the browser tests upload. Needs ffmpeg. Output goes to tests/fixtures/out.
set -euo pipefail
out="$(cd "$(dirname "$0")" && pwd)/out"
mkdir -p "$out"
cd "$out"
# A 60 s music-like bed: a decaying 220 Hz pulse every half second.
ffmpeg -v error -y -f lavfi -i "aevalsrc=sin(2*PI*220*t)*exp(-8*mod(t\,0.5))*0.6:s=44100:d=60" -c:a libmp3lame -b:a 128k bed.mp3
# Two 10 s 1080p test clips with different frame rates, and one still.
ffmpeg -v error -y -f lavfi -i "testsrc2=size=1920x1080:rate=60:duration=10" -pix_fmt yuv420p -c:v libx264 -preset veryfast clip1.mp4
ffmpeg -v error -y -f lavfi -i "testsrc2=size=1920x1080:rate=30000/1001:duration=10" -pix_fmt yuv420p -c:v libx264 -preset veryfast clip2.mp4
ffmpeg -v error -y -f lavfi -i "testsrc=size=1920x1080:rate=1:duration=1" -frames:v 1 shot1.jpg
ls -l "$out"
