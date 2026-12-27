import { createRoom, newCode, codeIn } from '../net/room.mjs'
import { createHost } from '../net/host.mjs'
import { createGuest } from '../net/guest.mjs'
import { VERSION } from '../net/wire.mjs'
import { CREW, SEATS, lineup } from './lineup.mjs'
import { LOOKS } from '../render/art.mjs'
import { RULES, TWISTS, TWIST_IDS } from '../sim/config.mjs'
import { RIVALS } from '../sim/bots.mjs'
const PATIENCE = 20000
const ADVICE = 'Still looking. Being on the same Wi-Fi, or one phone using the other as a hotspot, helps most.'
// Anything another phone sends is checked before it is used.
const name = (v, other) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, 10) : '') || other
const look = (v) => Number.isInteger(v) && v >= 0 && v < LOOKS.length ? v : 0
const color = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/.test(v) ? v : null
export function checkStart(m) {
  const crews = m.crews === true, many = crews ? CREW * 3 : RULES.robots
  if (!Array.isArray(m.players) || m.players.length !== many || !Number.isInteger(m.seed)) return null
  const players = m.players.map((p, i) => ({ id: SEATS[i], name: name(p?.name, 'Robot'), look: look(p?.look), color: color(p?.color), bot: Object.hasOwn(RIVALS, p?.bot) ? p.bot : null, team: Number.isInteger(p?.team) && p.team >= 0 && p.team < many ? p.team : i }))
  return { seed: m.seed, crews, players, twist: Object.hasOwn(TWISTS, m.twist) ? m.twist : null, n: (m.n | 0) & 255 }
}

