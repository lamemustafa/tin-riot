import { createWorld, act, fighter, foes } from '../sim/world.mjs'
import { STEP, BODY } from '../sim/config.mjs'
import { heap, ray } from '../sim/heap.mjs'
import { sweepBox } from '../sim/math.mjs'
import { packThumbs, readPicture, round, kindOf, PICTURE } from './wire.mjs'
const MINE = new Set(['dash', 'jump', 'pad', 'land', 'fire', 'tweet', 'wind', 'empty', 'ready', 'plate', 'dip']) // things my own phone already showed me
const QUICK = new Set(['tapper', 'stitcher', 'splitter', 'needle', 'drumroll', 'bird']) // shots I see leave my gun at once, before the host answers
const lerp = (a, b, t) => a + (b - a) * t, arc = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t

// The friend's phone. My own robot answers at once; everyone else is shown a moment late, so they always move smoothly.
export function createGuest({ players, seed, crews, twist, me = 'b', n = 0 }, link) {
  const world = createWorld({ players, seed, crews, twist }), ids = players.map((p) => p.id), map = heap(world.map), team = new Map(players.map((p) => [p.id, p.team]))
  world.items = []; world.crates = []
  let pictures = [], newest = null, fresh = false, clock = 0, late = 3, sinceNews = 0, seq = 0, pending = [], pred = null, ox = 0, oy = 0, ghosts = [], waiting = [], heardTo = 0, mine = [], ghostId = 70000, stopped = false
  const lag = { gap: 0 }

  function receive(buffer) {
    if (stopped || kindOf(buffer) !== PICTURE) return
    let s; try { s = readPicture(buffer, ids) } catch { return }
    if (s.n !== n) return
    if (newest && s.tick <= newest.tick && s.phase !== 'over') return
    for (const [tick, list] of s.batches) if (tick > heardTo) { heardTo = tick; waiting.push([tick, list]) }
    if (newest && s.tick === newest.tick) return
    // How unevenly pictures arrive decides how late we show the others.
    if (newest) { const off = Math.abs(sinceNews - (s.tick - newest.tick)); lag.gap = Math.max(off, lag.gap * .985); late = Math.max(3, Math.min(12, 2.5 + lag.gap)) }
    newest = s; fresh = true; sinceNews = 0; pictures.push(s); if (pictures.length > 45) pictures.shift()
    if (!clock) clock = s.tick - late
  }

  // My own step, on a copy of the match that nobody else sees.
  function mySteps(f, input, loud) {
    // Not 'play', so nothing here can hurt anybody: only the host decides that.
    const shadow = { map: world.map, seed: seq * 7919, nextId: 1, tick: world.tick, time: world.time, phase: 'shadow', melt: world.melt, surge: world.surge, rising: 0, fighters: [f, ...world.fighters.filter((p) => p.id !== me)], shots: [], items: [], crates: [], offers: [], plates: [...world.plates, ...mine], events: [] }
    const had = shadow.plates.length; act(shadow, f, input, map, STEP)
    if (loud) for (const p of shadow.plates.slice(had)) mine.push({ ...p, id: ghostId++, till: 24 })
    if (!loud) return []
    for (const s of shadow.shots) if (QUICK.has(s.kind)) ghosts.push({ ...s, id: ghostId++, struck: [] })
    return shadow.events
  }
  function predict(input) {
    const s = newest, own = s.fighters.find((p) => p.id === me)
    if (s.phase !== 'play' || own.dead > 0 || own.out) { pred = null; ox = oy = 0; pending = pending.filter((p) => p.seq > s.ack); return [] }
    if (fresh || !pred) {
      const old = pred && [pred.x, pred.y]
      pred = { ...fighter(world, me), ...own, ...s.own, did: 0 }
      pending = pending.filter((p) => p.seq > s.ack)
      for (const p of pending) if (p.seq !== seq) mySteps(pred, p.input, false)
      if (old) { ox += old[0] - pred.x; oy += old[1] - pred.y; if (Math.hypot(ox, oy) > 160) ox = oy = 0 }
    }
    const events = mySteps(pred, input, true)
    ox *= .86; oy *= .86
    return events
  }
  function moveGhosts(events) {
    ghosts = ghosts.filter((s) => {
      s.life -= STEP; if (s.life <= 0) { events.push({ k: 'fade', x: s.x, y: s.y, gun: s.kind, by: me }); return false }
      const dx = s.vx * STEP, dy = s.vy * STEP, wall = ray(map, s.x, s.y, dx, dy, Math.min(s.radius, 6), world.plates, s.team); let t = wall ? wall.t : 1, who = null
      for (const e of world.fighters) if (e.id !== me && e.dead <= 0 && !e.out && foes(e, s) && !s.struck.includes(e.id)) { const hit = sweepBox(s.x, s.y, dx, dy, e.x - BODY.w, e.y - BODY.h, BODY.w * 2, BODY.h * 2, s.radius + 2); if (hit && hit.t <= t) { t = hit.t; who = e } }
      s.x += dx * t; s.y += dy * t; s.vy += s.gravity * STEP
      if (who) { s.struck.push(who.id); return !!s.pierce }
      if (wall) { events.push({ k: 'wall', x: s.x, y: s.y, gun: s.kind, by: me, nx: wall.nx, ny: wall.ny }); return false }
      return true
    })
  }
  // Sets the match to the moment `clock`, between two pictures.
  function show() {
    let i = pictures.length - 1; while (i > 0 && pictures[i].tick > clock) i--
    const a = pictures[i], b = pictures[i + 1] || a, t = b === a ? 0 : Math.max(0, Math.min(1, (clock - a.tick) / (b.tick - a.tick)))
    world.tick = a.tick; world.phase = a.phase; world.clock = a.clock; world.time = lerp(a.time, b.time, t); world.melt = lerp(a.melt, b.melt, t); world.surge = a.surge; world.crown = a.crown; world.rising = a.rising
    for (const f of world.fighters) {
      const p = a.fighters.find((q) => q.id === f.id), q = b.fighters.find((r) => r.id === f.id); if (!p) continue
      Object.assign(f, p)
      if (p.dead <= 0 && q.dead <= 0 && Math.hypot(q.x - p.x, q.y - p.y) < 160) { f.x = lerp(p.x, q.x, t); f.y = lerp(p.y, q.y, t) }
      f.aim = arc(p.aim, q.aim, t)
    }
    const between = (la, lb, keep = () => true) => { const next = new Map(lb.map((q) => [q.id, q])); return la.filter(keep).map((p) => { const q = next.get(p.id); return q && q !== p ? { ...p, x: lerp(p.x, q.x, t), y: lerp(p.y, q.y, t) } : { ...p } }) }
    world.shots = [...between(a.shots, b.shots, (s) => s.by !== me || !QUICK.has(s.kind)), ...ghosts]
    for (const s of world.shots) s.team = team.get(s.by)
    mine = mine.filter((p) => p.till-- > 0 && !a.plates.some((q) => q.by === me && Math.abs(q.x - p.x) < 20 && Math.abs(q.y - p.y) < 20))
    world.plates = [...a.plates.map((p) => ({ ...p, team: team.get(p.by) })), ...mine]
    world.items = between(a.items, b.items); world.crates = between(a.crates, b.crates); world.offers = newest.offers
    // My robot, now rather than a moment ago
    const body = fighter(world, me), now = newest.fighters.find((p) => p.id === me)
    if (now.dead > 0 || now.out || !pred) Object.assign(body, now)
    else Object.assign(body, now, pred, { x: pred.x + ox, y: pred.y + oy, hp: now.hp, parts: now.parts, kit: now.kit, kos: now.kos, falls: now.falls, streak: now.streak, place: now.place, dips: now.dips, dodges: now.dodges, dealt: now.dealt, lastBy: now.lastBy, nemesis: now.nemesis, out: now.out, spare: now.spare, earned: now.earned })
  }
  return {
    world, me, solo: false, receive, get mine() { return fighter(world, me) }, get silent() { return sinceNews }, get late() { return late }, get unanswered() { return pending.length }, get offset() { return Math.hypot(ox, oy) },
    tick(raw) {
      sinceNews++; world.events = []
      const input = round(raw || {})
      seq++; pending.push({ seq, input }); if (pending.length > 90) pending.shift()
      link.send(packThumbs(heardTo, pending.slice(-12), n))
      if (!newest) return world.events
      const target = newest.tick + sinceNews - late; clock++; const off = target - clock
      if (Math.abs(off) > 20) clock = target; else clock += off * .06
      // With no news, hold still rather than guess
      const stuck = sinceNews > 30
      const events = stuck ? [] : predict(input); fresh = false
      show(); moveGhosts(events)
      while (waiting.length && waiting[0][0] <= clock) for (const e of waiting.shift()[1]) if (!(e.id === me && MINE.has(e.k)) && !((e.k === 'wall' || e.k === 'fade') && e.by === me && QUICK.has(e.gun))) events.push(e)
      world.events = events
      return events
    },
    stop() { stopped = true },
  }
}
