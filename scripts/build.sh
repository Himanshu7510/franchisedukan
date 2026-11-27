#!/usr/bin/env bash
# Vercel build: fetch the guide video and minify CSS/JS in place (source files in git stay readable)
set -u
bash scripts/fetch-assets.sh
if [ -x node_modules/.bin/esbuild ]; then
  for f in public/css/style.css public/css/admin.css public/js/main.js; do
    node_modules/.bin/esbuild "$f" --minify --log-level=warning --outfile="$f" --allow-overwrite && echo "minified $f"
  done
fi
exit 0
