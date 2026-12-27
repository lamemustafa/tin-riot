import test from 'node:test'
import assert from 'node:assert/strict'
import { lineup } from '../src/game/lineup.mjs'
import { createHost } from '../src/net/host.mjs'
import { createGuest } from '../src/net/guest.mjs'
import { packThumbs, readThumbs, readPicture, round } from '../src/net/wire.mjs'
import { createMinds, think } from '../src/sim/bots.mjs'
import { fighter } from '../src/sim/world.mjs'

// Two phones in one process, with a link that delays, shuffles and loses packets.
function pair({ delay = 0, jitter = 0, loss = 0, seed = 5, drive } = {}) {
  let r = 1; const dice = () => (r = (r * 16807) % 2147483647) / 2147483647
  const wires = { host: [], guest: [] }; let step = 0, largest = 0, sent = 0, down = false
  const send = (to) => (buffer) => { largest = Math.max(largest, buffer.byteLength); sent += buffer.byteLength; if (!down && dice() >= loss) wires[to].push([step + delay + Math.floor(dice() * (jitter + 1)), buffer]) }
  const players = lineup([{ name: 'One', look: 0 }, { name: 'Two', look: 1 }], { crews: true })
  const host = createHost({ players, seed, heat: 3, crews: true }, { send: send('guest') }), guest = createGuest({ players, seed, crews: true }, { send: send('host') })
  const seen = { host: [], guest: [] }
  const deliver = (to, who) => { const due = wires[to].filter((w) => w[0] <= step); wires[to] = wires[to].filter((w) => w[0] > step); for (const [, b] of due) who.receive(b) }
  return {
    host, guest, seen, get largest() { return largest }, get sent() { return sent }, get step() { return step }, cut(v) { down = v },
    run(steps, each) { for (let i = 0; i < steps; i++) { step++; deliver('host', host); deliver('guest', guest); seen.host.push(...host.tick({})); seen.guest.push(...guest.tick(drive ? drive(step, guest) : {})); each?.(step) } },
  }
}
const busy = (n) => ({ mx: Math.sin(n / 47), my: 0, up: Math.sin(n / 31) > .1, ax: Math.cos(n / 60), ay: Math.sin(n / 60), fire: n % 90 > 30, dash: n % 130 === 0, plate: n % 400 === 5, take: false, assist: 1 })

test('thumbs survive the trip exactly', () => {
  const list = [3, 4, 5].map((seq) => ({ seq, input: round(busy(seq * 40)) })), back = readThumbs(packThumbs(9, list))
  assert.equal(back.seen, 9); assert.deepEqual(back.list, list)
})
test('on a clean link my own robot is where the host has it', () => {
  const p = pair({ delay: 3, drive: busy }); let worst = 0, sum = 0, n = 0
  const mine = new Map()
  p.run(1400, () => { const h = fighter(p.host.world, 'b'); mine.set(p.host.world.tick, [h.x, h.y]); if (p.host.world.phase === 'play' && h.dead <= 0 && !h.out) { sum += p.guest.offset; n++; worst = Math.max(worst, p.guest.offset) } })
  assert.ok(n > 400, `only ${n} steps alive`); assert.ok(sum / n < 6, `average correction ${sum / n}`)
  console.log(`# clean: average correction ${(sum / n).toFixed(2)}, worst ${worst.toFixed(0)}, largest message ${p.largest}`)
})
test('a poor link still gives a full match, the same score and every event once', () => {
  const p = pair({ delay: 5, jitter: 4, loss: .08, drive: busy }); let sum = 0, n = 0, jumps = 0, last = null
  p.run(60 * 200, () => { const g = p.guest.mine; if (g.dead <= 0 && !g.out && p.guest.world.phase === 'play') { sum += p.guest.offset; n++; if (last && Math.hypot(g.x - last[0], g.y - last[1]) > 60) jumps++; last = [g.x, g.y] } else last = null })
  assert.equal(p.host.world.phase, 'over'); assert.equal(p.guest.world.phase, 'over')
  for (const f of p.host.world.fighters) { const g = fighter(p.guest.world, f.id); assert.deepEqual([g.kos, g.falls, g.out, g.parts], [f.kos, f.falls, f.out, f.parts], f.id) }
  const count = (list, k) => list.filter((e) => e.k === k).length
  for (const k of ['beat', 'spawn', 'take', 'bolt', 'siren', 'over', 'burst']) assert.equal(count(p.seen.guest, k), count(p.seen.host, k), k)
  assert.ok(sum / n < 12, `average correction ${sum / n}`); assert.ok(jumps <= 6, `${jumps} jumps`)
  console.log(`# poor: average correction ${(sum / n).toFixed(2)}, jumps ${jumps}, shown ${p.guest.late.toFixed(1)} steps late, largest ${p.largest} bytes, ${(p.sent / p.step * 60 / 1024).toFixed(0)} KB/s both ways`)
})
test('shots leave my gun at once, and only once', () => {
  const p = pair({ delay: 6, seed: 6, drive: (n) => ({ ...busy(1), mx: 0, my: 0, fire: n > 240 }) }); let first = 0
  p.run(236); const before = p.seen.guest.length
  p.run(60, (s) => { if (!first && p.guest.world.shots.some((q) => q.by === 'b')) first = s })
  assert.ok(first && first <= 242, `first shot seen at ${first}`)
  assert.ok(p.seen.guest.slice(before).filter((e) => e.k === 'fire' && e.id === 'b').length >= 4)
})
test('when the friend goes quiet a bot looks after their robot, and hands it back', () => {
  const p = pair({ delay: 2, drive: busy }); p.run(400); assert.equal(p.host.minded, false)
  p.cut(true); p.run(150); assert.equal(p.host.minded, true); const x = fighter(p.host.world, 'b').x; p.run(200)
  assert.ok(Number.isFinite(x)); p.cut(false); p.run(60); assert.equal(p.host.minded, false); assert.ok(p.guest.silent < 6)
})
test('junk from the wire is ignored', () => {
  const p = pair({ drive: busy }); p.run(200)
  for (const junk of [new ArrayBuffer(0), new Uint8Array([1]).buffer, new Uint8Array([2, 3, 4]).buffer, new Uint8Array(500).fill(255).buffer, new Uint8Array(500).fill(1).buffer]) { p.host.receive(junk); p.guest.receive(junk) }
  p.run(200); assert.ok(p.host.world.fighters.every((f) => Number.isFinite(f.x) && Number.isFinite(f.vx)))
})
test('a new match ignores what is left on the line from the last one', () => {
  const players = lineup([{ name: 'One', look: 0 }, { name: 'Two', look: 1 }], {}), box = { a: [], b: [] }
  const old = createHost({ players, seed: 3, heat: 3, n: 1 }, { send: (b) => box.a.push(b) }); for (let i = 0; i < 400; i++) old.tick({})
  const host = createHost({ players, seed: 4, heat: 3, n: 2 }, { send: (b) => box.b.push(b) }), guest = createGuest({ players, seed: 4, n: 2 }, { send: (b) => host.receive(b) })
  guest.receive(box.a.at(-1)); for (let i = 0; i < 60; i++) host.receive(packThumbs(0, [{ seq: 900 + i, input: round({ mx: 1 }) }], 1))
  for (let i = 0; i < 400; i++) { host.tick({}); while (box.b.length) guest.receive(box.b.shift()); guest.tick({ mx: 1 }) }
  assert.ok(guest.world.tick > 300, 'the picture moves'); assert.equal(host.minded, false, 'the friend still drives')
})
