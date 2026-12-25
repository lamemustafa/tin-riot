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

## Checks

| Question | Command |
| --- | --- |
| Is `docs/` current, and do the tests pass? | `npm run verify` |
| How do matches between rivals come out? | `node tools/match.mjs` |
| Does a whole match work in a browser? | `node tools/play.mjs webkit tall` |
| Can two browsers join one match? | `node tools/pair.mjs chromium webkit` |
| What if the friend never comes, or leaves? | `node tools/apart.mjs` |
| How long does a frame take? | `node tools/speed.mjs` |

The browser checks need Playwright with Chromium and WebKit, and `npm run dev` running. Always open a browser through `tools/browser.mjs`. It keeps tests silent.

No check here shows that the game is fun. Say so when no person has played a change.
