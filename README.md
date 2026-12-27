# Tin Riot

[Play Tin Riot](https://tin-riot.pages.dev/)

Ten robots, one tower, and the floor is melting. Climb, shoot, and wear what you beat. A match takes about two minutes. It runs in the browser on a phone or a computer. You do not need to install anything or create an account.

Tin Riot is a working name. This version was rebuilt from nothing in December 2026 and has had very little play by real people.

![Ten robots fighting on the storeys of a scrap tower above molten metal](design/phone.jpg)

## How to play

| | Phone | Computer |
| --- | --- | --- |
| Run | Left thumb, anywhere on the left | A and D |
| Jump and fly | Push up, or flick up. Hold it to fly | W or Space |
| Drop through yellow bars | Pull down | S |
| Aim and fire | Right thumb. Push and hold to aim, or tap to shoot the nearest | Mouse |
| Dash, right through shots | Round button, or two quick taps on the left | Shift |
| Set a plate: a wall, or a floor in the air | Square button | E |
| Swap guns | The button that appears beside a gun | F |

* **The melt rises** eight times, one storey each time. A line on the wall shows how far. Touching it burns you and throws you out again.
* **Beat a robot and two parts float beside you.** Slow down, then step onto the one you want. Six fit on your body, and everybody can see them.
* **Stack one part as high as it goes** and it turns into something with a name of its own. There are eighteen to find.
* **Bodies are free for about the first minute.** After that you have one. Beat four robots and you carry a spare.
* **The crown** goes to whoever beats its owner. It mends you, and whoever has it when the free bodies end gets a spare one.
* Fire a Splitter at the floor to leap. Lob a Thumper over cover. A Needle shows its line before it fires, so dash.

**Riot** is everyone alone. **Crews** is three against three against three. **Today** is one tower with one odd rule, the same for everybody that day, and your first try counts.

## On a phone

Hold it sideways. If its screen stays upright, the game turns itself. **Settings** has an upright view, larger or smaller buttons that you can drag to a new place, a shorter or longer thumb travel, a left-handed layout, and softer flashes. Tap the full screen button on the home screen for more room. On iPhone, [open the page as a web app in Safari](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios) for a view without browser bars.

After the first visit, matches against bots also work with no connection. Sound starts with your first tap.

It should run on iOS 16 or Chrome 105 and newer. That is read from the features it uses, not tried on every phone.

## Play with a friend

1. Choose **With a friend** and send the link.
2. Your friend opens it on their own phone.
3. Pick **Same crew** or **Everyone alone** and start. Bots fill the other places.

The two phones talk to each other directly, so there is no game server. Public relays only introduce them. Keep the page open.

**If they cannot find each other**, put both phones on the same Wi-Fi, or let one phone share its hotspot. Some mobile networks do not allow a direct connection. A direct connection also means each phone can see the other's internet address, so send the link only to people you know.

## Work on the game

Players need no build tools. To change the game, use Node 22 or newer.

```sh
npm ci --ignore-scripts
npm run dev
```

The preview prints a local address and rebuilds when you save.

* [Working together](CONTRIBUTING.md) explains branches, pull requests and releases.
* [The map of the code](AGENTS.md) says where each part lives and what must stay true.
* [How the direction was chosen](design/REBUILD.md) and [the rounds of attack and repair](design/ROUNDS.md) say why the game is the way it is.
* `npm run build` writes the page into `docs/`. `npm run verify` checks that page against its sources and runs the tests. Commit both together.

## Licence

The [MIT licence](LICENSE) covers the code, the art and the sound. All art is drawn by the code and all sound is computed by it.

Two parts come from others. The lettering is [Lilita One](https://fonts.google.com/specimen/Lilita+One) under the [SIL Open Font License](public/lilita-one-LICENSE.txt). [Trystero](https://github.com/dmotz/trystero) introduces the phones. Its [MIT notices](public/code-LICENSES.txt) are included.
