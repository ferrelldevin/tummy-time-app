#!/usr/bin/env bash
# Posts the preview link on a pull request, or updates the one already posted, so the pull
# request carries one comment that always names the newest build. Run by demo-preview.yml.
# Usage: preview-comment.sh <pr number> <commit> <preview url>   (needs GH_TOKEN, GITHUB_REPOSITORY)
set -euo pipefail

number="${1:?pr number}"
commit="${2:?commit}"
url="${3:?preview url}"
[[ "$number" =~ ^[1-9][0-9]*$ ]] || { echo "::error::bad pull request number"; exit 1; }
[[ "$commit" =~ ^[0-9a-f]{40}$ ]] || { echo "::error::bad commit"; exit 1; }
[[ "$url" =~ ^https://[a-z0-9.-]+/[A-Za-z0-9./_-]*$ ]] || { echo "::error::bad url"; exit 1; }

marker="<!-- demo-preview -->"
body="${marker}
**Demo preview:** ${url}

Built from ${commit:0:7}, with the branch it will merge into merged in. GitHub Pages can take a minute or two to show a new build. This is the demo build (sample data, nothing saved to a server); the public demo is not changed. The preview is removed when this pull request closes."

existing="$(gh api --paginate "repos/${GITHUB_REPOSITORY}/issues/${number}/comments?per_page=100" \
  --jq ".[] | select(.user.login == \"github-actions[bot]\" and (.body | startswith(\"${marker}\"))) | .id" | sed -n 1p)"
if [ -n "$existing" ]; then
  gh api -X PATCH "repos/${GITHUB_REPOSITORY}/issues/comments/${existing}" -f body="$body" >/dev/null
  echo "Updated the preview comment."
else
  gh api -X POST "repos/${GITHUB_REPOSITORY}/issues/${number}/comments" -f body="$body" >/dev/null
  echo "Posted the preview comment."
fi
echo "Preview: ${url}" >> "${GITHUB_STEP_SUMMARY:-/dev/null}"
