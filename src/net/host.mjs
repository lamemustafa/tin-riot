import { createLocal } from '../game/local.mjs'
import { packPicture, readThumbs, kindOf, THUMBS } from './wire.mjs'
const KEEP = new Set(['beat', 'bolt', 'spawn', 'siren', 'last', 'spare', 'crown', 'crowned', 'over', 'duel', 'take', 'surge', 'calm']) // what a long silence must not swallow
const QUIET = 90 // steps without a word before a bot looks after the friend's robot

// The phone that made the link runs the match for both. `link` = { send(buffer) }
export function createHost({ players, seed, heat, crews, twist, friend = 'b', n = 0 }, link) {
  const local = createLocal({ players, seed, heat, crews, twist, me: 'a' }), { world, far } = local
  let queue = [], got = 0, done = 0, held = {}, silent = 0, deep = 0, minded = false, seen = 0, batches = [], gone = false
  function thumbs() {
    if (queue.length) {
      silent = 0; if (minded) { minded = false; local.mind(friend, false) }
      deep = queue.length > 3 ? deep + 1 : 0
      // Too far behind: fold two steps into one. A press is never lost.
      if (queue.length > 12 || deep > 40) { deep = 0; const a = queue.shift(), b = queue[0].input; done = a.seq; queue[0].input = { ...b, dash: b.dash || a.input.dash && !held.dash, plate: b.plate || a.input.plate && !held.plate, up: b.up || a.input.up, take: b.take || a.input.take } }
      const next = queue.shift(); done = next.seq; held = next.input
    } else if (++silent > QUIET || gone) { if (!minded) { minded = true; held = {}; local.mind(friend, true) } }
    if (!minded) far[friend] = held
  }
  return {
    world, me: 'a', solo: false, get mine() { return local.mine }, get minded() { return minded }, get behind() { return queue.length },
    receive(buffer) {
      if (kindOf(buffer) !== THUMBS) return
      let m; try { m = readThumbs(buffer) } catch { return }
      if (gone || m.n !== n) return
      if (m.seen > seen && m.seen <= world.tick) { seen = m.seen; batches = batches.filter((b) => b[0] > seen) }
      for (const t of m.list) if (t.seq > got) { got = t.seq; queue.push(t) }
      if (queue.length > 60) queue = queue.slice(-6)
    },
    // The friend dropped out, or came back with a fresh page that counts from zero.
    lost() { gone = true; queue = [] },
    back(k) { n = k; gone = false; queue = []; got = done = 0; silent = 0; seen = world.tick; batches = [] },
    tick(input) {
      thumbs()
      const events = local.tick(input)
      if (events.length && !gone) { batches.push([world.tick, events]); if (batches.length > 240) { const i = batches.findIndex((b) => !(b[1] = b[1].filter((e) => KEEP.has(e.k))).length); batches.splice(Math.max(0, i), 1) } }
      if (!gone && world.tick % 2 === 0) this.show()
      return events
    },
    show() { try { link.send(packPicture(world, friend, done, batches, n)) } catch {} }, // a link that breaks must not stop the match here
    stop() { gone = true },
  }
}
