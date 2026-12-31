# dotfiles

```
stow --no-folding .
```

## Shared agent skills

- `plan-issue` investigates the issue referenced by the current branch and
  returns a short fix plan without changing code or the tracker. It detects the
  tracker from project evidence and uses existing authenticated integrations.
- `create-course` writes a visual, self-contained HTML course with real photos
  and an SVG diagram in every module, then checks it in a headless browser.
- `open-pr` writes pull request bodies (summary visual, evidence, merge danger).
  Vendored from [mattpocock/skills](https://github.com/mattpocock/skills/tree/main/skills/engineering/pr)
  under its MIT license; to update, re-download its files and review the diff.

Each skill's source is `.agents/skills/<name>/`. Pi discovers them through
`~/.agents/skills/`; `.claude/skills/<name>` links to the same skill for
Claude Code. The `stow` command above installs them globally.

- Pi: `/skill:<name>`
- Claude Code: `/<name>`

Restart Pi after installation. In Claude Code, run `/reload-skills` if the
personal skills directory was created during the session.

## Pi work profile

Run `pi-work` from a work repo to use `~/.pi/work` instead of `~/.pi/agent`.
Use `/login` in the work profile if your provider requires it. Do not copy
personal credentials or sessions into the work profile. The profile does not
isolate inherited environment variables or restrict filesystem access.

The work profile adds the Vercel, Linear, and PostHog MCP servers
from `.pi/work/mcp.json`. They use OAuth. Sign in once per server, for example
`pi-work mcp login linear`, or use `/mcp` in a session. Tokens stay in
`~/.pi/work`, outside this repo.

`/pr-mcp` connects the Willie ops MCP server of the current worktree's PR preview
as `willie-pr`, for the current session only. It uses the staging database. The
source is `.pi/work/extensions/pr-mcp.ts`.

## Pi code blocks

Run `/blocks` to pick a fenced code block from the latest assistant reply on
this branch. Choose an action:

- **Copy to clipboard** copies the code without the Markdown fence. In a
  headless Rex session, Pi sends the text to the client using OSC 52.
- **Stage in Pi** fills the editor with a native `!` command. Review it and
  press Enter to run it. Pi shows the output in the current session.
- **Run in a new Rex split** lets you review or edit the script, then asks
  for confirmation. It opens a split to the right in the same working
  directory and keeps the output visible after exit.

Only closed `bash`, `sh`, `fish`, and `zsh` blocks offer run actions. The Rex
option appears only inside Rex. The script runs only after you submit it in
Pi or confirm it for Rex. The extension uses [Pi's extension API](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/extensions.md)
and [Rex splits](https://www.superlogical.com/rex/docs).

Source: `.pi/agent/extensions/blocks.ts`. Run `/reload` after linking it into
`~/.pi/agent/extensions/`.

## Pi adversarial review

Run `/review` to review staged, unstaged, and untracked changes, or `/review main`
to include branch changes since the merge base with a local base ref. No fetch is
performed. Run checks yourself before reviewing: the reviewer cannot execute tests.

Choose a reviewer from your scoped models (or all available authenticated models
when no scope is configured). The last selection appears first and is saved in
`~/.pi/agent/review-model.json`, which is ignored by Git. Your coding model stays
unchanged. Reviews use medium reasoning, a fresh context, repository instructions,
and only read/search tools. Extensions, MCP, skills, and prompt templates are disabled
in the review process; models supplied solely by extensions are therefore unsupported.
No implementation conversation is sent. Findings appear in the current conversation
without starting an automatic fix. Escape cancels; reviews stop after ten minutes.
The tool allowlist prevents code execution and edits, but is not a filesystem sandbox.
Avoid changing files during a review: the diff is captured once, while file reads are live.

The source is `.pi/agent/extensions/review.ts`. Install with `stow --no-folding .`,
then run `/reload` in Pi. Tests: `bun test ./.pi/agent/tests/review.test.ts`.

## Prerequisites

Most config is managed via [mise](https://mise.jdx.dev) (`mise install`), but a
few things aren't installable that way:

- **Fonts**: install `Monaspace Neon NF`. It is a Nerd Font, so it
  also covers the icon glyphs used by eza/starship/lualine. Get it from
  `monaspace-nerdfonts-*.zip` in the
  [Monaspace releases](https://github.com/githubnext/monaspace/releases). On
  Linux, copy the `Monaspace Neon/*.otf` files into `~/.local/share/fonts/` and
  run `fc-cache -f`.
- **Neovim clipboard**: In Rex or over SSH, Neovim uses OSC 52 to copy yanks
  to the client clipboard. The client terminal must support OSC 52. Outside
  Rex and SSH, Neovim uses the local clipboard provider, such as `wl-clipboard`
  (Wayland), `xclip`/`xsel` (X11), or `pbcopy` (macOS).
