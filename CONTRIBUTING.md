# Working together on Tin Riot

Each merge to `main` publishes `docs/` to [Cloudflare Pages](https://tin-riot.pages.dev/) and the [GitHub Pages mirror](https://lamemustafa.github.io/tin-riot/). Share the Cloudflare link with new players. Each address has its own local preferences and match record. Send each change as a pull request.

## Make a change

1. **Say what you are taking.** Open an issue or a draft pull request early, so two people do not change the same part.
2. **Start fresh.** Run `git fetch`, then `git switch -c short-name origin/main`. Use one branch for one change.
3. **Play it.** Run `npm run dev` and try the change on a phone if you can. Feel comes first here.
4. **Build and check.** Run `npm run build` and `npm run verify`. Commit `docs/` with its sources.
5. **Open the pull request.** Say what players will notice and what you did not check. Add a picture if the screen changed.

GitHub requires an up-to-date branch, the verify check and resolved review conversations. A contributor needs one approval. A repository administrator may skip the approval on a pull request. Neither can skip the check or push straight to main. Merge by squash.

The owner decides when a change is released. Do not merge someone else's pull request unless they asked you to.

## When two branches overlap

`docs/` is generated, so do not merge it by hand. Bring in `main`, settle the source files, then run `npm run build` and `npm run verify`.

For two people or agents working at once, start the second job in a separate directory.

```sh
git fetch origin main
git worktree add -b game/short-name ../tin-short-name origin/main
cd ../tin-short-name
npm ci --ignore-scripts
PORT=4481 npm run dev
```

Use that port for browser tests, for example `node tools/play.mjs chromium wide http://127.0.0.1:4481/`. Check the new page after a merge. A rollback is a pull request that reverts the source change and rebuilds the page.

## What we look for

* A new player understands the screen at once, on a phone, with two thumbs.
* You can see, hear and feel what a gun or power-up does.
* Standing still loses.
* Art and sound are our own. Do not add kits, or copy another game's names, characters, levels or look.

## Working with coding agents

An agent follows the same steps. You answer for what your agent opens, so read the change first. Say which checks were automated and whether a person played it.

## Keep private things private

This repository is public. Never commit room links, logs or credentials. To keep your email address out of the history, turn on **Keep my email addresses private** in your [GitHub email settings](https://github.com/settings/emails) and commit with the address shown there.
