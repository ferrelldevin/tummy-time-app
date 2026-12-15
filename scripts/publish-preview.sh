#!/usr/bin/env bash
# Puts one pull request's demo build at pr-preview/pr-<number>/ on the gh-pages branch, or takes
# it away, as a new commit. Run from a checkout of gh-pages. The rest of the branch (the public
# demo at its root) is never touched.
# Usage: publish-preview.sh publish <pr number> <built demo folder>
#        publish-preview.sh remove  <pr number>
set -euo pipefail

action="${1:-}"
number="${2:-}"
source_dir="${3:-}"

if ! [[ "$number" =~ ^[1-9][0-9]{0,6}$ ]]; then
  echo "::error::The pull request number must be a plain number."
  exit 1
fi
case "$action" in
  publish)
    if [ ! -f "${source_dir}/index.html" ]; then
      echo "::error::No index.html in the built folder; nothing to publish."
      exit 1
    fi
    source_dir="$(cd "$source_dir" && pwd)"
    ;;
  remove) ;;
  *)
    echo "::error::The first word must be publish or remove."
    exit 1
    ;;
esac

git rev-parse --verify -q origin/gh-pages >/dev/null || {
  echo "::error::Run this from a checkout of the gh-pages branch."
  exit 1
}

folder="pr-preview/pr-${number}"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"

# Another writer can push between our fetch and our push; git then refuses ours as out of date.
# Start again from the newest gh-pages, up to three times.
for attempt in 1 2 3; do
  # "+": in a shallow checkout git cannot see that the newer tip follows the old one.
  git fetch --no-tags --depth=1 origin +refs/heads/gh-pages:refs/remotes/origin/gh-pages
  git reset -q --hard origin/gh-pages
  rm -rf "$folder"
  if [ "$action" = publish ]; then
    mkdir -p "$folder"
    cp -R "${source_dir}/." "$folder/"
    message="Preview for pull request ${number}"
  else
    message="Remove the preview for pull request ${number}"
  fi
  # Only when there is something under pr-preview/ (now or in the last commit): git refuses a
  # path that matches nothing, which happens when a pull request with no preview closes.
  if [ -e pr-preview ] || git cat-file -e HEAD:pr-preview 2>/dev/null; then
    git add -A -- pr-preview
  fi
  if git diff --cached --quiet; then
    echo "Nothing to do: the preview for pull request ${number} is already as asked."
    exit 0
  fi
  git commit -q -m "$message"
  if git push origin HEAD:refs/heads/gh-pages; then
    echo "Done on try ${attempt}."
    exit 0
  fi
  echo "The push was refused, most likely because gh-pages moved while this ran; trying again."
done
echo "::error::The push was refused three times (gh-pages kept moving, or this token cannot push); the preview was not changed."
exit 1
