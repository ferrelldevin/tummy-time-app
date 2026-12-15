#!/usr/bin/env bash
# Put a checked copy of the demo back on the public link (the root of gh-pages) as a new commit.
# Run from inside a gh-pages checkout: bash ../tools/scripts/restore-demo.sh demo-verified
# Used by .github/workflows/demo-restore.yml; tested by apps/web/tooling/restore-demo.test.ts.
# Never force-pushes: the version being replaced stays in the history.
set -euo pipefail

from="${1:-}"
# A name part starts with a letter or digit, and a dot only joins two parts, so "restore/.."
# and anything with a second slash, a space or a newline are refused before git sees it.
if [[ ! "$from" =~ ^(demo-verified|restore/[A-Za-z0-9][A-Za-z0-9_-]*(\.[A-Za-z0-9_-]+)*)$ ]]; then
  # The refused name is not printed: a newline in it could start a new workflow command.
  echo "::error::Only demo-verified or a restore/<name> branch can be put back." >&2
  exit 1
fi
if ! git rev-parse --verify -q origin/gh-pages >/dev/null; then
  echo "::error::Run this inside a gh-pages checkout." >&2
  exit 1
fi

git fetch --no-tags --depth=1 origin "refs/heads/${from}:refs/remotes/origin/${from}"
source_commit="$(git rev-parse --short "origin/${from}")"
replaced_commit="$(git rev-parse --short HEAD)"

# A demo always has an index.html at its root; anything else is not a demo build.
if ! git cat-file -e "origin/${from}:index.html" 2>/dev/null; then
  echo "::error::${from} (${source_commit}) has no index.html at its root, so it is not a demo build." >&2
  exit 1
fi

git read-tree -u --reset "origin/${from}"
# Pull request previews (pr-preview/, docs/demo.md) are not part of the public demo: keep them as
# they are now, so a restore neither drops open previews nor brings back closed ones.
git rm -rq --cached --ignore-unmatch -- pr-preview >/dev/null
rm -rf pr-preview
if git cat-file -e HEAD:pr-preview 2>/dev/null; then
  git checkout HEAD -- pr-preview
fi
if git diff --cached --quiet; then
  echo "The live demo already matches ${from} (${source_commit}). Nothing to do."
  exit 0
fi

git -c user.name="github-actions[bot]" \
  -c user.email="41898282+github-actions[bot]@users.noreply.github.com" \
  commit --quiet -m "Restore demo from ${from} (${source_commit}), replacing ${replaced_commit}"
git push origin HEAD:refs/heads/gh-pages
echo "Restored the demo from ${from} (${source_commit}). It shows on the link within about ten minutes."
