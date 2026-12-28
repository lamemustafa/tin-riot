# Working on Tin Riot

Use Node 22 or newer and `npm ci --ignore-scripts`.

| Area | Edit here | What must stay true |
| --- | --- | --- |
| Rules, guns, power-ups, movement | `src/sim/` | Plain data and seeded chance, sixty fixed steps a second. No screen, sound, clock or `Math.random` in here. |
| Rivals | `src/sim/bots.mjs` | A rival returns the same input object as a thumb. It gets no extra speed, health or damage. |
| Numbers to tune | `src/sim/config.mjs` | Guns, power-ups and rules live in one place. |
| Drawing | `src/render/` | Reads the world and its events. Never changes them. Art is painted by code when the page loads. |
| Sound | `src/audio/` | Voices are computed. Nothing plays before the first tap. |
| Thumbs, menus, match screen | `src/ui/` | Works at 390 pixels wide, upright and sideways. |
| Starting and scoring a match | `src/game/` | |
| Two phones | `src/net/` | The host decides everything. The guest sends only its input. |

## Keep parallel work safe

Read [CONTRIBUTING.md](CONTRIBUTING.md) before editing. Fetch main, check for overlapping pull requests, and name the files and tests you own. Give each concurrent change a separate worktree. Keep work in src/ and public/. A build replaces the generated page in docs/. Integrate the latest source changes first and regenerate it once. Keep rooms and credentials out of logs and commits.

Changes to packet fields require a host and guest compatibility check. Check src/net/wire.mjs and the handshake in src/game/together.mjs together. Keep compatible render-only changes on the existing protocol version.

## Checks

| Question | Command |
| --- | --- |
| Is `docs/` current, and do the tests pass? | `npm run verify` |
| How do matches between rivals come out? | `node tools/match.mjs` |
| Can players tap Pause, turn the phone and enter or leave full screen? | `node tools/phone.mjs chromium` and `node tools/phone.mjs webkit` |
| Does a whole match work in a browser? | `node tools/play.mjs webkit held` |
| Can two browsers join one match? | `node tools/pair.mjs chromium webkit` |
| What if the friend never comes, or leaves? | `node tools/apart.mjs` |
| How long does a frame take? | `node tools/speed.mjs` |

The four sizes are held, wide, small and upright. Omit the size to run all four. Pair and disconnect tests connect to public rendezvous services. Run them only for an authorized multiplayer test with disposable browsers.

The browser checks need Playwright with Chromium and WebKit, and `npm run dev` running. Always open a browser through `tools/browser.mjs`. It keeps tests silent.

No check here shows that the game is fun. Say so when no person has played a change.

Use [PRODUCT.md](PRODUCT.md) for control and motion decisions. After changing the renderer, run `node tools/aim.mjs` and `CALM=1 node tools/aim.mjs` against the development page. These checks isolate changes in the WebGL camera while a robot stays still. Also play a full match with a moving robot. Camera tracking and physical recoil matter there.
