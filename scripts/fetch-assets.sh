#!/usr/bin/env bash
# Copies the animated guide video (transparent WebM) into public/videos at build time.
# If you commit public/videos/mascot.webm to the repo, this script does nothing.
set -u
OUT="public/videos/mascot.webm"
mkdir -p public/videos
if [ -s "$OUT" ]; then echo "mascot.webm already present"; exit 0; fi
for URL in \
  "${MASCOT_VIDEO_URL:-}" \
  "https://www.franchisedukan.com/videos/mascot.webm" \
  "https://www.franchisedukan.com/videos/franchise_transparent%20(1).webm" \
  "https://franchisedukan-himanshus-projects-ad5d620a.vercel.app/videos/mascot.webm"; do
  [ -z "$URL" ] && continue
  if curl -fsSL --max-time 60 "$URL" -o "$OUT.tmp" && [ "$(stat -c%s "$OUT.tmp" 2>/dev/null || echo 0)" -gt 100000 ]; then
    mv "$OUT.tmp" "$OUT"; echo "Fetched mascot video from $URL"; exit 0
  fi
done
rm -f "$OUT.tmp"; echo "WARNING: mascot video not found — site will show the still image instead"; exit 0
