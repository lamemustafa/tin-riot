# Working on Tin Riot

Use Node 22 or newer and `npm ci --ignore-scripts`.

| Area | Edit here | What must stay true |
| --- | --- | --- |
| Rules, movement, the melt, parts, crown | `src/sim/world.mjs`, `move.mjs` | Plain data and seeded chance, sixty fixed steps a second. No screen, sound, clock or `Math.random` in here. |
| The tower | `src/sim/heap.mjs` | Built from a seed. From every place to stand there is a way to the roof. |
| Rivals | `src/sim/bots.mjs` | A rival returns the same input object as a thumb. It gets no extra speed, health or damage. |
| Numbers to tune | `src/sim/config.mjs` | Guns, parts, stacks, odd rules and timing live in one place. `kit()` lays the parts on the gun. |
| Drawing | `src/render/` | Reads the world and its events. Never changes them. Art is painted by code when the page loads. |
| Sound | `src/audio/` | Voices and music are computed. Nothing plays before the first tap. |
| Thumbs, menus, match screen | `src/ui/` | Works at 390 pixels wide, upright and sideways. |
| Starting and scoring a match | `src/game/` | |
| Two phones | `src/net/` | The host decides everything. The guest sends only its input and guesses its own robot. |

## Keep parallel work safe

Read [CONTRIBUTING.md](CONTRIBUTING.md) before editing. Fetch main, check for overlapping pull requests, and name the files and tests you own. Give each concurrent change a separate worktree. Keep work in src/ and public/. A build replaces the generated page in docs/. Integrate the latest source changes first and regenerate it once. Keep rooms and credentials out of logs and commits.

Changes to packet fields require a host and guest compatibility check. Check src/net/wire.mjs and the handshake in src/game/together.mjs together. Keep compatible render-only changes on the existing protocol version.

## Checks

| Question | Command |
| --- | --- |
| Is `docs/` current, and do the tests pass? | `npm run verify` |
| How do matches between rivals come out? | `node tools/match.mjs 40 5 parts` |
| How would a casual or a good player do at each level? | `node tools/player.mjs 40 casual` and `node tools/player.mjs 40 good` |
| What does it look like, without a browser? | `node tools/pictures.mjs lib=/some/folder seed=5 at=6,22,40` |
| One file that runs anywhere, for a private preview | `node tools/onepage.mjs` |

The pictures need the package `@napi-rs/canvas` installed in the folder named by `lib`. Keep it out of this repository.

The tests play two phones in one process over a link that delays, shuffles and loses packets. A real match between two phones uses public rendezvous services. Do that only for an authorized test.

Open the page with `?look` to reach the running match as `window.riot`.

No check here shows that the game is fun, and nothing here has touched a real phone. Say so when no person has played a change.

Use [PRODUCT.md](PRODUCT.md) for control and motion decisions, and add what you found and rejected to [design/ROUNDS.md](design/ROUNDS.md).
