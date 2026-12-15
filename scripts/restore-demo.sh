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

# A demo always has an index.html at its root; anything else is not a demo build.
if ! git cat-file -e "origin/${from}:index.html" 2>/dev/null; then
  echo "::error::${from} (${source_commit}) has no index.html at its root, so it is not a demo build." >&2
  exit 1
fi

# The demo itself: everything at the root of a commit except pr-preview/ (pull request previews).
demo_of() { git ls-tree "$1" | grep -v $'\tpr-preview$' || true; }

# Optional, for the live check's automatic put-back: ONLY_IF_LIVE_IS=<commit> means "only if the
# demo on the link is still that commit's demo". If a newer demo was published meanwhile, it gets
# its own check, so nothing is put back and the script exits with 3. A new preview alone does not
# count. The commit must already be fetched.
only_if="${ONLY_IF_LIVE_IS:-}"
if [ -n "$only_if" ] && ! [[ "$only_if" =~ ^[0-9a-f]{40}$ ]]; then
  echo "::error::ONLY_IF_LIVE_IS must be a full commit id." >&2
  exit 1
fi
# Without the commit here, the comparison below would see "different" and put nothing back.
if [ -n "$only_if" ] && ! git cat-file -e "${only_if}^{commit}" 2>/dev/null; then
  echo "::error::ONLY_IF_LIVE_IS ${only_if::7} is not fetched; fetch it first." >&2
  exit 1
fi

# Pull request previews push to gh-pages often (demo-preview.yml). If one lands between our fetch
# and our push, git refuses ours as out of date: start again from the newest gh-pages, up to three
# times. If the demo itself changed in between, stop rather than put back over a new publish.
first_demo=""
for attempt in 1 2 3; do
  # "+": in a shallow checkout git cannot see that the newer tip follows the old one.
  git fetch --no-tags --depth=1 origin +refs/heads/gh-pages:refs/remotes/origin/gh-pages
  git reset -q --hard origin/gh-pages
  demo_now="$(demo_of HEAD)"
  if [ "$attempt" = 1 ]; then
    first_demo="$demo_now"
    if [ -n "$only_if" ] && [ "$demo_now" != "$(demo_of "$only_if")" ]; then
      echo "The demo on the link is no longer ${only_if::7}'s; a newer publish gets its own check. Nothing put back."
      exit 3
    fi
  elif [ "$demo_now" != "$first_demo" ]; then
    if [ -n "$only_if" ]; then
      echo "The demo on the link is no longer ${only_if::7}'s; a newer publish gets its own check. Nothing put back."
      exit 3
    fi
    echo "::error::The demo itself was published again while this ran. Nothing was put back; look at the new version, then run this again if it is still needed." >&2
    exit 1
  fi
  replaced_commit="$(git rev-parse --short HEAD)"

  git read-tree -u --reset "origin/${from}"
  # Pull request previews (pr-preview/) are not part of the public demo: keep them as they are
  # now, so a restore neither drops open previews nor brings back closed ones.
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
  if git push origin HEAD:refs/heads/gh-pages; then
    echo "Restored the demo from ${from} (${source_commit}) on try ${attempt}. It shows on the link within about ten minutes."
    exit 0
  fi
  echo "The push was refused, most likely because gh-pages moved while this ran (a pull request preview); trying again."
done
echo "::error::The push was refused three times (gh-pages kept moving, or this token cannot push); the demo was not put back." >&2
exit 1