// A page inside another page may not even look at its storage.
function shelf() { try { return globalThis.sessionStorage } catch { return null } }
// Playing with a friend: the room screen, starting, starting again, and what happens when a phone drops out.
// ui: { room(view), begin(session), end(), note(big, small), screen(), refresh() }, me() -> { name, look, heat }
export function createTogether(ui, me, { make = createRoom, store = shelf() } = {}) {
  let room = null, code = '', host = false, sides = 'crews', peer = null, friend = null, say = '', stuck = false, timer = 0, session = null, live = null, asked = false, wanted = false, born = 0, quiet = false
  const remember = (k, v) => { try { return v === undefined ? store.getItem(k) : store.setItem(k, v) } catch { return null } }
  let who = remember('riot-who'); if (!who) { who = Math.random().toString(36).slice(2, 12); remember('riot-who', who) }
  const link = () => `${location.origin}${location.pathname}#${code}`
  const mine = () => { const m = me(); return { name: name(m.name, ''), look: look(m.look), color: color(m.color) } }
  // Host first. Two people who pick the same robot get different ones, and whoever gave no name is called after theirs.
  const pair = () => {
    const both = (host ? [mine(), friend] : [friend, mine()]).map((p) => p && { ...p }), [a, b] = both
    if (a && b && a.look === b.look) b.look = (b.look + 1) % LOOKS.length
    for (const p of both) if (p) p.name ||= LOOKS[p.look].name
    if (a && b && a.name === b.name) b.name = `${b.name.slice(0, 8)} 2`
    return both
  }
  const called = () => pair()[host ? 1 : 0]?.name || 'Your friend'
  const view = () => ({ host, sides, say, stuck, link: link(), players: pair() })
  const paint = () => { if (ui.screen() === 'room') ui.room(view()) }
  const hello = (to) => room.tell({ t: 'hello', v: VERSION, who, host, born, sides, ...mine() }, to)
  function wait() {
    clearTimeout(timer); stuck = false
    if (friend) return
    say = host ? 'Send the link to your friend. Keep this page open.' : 'Looking for your friend.'
    if (!host) timer = setTimeout(() => { stuck = true; say = ADVICE; paint() }, PATIENCE)
  }
  function open(next, asHost) {
    close(); code = next; host = asHost; born = Date.now(); if (host) remember('riot-host', code)
    history.replaceState(null, '', `#${code}`)
    try { room = make(code, { join: hello, leave: gone, talk: heard, fast: (b, from) => { if (from === peer) session?.receive(b) }, trouble }) } catch { room = null; stuck = true; say = 'This browser cannot connect two phones. A newer one can.'; return ui.room(view()) }
    wait(); if (globalThis.navigator?.onLine === false) say = 'This phone has no connection. A friend needs one; the bots do not.'; ui.room(view())
  }
  function trouble(kind) {
    if (friend || kind !== 'peer-connect-failed' && kind !== 'handshake-failed') return
    stuck = true; say = `Found your friend, but the two phones could not reach each other. Join the same Wi-Fi, or let one phone use the other as a hotspot.`; paint()
  }
  function gone(from, left = false) {
    if (from !== peer) return
    const was = called(); peer = null; asked = wanted = false
    if (host) { session?.lost(); if (ui.playing()) ui.note(`${was} ${left ? 'left' : 'dropped out'}`, 'A bot has taken over') }
    else if (session) { if (left || ui.screen() !== '') { drop() ; ui.end() } else ui.note('Lost the other phone', 'Trying to get back') }
    friend = null; wait(); say = left ? `${was} left.` : `Lost touch with ${was}. Looking again.`; ui.refresh(); paint()
    if (!host && session) { clearTimeout(timer); timer = setTimeout(() => { drop(); ui.end(); stuck = true; say = ADVICE; ui.room(view()) }, 12000) }
    else if (!host) ui.room(view())
  }
  function drop() { session?.stop(); session = live = null }
  function heard(m, from) {
    if (m.t === 'hello') {
      if (m.v !== VERSION) { stuck = true; say = 'One of you has an older copy of the game. Both reload the page.'; paint(); return }
      if (host && m.host) { if (m.born < born || m.born === born && m.who < who) { host = false; remember('riot-host', ''); hello(from) } else return } // the same page opened twice: the first keeps the room
      if (!host && !m.host) return
      if (friend && from !== peer && host && m.who !== friend.who && !quiet) return room.tell({ t: 'full' }, from)
      const back = peer !== from; peer = from; friend = { name: name(m.name, ''), look: look(m.look), color: color(m.color), who: String(m.who).slice(0, 12) }
      if (!host && (m.sides === 'crews' || m.sides === 'riot')) sides = m.sides
      clearTimeout(timer); stuck = false; say = host ? `${called()} is in. Start when you like.` : `${called()} will start the match.`
      if (host && back && session && live && session.world.phase !== 'over') { live.n = (live.n + 1) & 255; session.back(live.n); room.tell({ ...live, t: 'start' }, from); ui.note(`${called()} is back`, '') }
      paint(); return
    }
    if (m.t === 'full' && !host) { stuck = true; clearTimeout(timer); say = 'Two people are already in this match. Ask for a new link.'; return paint() }
    if (from !== peer) return
    if (m.t === 'bye') return gone(from, true)
    if (m.t === 'sides' && !host && (m.v === 'crews' || m.v === 'riot')) { sides = m.v; return paint() }
    if (m.t === 'start' && !host) { const s = checkStart(m); if (!s) return; session?.stop(); asked = wanted = false; session = createGuest(s, { send }); return ui.begin(shape(session)) }
    if (m.t === 'again') { if (host && asked) return start(); wanted = true; return ui.refresh() }
    if (m.t === 'away') { quiet = !!m.on; if (ui.playing()) ui.note(quiet ? `${called()} stepped away` : `${called()} is back`, '') }
  }
  // Is the friend's robot still in a match that I am already out of?
  const still = () => { const w = session?.world; return !!(friend && w && w.phase === 'play' && w.fighters.find((f) => f.id === (host ? 'b' : 'a') && !f.out)) }
  const send = (b) => { if (peer) room?.send(b, peer) }
  // What main.mjs needs from a match, plus what the last screen's button does.
  const shape = (s) => Object.assign(s, { again })
  function start() {
    if (!host || !friend || !room) return
    session?.stop(); asked = wanted = false; const seed = (Math.random() * 1e9) | 0, crews = sides === 'crews', players = lineup(pair(), { crews })
    live = { seed, crews, players, twist: Math.random() < 0.34 ? TWIST_IDS[Math.floor(Math.random() * TWIST_IDS.length)] : null, n: ((live?.n ?? 0) + 1) & 255 }; room.tell({ t: 'start', ...live }, peer)
    session = createHost({ ...live, heat: crews ? me().heatCrews : me().heat }, { send }); ui.begin(shape(session))
  }
  function again() {
    if (!friend) { drop(); wait(); return ui.room(view()) }
    if (still()) return ui.refresh()
    if (host) return start()
    asked = true; room.tell({ t: 'again' }, peer); ui.refresh()
  }
  function close() { clearTimeout(timer); if (room) { if (peer) room.tell({ t: 'bye' }, peer); const r = room; setTimeout(() => r.close(), 150) } drop(); room = null; peer = friend = null; asked = wanted = quiet = false; say = ''; if (location.hash) history.replaceState(null, '', location.pathname + location.search) }
  return {
    get open() { return !!room }, get code() { return code }, get host() { return host }, get friend() { return friend }, get peer() { return peer },
    close, start, link,
    create: () => open(newCode(), true),
    // Someone opened a link, or reloaded the page that made it
    arrive(hash) { const c = codeIn(hash); if (c) open(c, remember('riot-host') === c); return !!c },
    sides(v) { sides = v === 'riot' ? 'riot' : 'crews'; if (peer) room.tell({ t: 'sides', v: sides }, peer); paint() },
    async share() {
      const url = link()
      try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: 'Tin Riot', text: 'Play me at Tin Riot', url }) } else { await navigator.clipboard.writeText(url); say = 'Link copied. Send it to your friend, and keep this page open.' } } catch (e) { if (e?.name !== 'AbortError') say = 'Copy the link below and send it to your friend.' }
      if (!friend) paint()
    },
    async retry() { if (!room) return; wait(); paint(); await room.again() },
    // Phones cut connections while another app is in front, and sending the link does exactly that.
    seen(visible) { if (!room) return; if (peer) room.tell({ t: 'away', on: !visible }, peer); else if (visible) { wait(); paint(); room.again() } },
    // A new name or robot while waiting
    changed() { if (!room) return; if (peer) hello(peer); if (friend) say = host ? `${called()} is in. Start when you like.` : `${called()} will start the match.`; paint() },
    // The words on the last screen's button
    get wait() { return still() ? `${called()} is still playing` : asked && friend ? `Asked ${called()}` : '' },
    get stay() { return host && still() ? `Leave, and end it for ${called()}` : '' },
    get wish() { return wanted && friend ? `${called()} wants another` : friend ? '' : 'Your friend is gone' },
  }
}
