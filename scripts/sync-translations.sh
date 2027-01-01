#!/usr/bin/env bash
set -euo pipefail

readonly base_branch=staging
readonly sync_branch=translation-sync
readonly localization_dir=packages/dialtone-vue/localization
readonly bot_email='github-actions[bot]@users.noreply.github.com'
readonly translation_files=(
  "$localization_dir/de-DE.ftl"
  "$localization_dir/es-LA.ftl"
  "$localization_dir/fr-FR.ftl"
  "$localization_dir/it-IT.ftl"
  "$localization_dir/ja-JP.ftl"
  "$localization_dir/ko-KR.ftl"
  "$localization_dir/nl-NL.ftl"
  "$localization_dir/pt-BR.ftl"
  "$localization_dir/ru-RU.ftl"
  "$localization_dir/sv-SE.ftl"
  "$localization_dir/zh-CN.ftl"
)

fail() {
  printf 'Translation sync failed: %s\n' "$*" >&2
  exit 1
}

report() {
  printf '%s\n' "$*"
  if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    printf '%s\n' "$*" >> "$GITHUB_STEP_SUMMARY"
  fi
}

assert_translation_path() {
  local candidate=$1 allowed
  for allowed in "${translation_files[@]}"; do
    if [[ "$candidate" == "$allowed" ]]; then return; fi
  done
  fail "unexpected changed path: $candidate"
}

repo_root=$(git rev-parse --show-toplevel)
cd "$repo_root"
[[ -n "${GITHUB_REPOSITORY:-}" ]] || fail 'GITHUB_REPOSITORY is required.'
case "${USE_FTL_FLOW:-}" in
  true|false) ;;
  *) fail 'USE_FTL_FLOW must be true or false.' ;;
esac
checkout_status=$(git status --porcelain --untracked-files=all)
[[ -z "$checkout_status" ]] || fail 'The checkout must be clean.'

git fetch --no-tags origin "$base_branch"
readonly base_ref="refs/remotes/origin/$base_branch"
checkout_head=$(git rev-parse HEAD)
base_head=$(git rev-parse "$base_ref")
[[ "$checkout_head" == "$base_head" ]] ||
  fail 'The checkout is not current staging; rerun from staging.'

# Command-scoped identity: do not change the checkout's Git configuration.
export GIT_AUTHOR_NAME='github-actions[bot]' GIT_COMMITTER_NAME='github-actions[bot]'
export GIT_AUTHOR_EMAIL="$bot_email" GIT_COMMITTER_EMAIL="$bot_email"

remote_head=''
remote_result=''
if remote_result=$(git ls-remote --exit-code --heads origin "refs/heads/$sync_branch"); then
  remote_head=${remote_result%%$'\t'*}
  git fetch --no-tags origin "refs/heads/$sync_branch:refs/remotes/origin/$sync_branch"
  readonly sync_ref="refs/remotes/origin/$sync_branch"
  [[ "$(git rev-parse "$sync_ref")" == "$remote_head" ]] || fail 'The sync branch changed; rerun.'

  # Keep human changes for a maintainer to resolve rather than replacing them.
  branch_paths=$(git diff --name-only "$base_ref...$sync_ref")
  while IFS= read -r path; do
    [[ -z "$path" ]] || assert_translation_path "$path"
  done <<< "$branch_paths"
  authors=$(git log --format=%ae "$base_ref..$sync_ref")
  while IFS= read -r author; do
    [[ -z "$author" || "$author" == "$bot_email" ]] || fail 'The sync branch contains manual commits.'
  done <<< "$authors"
  git switch -c "$sync_branch" "$sync_ref"
  git merge --no-edit "$base_ref"
else
  remote_status=$?
  [[ "$remote_status" == 2 ]] || exit "$remote_status"
  git switch -c "$sync_branch" "$base_ref"
fi

check_output=$(cd packages/dialtone-vue && pnpm exec should-pull --use-ftl-flow "$USE_FTL_FLOW")
printf '%s\n' "$check_output"
should_pull=${check_output##*$'\n'}
case "$should_pull" in
  true)
    (cd packages/dialtone-vue && pnpm exec pull-translations --use-ftl-flow "$USE_FTL_FLOW")
    ;;
  false) ;;
  *) fail 'should-pull did not return true or false on its last line.' ;;
esac

# Check the complete worktree before staging explicit destinations.
tracked_paths=$(git diff --name-only HEAD)
untracked_paths=$(git ls-files --others --exclude-standard)
while IFS= read -r path; do
  [[ -z "$path" ]] || assert_translation_path "$path"
done <<< "$tracked_paths"$'\n'"$untracked_paths"
git add -- "${translation_files[@]}"
if git diff --cached --quiet; then
  report 'No new translation changes to commit.'
else
  diff_status=$?
  [[ "$diff_status" == 1 ]] || exit "$diff_status"
  git commit -m 'fix(dialtone-vue): NO-JIRA sync translations'
fi

# A prior run may have pushed successfully and then failed to open its PR.
# Reconcile the branch diff even when this run did not download or commit.
if git diff --quiet "$base_ref...HEAD"; then
  report 'No translation changes relative to staging; no PR needed.'
  exit 0
else
  diff_status=$?
  [[ "$diff_status" == 1 ]] || exit "$diff_status"
fi

sync_head=$(git rev-parse HEAD)
if [[ "$sync_head" != "$remote_head" ]]; then
  git push origin "HEAD:refs/heads/$sync_branch"
fi

pr_url=$(gh pr list --repo "$GITHUB_REPOSITORY" --base "$base_branch" \
  --head "$sync_branch" --state open --json url --jq '.[].url')
if [[ -n "$pr_url" ]]; then
  [[ "$pr_url" != *$'\n'* ]] || fail 'More than one open sync PR was returned.'
  report "Translation PR already open: $pr_url"
else
  pr_url=$(gh pr create --repo "$GITHUB_REPOSITORY" --base "$base_branch" \
    --head "$sync_branch" --title 'fix(dialtone-vue): NO-JIRA sync translations' \
    --body 'This PR updates published translations. Review the changes and required checks before merging.')
  [[ -n "$pr_url" ]] || fail 'GitHub returned no PR URL.'
  report "Translation PR created: $pr_url"
fi
