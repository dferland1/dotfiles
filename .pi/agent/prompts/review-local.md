---
description: Open a local tuicr review in a Rex pane beside Pi
argument-hint: "[git revision range]"
---
Open an interactive review pane for me, not an agent-authored code review. Review the current Git repository. The requested scope is `${@:-working tree}`. Use `-w` for the working tree, or `-r` with the requested Git revision range as a single argument. If the working tree is clean, tell me and suggest an explicit range instead of silently changing the scope.

Load the Rex skill and confirm the target pane. Use the installed tuicr binary from `mise where github:agavra/tuicr@latest`; do not install or upgrade anything. Open a right-hand Rex split from the repository root. For example, for the working tree in fish:

```fish
set -l tuicr (mise where github:agavra/tuicr@latest)/tuicr
rex split -b "$REX_BLOCK" --split=right --ratio 63 --label 'tuicr Review' -c "$repo" --shell=none --json -- /usr/bin/env PATH=/usr/bin:/bin "$tuicr" --no-update-check -w
```

For the `tuicr review` commands below, use `/usr/bin/env PATH=/usr/bin:/bin "$tuicr"` in place of `tuicr`. This avoids a blocking `glab` probe in tuicr 0.31.0 on `david-server`. In the example, `$repo` is the absolute repository root. If Rex cannot identify the current pane, ask which pane to use rather than opening one elsewhere.

Verify the split with `rex capture` and identify the matching session with `tuicr review list --repo "$repo"`. Tell me to press `c` on a diff line to comment and use `:w` to save. End the turn without waiting for me to finish.

When I say the comments are ready, read them using `tuicr review comments --repo "$repo" --session "$slug"`. If the session is ambiguous, ask which one to read. Do not create comments on my behalf or post anything to a forge.
