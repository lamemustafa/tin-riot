import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkStart, createTogether } from '../src/game/together.mjs'
import { newCode, codeIn } from '../src/net/room.mjs'
import { VERSION } from '../src/net/wire.mjs'

globalThis.location = { origin: 'https://x', pathname: '/', search: '', hash: '' }
globalThis.history = { replaceState() {} }
const shelf = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) } }
// Rooms that hand messages straight across, so only our own rules are tested here.
function town() {
  const rooms = []; let n = 0
  const make = (code, on) => {
    const me = { id: `p${++n}`, code, on }
    const others = (to) => rooms.filter((r) => r !== me && r.code === code && (!to || r.id === to)), copy = (v) => JSON.parse(JSON.stringify(v))
    rooms.push(me); queueMicrotask(() => { for (const r of others()) { r.on.join(me.id); on.join(r.id) } })
    return { tell: (m, to) => { for (const r of others(to)) r.on.talk(copy(m), me.id) }, send: (b, to) => { for (const r of others(to)) r.on.fast(b, me.id) }, again: async () => {}, close: () => { rooms.splice(rooms.indexOf(me), 1); for (const r of others()) r.on.leave(me.id) } }
  }
  const phone = (me = { name: '', look: 0, heat: 1 }) => {
    const p = { me, views: [], began: [], notes: [], ended: 0, on: 'room', playing: false }
    p.t = createTogether({ room: (v) => { p.view = v; p.views.push(v) }, begin: (s) => { p.session = s; p.began.push(s); p.playing = true; p.on = '' }, end: () => { p.ended++; p.playing = false; p.on = 'room' }, note: (a) => p.notes.push(a), screen: () => p.on, playing: () => p.playing, refresh() {} }, () => p.me, { make, store: shelf() })
    return p
  }
  return { phone, rooms }
}
const beat = () => new Promise((r) => setTimeout(r, 5))
async function two(a, b) { const w = town(), h = w.phone(a), g = w.phone(b); h.t.create(); g.t.arrive(`#${h.t.code}`); await beat(); return { ...w, h, g } }

test('a link code is ten plain letters and nothing else gets in', () => {
  for (let i = 0; i < 50; i++) assert.equal(codeIn(`#${newCode()}`)?.length, 10)
  for (const bad of ['', '#', '#abc', '#ABCDEFGHJ1', '#ABCDEFGHJKL', '#<script>aa']) assert.equal(codeIn(bad), null)
})
test('a bad start message is refused and a strange one is cleaned', () => {
  const players = Array.from({ length: 6 }, (_, i) => ({ name: `R${i}`, look: i, bot: i > 1 ? 'rivet' : null, team: i >> 1 }))
  assert.equal(checkStart({ seed: 1, time: 180, players }).players.length, 6)
  for (const m of [{}, { seed: 1, time: 180, players: [] }, { seed: 'x', time: 180, players }, { seed: 1, time: 1e9, players }]) assert.equal(checkStart(m), null)
  const odd = checkStart({ seed: 1, time: 180, players: players.map((p) => ({ ...p, name: 'A\u202e\u0000BCDEFGHIJKLMNOP', look: 99, bot: 'constructor' })) }).players[0]
  assert.equal(odd.name, 'ABCDEFGHIJ'); assert.equal(odd.look, 0); assert.equal(odd.bot, null)
})
test('two phones meet, and the same robot twice becomes two robots with two names', async () => {
  const { h, g } = await two()
  assert.deepEqual(h.view.players.map((p) => [p.name, p.look]), g.view.players.map((p) => [p.name, p.look]))
  assert.notEqual(h.view.players[0].look, h.view.players[1].look); assert.notEqual(h.view.players[0].name, h.view.players[1].name)
  g.me = { name: 'Bo', look: 3, heat: 1 }; g.t.changed(); assert.equal(h.view.players[1].name, 'Bo'); assert.match(h.view.say, /Bo is in/)
  h.t.close(); g.t.close()
})
test('only the host can start, both get the same match, and two humans share a team', async () => {
  const { h, g } = await two()
  g.t.start(); assert.equal(g.began.length, 0)
  h.t.start(); assert.equal(h.began.length, 1); assert.equal(g.began.length, 1)
  const f = (p) => p.session.world.fighters.map((x) => [x.id, x.name, x.team, x.look]); assert.deepEqual(f(h), f(g))
  assert.equal(f(h)[0][2], f(h)[1][2]); assert.equal(new Set(f(h).map((x) => x[2])).size, 3)
  h.t.close(); g.t.close()
})
test('everyone alone gives six sides', async () => {
  const { h, g } = await two(); h.t.sides('free'); assert.equal(g.view.sides, 'free'); h.t.start()
  assert.equal(new Set(g.session.world.fighters.map((x) => x.team)).size, 6); h.t.close(); g.t.close()
})
test('a third person is told the match is full and changes nothing', async () => {
  const { h, g, phone } = await two(); const c = phone(); c.t.arrive(`#${h.t.code}`); await beat()
  assert.match(c.view.say, /already/); assert.equal(h.t.peer, 'p2'); h.t.start(); assert.equal(c.began.length, 0); h.t.close(); g.t.close(); c.t.close()
})
test('an older copy of the game is told to reload', async () => {
  const { h, rooms } = await two(); rooms[0].on.talk({ t: 'hello', v: VERSION + 1, who: 'z' }, 'p9'); assert.match(h.view.say, /older copy/); h.t.close()
})
test('the friend leaving mid match leaves the host playing; the host leaving ends it for the friend', async () => {
  const one = await two(); one.h.t.start(); one.g.t.close(); await new Promise((r) => setTimeout(r, 200))
  assert.equal(one.h.ended, 0); assert.match(one.h.notes.at(-1), /left/); one.h.t.close()
  const b = await two(); b.h.t.start(); b.h.t.close(); await new Promise((r) => setTimeout(r, 200)); assert.equal(b.g.ended, 1); b.g.t.close()
})
test('again needs both', async () => {
  const { h, g } = await two(); h.t.start(); g.session.again(); assert.match(g.t.wait, /Asked/); assert.match(h.t.wish, /wants another/); assert.equal(h.began.length, 1)
  h.session.again(); assert.equal(h.began.length, 2); assert.equal(g.began.length, 2); h.t.close(); g.t.close()
})
test('the host picks how long the match is, and the friend is told', async () => {
  const { h, g } = await two({ name: '', look: 0, heat: 1, minutes: 5 }, { name: '', look: 1, heat: 1, minutes: 2 })
  assert.equal(h.view.minutes, 5); assert.equal(g.view.minutes, 5); h.me.minutes = 2; h.t.changed(); await beat(); assert.equal(g.view.minutes, 2)
  h.t.start(); assert.equal(g.session.world.time, 120); assert.equal(h.session.world.time, 120); h.t.close(); g.t.close()
})
test('an odd saved length falls back to three minutes', async () => {
  const { h, g } = await two({ name: '', look: 0, heat: 1, minutes: 'x' }); h.t.start(); assert.equal(g.session.world.time, 180); h.t.close(); g.t.close()
})
