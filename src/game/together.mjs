import { createRoom, newCode, codeIn } from '../net/room.mjs'
import { createHost } from '../net/host.mjs'
import { createGuest } from '../net/guest.mjs'
import { VERSION } from '../net/wire.mjs'
import { lineup } from './lineup.mjs'
import { LOOKS } from '../render/paint.mjs'
import { RIVALS } from '../sim/bots.mjs'
const PATIENCE = 20000
const ADVICE = 'Still looking. Being on the same Wi-Fi, or one phone using the other as a hotspot, helps most.'
// Anything another phone sends is checked before it is used.
const name = (v, other) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, 10) : '') || other
const look = (v) => Number.isInteger(v) && v >= 0 && v < LOOKS.length ? v : 0
export function checkStart(m) {
  if (!Array.isArray(m.players) || m.players.length !== 6 || !Number.isInteger(m.seed) || !(m.time >= 10 && m.time <= 600)) return null
  const players = m.players.map((p, i) => ({ id: 'abcdefg'[i], name: name(p?.name, 'Robot'), look: look(p?.look), bot: Object.hasOwn(RIVALS, p?.bot) ? p.bot : null, team: Number.isInteger(p?.team) && p.team >= 0 && p.team < 6 ? p.team : i }))
  return { seed: m.seed, time: m.time, players }
}

// Playing with a friend: the room screen, starting, starting again, and what happens when a phone drops out.
// ui: { room(view), begin(session), end(), note(big, small), screen(), refresh() }, me() -> { name, look, heat }
export function createTogether(ui, me, { make = createRoom, time = 0, store = globalThis.sessionStorage } = {}) {
  let room = null, code = '', host = false, sides = 'team', peer = null, friend = null, say = '', stuck = false, timer = 0, session = null, live = null, asked = false, wanted = false, theirs = 0, born = 0, quiet = false
  const remember = (k, v) => { try { return v === undefined ? store.getItem(k) : store.setItem(k, v) } catch { return null } }
  let who = remember('riot-who'); if (!who) { who = Math.random().toString(36).slice(2, 12); remember('riot-who', who) }
  const link = () => `${location.origin}${location.pathname}#${code}`
  const mine = () => { const m = me(); return { name: name(m.name, ''), look: look(m.look) } }
  // Host first. Two people who pick the same robot get different ones, and whoever gave no name is called after theirs.
  const pair = () => {
    const both = (host ? [mine(), friend] : [friend, mine()]).map((p) => p && { ...p }), [a, b] = both
    if (a && b && a.look === b.look) b.look = (b.look + 1) % LOOKS.length
    for (const p of both) if (p) p.name ||= LOOKS[p.look].name
    if (a && b && a.name === b.name) b.name = `${b.name.slice(0, 8)} 2`
    return both
  }
  const called = () => pair()[host ? 1 : 0]?.name || 'Your friend'
  // The host picks how long a match is; the guest is told.
  const length = () => time || (Number(me().minutes) || 3) * 60
  const view = () => ({ host, sides, minutes: host ? length() / 60 : theirs, say, stuck, link: link(), players: pair() })
  const paint = () => { if (ui.screen() === 'room') ui.room(view()) }
  const hello = (to) => room.tell({ t: 'hello', v: VERSION, who, host, born, sides, time: host ? length() : 0, ...mine() }, to)
  function wait() {
    clearTimeout(timer); stuck = false
    if (friend) return
    say = host ? 'Send the link to your friend. Keep this page open.' : 'Looking for your friend.'
    if (!host) timer = setTimeout(() => { stuck = true; say = ADVICE; paint() }, PATIENCE)
  }
  function open(next, asHost) {
    close(); code = next; host = asHost; born = Date.now(); if (host) remember('riot-host', code)
    history.replaceState(null, '', `#${code}`)
    room = make(code, { join: hello, leave: gone, talk: heard, fast: (b, from) => { if (from === peer) session?.receive(b) }, trouble })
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
      const back = peer !== from; peer = from; friend = { name: name(m.name, ''), look: look(m.look), who: String(m.who).slice(0, 12) }
      if (!host && (m.sides === 'team' || m.sides === 'free')) sides = m.sides
      if (!host) theirs = m.time >= 60 && m.time <= 600 ? Math.round(m.time / 60) : 0
      clearTimeout(timer); stuck = false; say = host ? `${called()} is in. Start when you like.` : `${called()} will start the match.`
      if (host && back && session && live && session.world.phase !== 'over') { session.back(); room.tell({ ...live, t: 'start' }, from); ui.note(`${called()} is back`, '') }
      paint(); return
    }
    if (m.t === 'full' && !host) { stuck = true; clearTimeout(timer); say = 'Two people are already in this match. Ask for a new link.'; return paint() }
    if (from !== peer) return
    if (m.t === 'bye') return gone(from, true)
    if (m.t === 'sides' && !host && (m.v === 'team' || m.v === 'free')) { sides = m.v; return paint() }
    if (m.t === 'start' && !host) { const s = checkStart(m); if (!s) return; session?.stop(); asked = wanted = false; session = createGuest(s, { send }); return ui.begin(shape(session)) }
    if (m.t === 'again') { if (host && asked) return start(); wanted = true; return ui.refresh() }
    if (m.t === 'away') { quiet = !!m.on; if (ui.playing()) ui.note(quiet ? `${called()} stepped away` : `${called()} is back`, '') }
  }
  const send = (b) => { if (peer) room?.send(b, peer) }
  // What main.mjs needs from a match, plus what the last screen's button does.
  const shape = (s) => Object.assign(s, { again })
  function start() {
    if (!host || !friend || !room) return
    session?.stop(); asked = wanted = false; const seed = (Math.random() * 1e9) | 0, players = lineup(pair(), { sides, seed })
    live = { seed, time: length(), players }; room.tell({ t: 'start', ...live }, peer)
    session = createHost({ ...live, heat: me().heat }, { send }); ui.begin(shape(session))
  }
  function again() {
    if (!friend) { drop(); wait(); return ui.room(view()) }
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
    sides(v) { sides = v === 'free' ? 'free' : 'team'; if (peer) room.tell({ t: 'sides', v: sides }, peer); paint() },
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
    get wait() { return asked && friend ? `Asked ${called()}` : '' },
    get wish() { return wanted && friend ? `${called()} wants another` : friend ? '' : 'Your friend is gone' },
  }
}
