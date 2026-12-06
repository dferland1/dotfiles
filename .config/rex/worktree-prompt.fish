#!/usr/bin/env fish

function cancel
    rex block close -s "$REX_SESSION" "$REX_BLOCK"
    exit 0
end
trap cancel INT

set -l payload "$argv[1]"
set -l operation (printf '%s' "$payload" | jq -er '.operation')
or exit $status
if test "$operation" = create
    set -l branch (printf '%s' "$payload" | jq -r '.branch // ""')
    if test -z "$branch"
        printf 'New worktree\n\nEnter a Git branch name. Empty input or Ctrl+C cancels.\n\n'
        read -l -P 'Branch: ' branch
        or cancel
        test -n "$branch"
        or cancel
        set payload (printf '%s' "$payload" | jq -c --arg branch "$branch" '. + {branch: $branch}')
        or exit $status
    end
else
    printf 'Remove worktree at: %s\n\n' (printf '%s' "$payload" | jq -r '.cwd')
    printf 'This runs tilt down and docker compose down when their config files exist,\ncloses every pane in this tab, and removes the checkout.\nThe Git branch and named Docker volumes are kept.\n\n'
    read -l -P 'Continue? [y/N] ' confirm
    or cancel
    contains -- "$confirm" y Y
    or cancel
end

# This script and its rex do calls run on the session host, so use its config path, not the client's.
set -l config_home $HOME/.config
set -q XDG_CONFIG_HOME; and set config_home $XDG_CONFIG_HOME
set -l cwd (printf '%s' "$payload" | jq -r '.cwd')
set -l scripts (path resolve (status dirname)/../fish/scripts)

function run_worktree --argument-names config_home operation extra
    set -l args (jq -nc --arg operation "$operation" --arg config_home "$config_home" \
        --argjson extra "$extra" '{operation: $operation, config_home: $config_home} + $extra')
    or return $status
    rex do -e 'local worktree = dofile(rex.args.config_home .. "/rex/worktree.lua"); return worktree.run(rex.args)' --args "$args"
end

# Git and fish steps run here, on the session host, where cwd is valid.
cd "$cwd"
or exit $status

if test "$operation" = create
    set -l git_dir (git rev-parse --path-format=absolute --git-dir)
    or exit $status
    set -l common_dir (git rev-parse --path-format=absolute --git-common-dir)
    or exit $status
    if test "$git_dir" != "$common_dir"
        printf 'Create worktrees from the main checkout, not another worktree.\n' >&2
        exit 1
    end
    set -l branch (printf '%s' "$payload" | jq -r '.branch')
    set -l out (fish $scripts/worktree-create.fish "$branch")
    or exit $status
    run_worktree "$config_home" create (jq -nc --argjson checkout (string join \n -- $out | string collect) '{checkout: $checkout}')
else
    set -l out (fish $scripts/worktree-close.fish --prepare "$cwd")
    or exit $status
    set -l checkout (string join \n -- $out | string collect)
    set -l worktree (printf '%s' "$checkout" | jq -r '.worktree')
    set -l main_repo (printf '%s' "$checkout" | jq -r '.main_repo')
    run_worktree "$config_home" close_panes '{}'
    or exit $status
    cd "$main_repo"
    or exit $status
    fish $scripts/worktree-close.fish --remove "$worktree" >/dev/null
    or exit $status
    run_worktree "$config_home" close_window '{}'
end
