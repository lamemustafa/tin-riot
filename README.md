# Tin Riot

[Play Tin Riot](https://tin-riot.pages.dev/)

Six tin robots fight in an overgrown glasshouse. A match lasts two, three or five minutes. It runs in the browser on a phone or a computer. You do not need to install anything or create an account.

Tin Riot is a working name. This is the first version, and it has had very little play by real people.

## On a phone

Turn your phone sideways. Tap **Full screen** on the opening screen, in the room or from Pause. A guest can do this before the host starts. You can play directly in the browser even if it only offers **Screen tips**. For an optional view without browser bars on iPhone, [open the page as a web app in Safari](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios).

![Tin Riot on a phone in landscape, with robot choices and two play buttons](design/phone.jpg)

## How to play

| | Phone | Computer |
| --- | --- | --- |
| Move | Left thumb. Push up to fly | W A S D |
| Aim and fire | Right thumb. Push further to fire | Mouse |
| Dash and bomb | The two buttons. Two quick taps with the left thumb also dash | Shift and E |

* Aim a Kettle or Magpie at a wall. The large dot marks the first bounce. Smaller colored dots show the way out. A moving rival, shot spread and tracking can change where the shot lands.
* Run over a gun, a power-up or oil to take it. Oil repairs you.
* Broken robots drop scrap. Five scrap changes your gun and twelve changes it again. You lose half when you fall.
* Some shots follow you once a gun is fully built up. A dash shakes them off.
* Lead by three points and you wear a crown. Beating the crown pays extra.
* In the last thirty seconds every win counts double.

Hold the phone sideways. If its screen stays upright, the game turns itself, so you still hold it sideways. **Settings** has an upright view, larger or smaller buttons that you can drag to a new place, a shorter or longer thumb travel, and a left-handed layout.

After the first visit, matches against bots also work with no connection.

Sound starts with your first tap, and the speaker button turns it off.

## Play with a friend

1. Choose **Play with a friend** and send the link.
2. Your friend opens it on their own phone.
3. Start the match. Rivals fill the other four places.

The two phones talk to each other directly, so there is no game server. Public relays only introduce them. Both phones stay in the match, so keep the page open.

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
* `npm run build` writes the page into `docs/`. `npm run verify` checks that page against its sources and runs the tests. Commit both together.

## Licence

The [MIT licence](LICENSE) covers the code, the art and the sound. All art is drawn by the code and all sound is computed by it.

Two parts come from others. The lettering is [Lilita One](https://fonts.google.com/specimen/Lilita+One) under the [SIL Open Font License](public/lilita-one-LICENSE.txt). [Trystero](https://github.com/dmotz/trystero) introduces the phones. Its [MIT notices](public/code-LICENSES.txt) are included.
