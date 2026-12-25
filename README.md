# tern-review

Review GitHub PRs yourself, with Claude beside you. It's a Claude Code plugin for
people who work in Tern, based on Zach Daniel's
[rex-review](https://github.com/zachdaniel/rex-review).

`/tern-review:pr <PR number or URL>` opens the PR in a browser block on the right
two thirds of the tab. If Claude shares its tab with other panes, it moves to a tab
of its own first and they stay where they are. Then:

- **Ask about code.** Select something in the PR, click **Ask Claude**, and type a
  question. Claude gets the file, the lines and the text you selected.
- **Get walked through it.** Say "walk me through this PR". Claude explains the
  problem, shows how the code worked before, then goes through the change step by
  step, scrolling the page to each part. Click **Next** or say "next".
- **Finish.** Say you're done and Claude's pane goes back where it was.

Claude doesn't post to GitHub unless you ask it to.

## Requirements

- Claude Code running inside Tern, in a window on the same machine (tested with
  Tern 1.0.2 on macOS)
- The GitHub CLI, logged in (`gh auth login`)
- Node 22 or newer

Tern keeps pages that agents open in a separate store, so sign in to GitHub once in
the PR's block. Private repos need it, and GitHub limits signed-out visitors. To use
the login your own browser blocks have instead, ask Claude to open the PR with the
shared profile.

## Install

In Claude Code:

    /plugin marketplace add darlanjunior/tern-review
    /plugin install tern-review@tern-review

To update:

    /plugin marketplace update tern-review

## How it works

- `open.mjs` opens the PR and arranges the panes.
- `watch.mjs` runs in the background. It puts `page.js` in the page's isolated
  world with `tern browser`, waits there for a question or a button, and types
  questions into Claude's pane with `tern send`.
- `tour.mjs` checks a walkthrough against the diff and moves through it.
- `layout.mjs` moves panes. Tern's command line can't set a split's size, so it
  drags the divider through `tern ctl`.

## License

MIT. Parts are from rex-review, © Zach Daniel.
