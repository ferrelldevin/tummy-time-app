#!/usr/bin/env bash
# Waits until the live demo serves the same index.html as a local copy of the gh-pages branch.
# GitHub Pages takes a minute or so to publish a push, and its cache holds a page for up to ten
# minutes; a query string that changes on every try asks past that cache.
# Usage: scripts/wait-for-live.sh <live url ending in /> <local index.html> [minutes, default 20]
set -euo pipefail

url="${1:?live url}"
local_index="${2:?local index.html}"
minutes="${3:-20}"

want="$(sha256sum "$local_index" | cut -d' ' -f1)"
deadline=$(( $(date +%s) + minutes * 60 ))
try=0
while :; do
  try=$(( try + 1 ))
  got="$(curl -fsSL --max-time 20 "${url}index.html?live-check=$(date +%s)-${try}" | sha256sum | cut -d' ' -f1 || true)"
  if [ "$got" = "$want" ]; then
    echo "The live demo shows this version (try ${try})."
    exit 0
  fi
  if [ "$(date +%s)" -ge "$deadline" ]; then
    echo "::error::After ${minutes} minutes the live demo still does not show this version."
    exit 1
  fi
  sleep 20
done
