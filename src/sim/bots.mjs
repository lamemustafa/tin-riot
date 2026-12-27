import { BODY, PARTS, RULES, kit } from './config.mjs'
import { clear, floorY, heap, nearest, ray, route } from './heap.mjs'
import { clamp, random, turn } from './math.mjs'
import { foes, lead, room, up, wants } from './world.mjs'

// Ten rivals. They differ in what they want, so each one can be learned and punished.
// near: how close they like to be. charge: dashes into you. still: stands to shoot. magpie: loot before fights. high, low: where on the tower. brave: how long they stay when hurt. climb: how early they leave a storey.
export const RIVALS = {
  bruno: { name: 'Bruno', line: 'Runs straight at you', near: 80, brave: 0.95, greed: 0.3, climb: 0.3, hop: 0.5, likes: ['splitter', 'drumroll'], charge: true },
  wink: { name: 'Wink', line: 'Waits, then one shot', near: 640, brave: 0.35, greed: 0.5, climb: 0.7, hop: 0.2, likes: ['needle', 'thumper'], still: true },
  fidget: { name: 'Fidget', line: 'Cannot stand still', near: 230, brave: 0.6, greed: 0.5, climb: 0.5, hop: 1, likes: ['stitcher', 'ripper'] },
  oona: { name: 'Oona', line: 'Collects everything', near: 380, brave: 0.4, greed: 1, climb: 0.3, hop: 0.4, likes: ['ripper', 'stitcher'], magpie: true },
  klaus: { name: 'Klaus', line: 'Climbs first, asks later', near: 430, brave: 0.6, greed: 0.4, climb: 1, hop: 0.4, likes: ['thumper', 'needle'], high: 2 },
  sizzle: { name: 'Sizzle', line: 'Loves the edge of the melt', near: 200, brave: 0.8, greed: 0.8, climb: 0, hop: 0.6, likes: ['splitter', 'thumper'], low: true },
  dottie: { name: 'Dottie', line: 'Holds a grudge', near: 300, brave: 0.75, greed: 0.3, climb: 0.5, hop: 0.5, likes: ['stitcher', 'needle'], grudge: true },
  moss: { name: 'Moss', line: 'Hides behind plates', near: 400, brave: 0.45, greed: 0.5, climb: 0.6, hop: 0.2, likes: ['drumroll', 'thumper'], walls: true },
  pogo: { name: 'Pogo', line: 'Never on the ground', near: 240, brave: 0.7, greed: 0.4, climb: 0.6, hop: 1.5, likes: ['ripper', 'splitter'] },
  gus: { name: 'Gus', line: 'Hunts the hurt', near: 330, brave: 0.65, greed: 0.4, climb: 0.4, hop: 0.5, likes: ['drumroll', 'stitcher'], vulture: true },
}
export const RIVAL_IDS = Object.keys(RIVALS)

// Heat 1 to 10, and 0 for somebody's very first match. Only the hands and the eyes get better; nobody gets more health, speed or damage.
const COOL = { react: 0.62, miss: 0.62, settle: 1.6, hold: 0.42, pause: 1.25, dodge: 0.06, turn: 5.5, think: 0.42 }
const MILD = { react: 0.4, miss: 0.38, settle: 1.1, hold: 0.6, pause: 0.8, dodge: 0.3, turn: 8.5, think: 0.32 }
const HOT = { react: 0.2, miss: 0.2, settle: 0.75, hold: 0.9, pause: 0.45, dodge: 0.75, turn: 14, think: 0.22 }
export function heatLevel(heat) {
  const t = (clamp(heat, 1, 10) - 1) / 9, a = t < 0.45 ? COOL : MILD, b = t < 0.45 ? MILD : HOT, k = t < 0.45 ? t / 0.45 : (t - 0.45) / 0.55
  const l = Object.fromEntries(Object.keys(a).map((n) => [n, a[n] + (b[n] - a[n]) * k]))
  return heat < 1 ? { ...l, react: l.react * 1.35, miss: l.miss * 1.3, pause: l.pause * 1.35 } : l // the very first match
}

// What each bot is thinking. It stays outside the world, so it is never sent anywhere.
export function createMinds(world, heat = 4, seed = 7) {
  const minds = new Map()
  for (const f of world.fighters) if (f.bot) minds.set(f.id, mind(f, heat, seed + minds.size * 7919))
  return minds
}
export const mind = (f, heat, seed) => ({
  who: RIVALS[f.bot] || RIVALS.fidget, level: typeof heat === 'number' ? heatLevel(heat) : heat, seed: (seed * 977 + 31) | 0,
  think: 0, target: null, seen: 0, lost: 0, goal: null, way: null, aim: f.aim, err: 0, errTo: 0, errFor: 0, burst: 0, hush: 0, side: 1, sideFor: 0, stuck: 0, lx: f.x, ly: f.y, hop: 0, hopFor: 0, take: 0, plateFor: 0, dashFor: 0, wall: false,
})

export function think(world, minds, dt) {
  const out = {}
  if (world.phase !== 'play') return out
  const hunted = new Map()
  for (const m of minds.values()) if (m.target) hunted.set(m.target, (hunted.get(m.target) || 0) + 1)
  for (const f of world.fighters) {
    const m = minds.get(f.id); if (!m) continue
    if (up(f)) out[f.id] = decide(world, f, m, hunted, dt); else { m.target = null; m.way = null; m.goal = null; m.think = 0; m.seen = 0; m.stuck = 0; m.errand = false }
  }
  return out
}

// The height that will be under melt soon, seen from now.
function doom(world, ahead) {
  let n = world.surge
  while (n < world.surges.length && world.surges[n] + RULES.siren - ahead < world.time) n++
  return n
}

function decide(world, f, m, hunted, dt) {
  const map = heap(world.map), who = m.who, lv = m.level, k = kit(f)
  m.think -= dt; m.hush -= dt; m.sideFor -= dt; m.plateFor -= dt; m.dashFor -= dt; m.hopFor -= dt; m.errFor -= dt
  if (m.think <= 0) { m.think = lv.think * (0.8 + random(m) * 0.5); plan(world, f, m, map, k, hunted) }
  const o = { mx: 0, my: 0, up: false, ax: 0, ay: 0, fire: false, dash: false, plate: false, take: false, assist: 0 }
  const foe = world.fighters.find((e) => e.id === m.target && up(e)), d = foe ? Math.hypot(foe.x - f.x, foe.y - f.y) : 1e9
  const sees = !!foe && d < 1150 && clear(map, f.x, f.y - 6, foe.x, foe.y - 4)
  if (sees) { m.seen += dt; m.lost = 0 } else { m.lost += dt; if (m.lost > 0.35) m.seen = 0 }

  // ---- feet ----
  const want = clamp(who.near, 80, Math.max(140, k.reach * 0.82)), fight = sees && d < Math.max(190, want * 1.25) && !m.urgent && !m.errand
  if (m.sideFor <= 0) { m.sideFor = 0.35 + random(m) * 0.8; m.side = random(m) < 0.5 ? -1 : 1; if (foe && d < want * 0.7) m.side = Math.sign(f.x - foe.x) || m.side; if (foe && d > want) m.side = Math.sign(foe.x - f.x) || m.side }
  let tx = f.x, ty = f.y
  if (fight) {
    tx = f.x + m.side * (who.still && f.hurt > 1.2 && d > 240 ? 8 : 130)
    if (m.hopFor <= 0) { m.hop = random(m) < who.hop * 0.45 ? 0.16 + random(m) * 0.4 : 0; m.hopFor = 0.5 + random(m) * 0.9 }
    if (m.hop > 0) { m.hop -= dt; o.up = true }
    // Do not walk off into the melt while watching somebody.
    if (f.ground && Math.abs(world.melt - f.y) < 420 && edge(map, world, f, m.side)) { m.side *= -1; tx = f.x + m.side * 130 }
  } else if (m.way?.length) {
    let n = m.way[0]
    if (Math.abs(n.x - f.x) < 24 && Math.abs(n.y - f.y) < 30) { m.way.shift(); n = m.way[0] }
    if (n) {
      if (n.via && n.y < f.y - 20) { // rise beside it first, then over
        const high = f.y <= n.via[1] + 6
        if (high) { tx = n.x; ty = n.y - 30 } else { tx = n.via[0]; ty = n.via[1] - 40; if (Math.abs(f.x - n.via[0]) > 42 && f.ground) ty = f.y }
      } else { tx = n.x; ty = n.y; if (n.via && f.ground && n.y > f.y + 20 && !n.thin) tx = n.x + Math.sign(n.x - n.fx) * 60 }
      if (f.ground && n.y > f.y + 30 && n.thin && Math.abs(n.x - f.x) < 60) o.my = 1
    } else m.way = null
  } else if (m.goal) { tx = m.goal.x; ty = m.goal.y } else tx = f.x + m.side * 90
  const gx = tx - f.x, gy = ty - f.y
  if (Math.abs(gx) > 7) o.mx = clamp(gx / 38, -1, 1)
  if (gy < -18) o.up = f.ground ? !f.upHeld : f.vy > -BODY.climb + 40 || f.rising
  // Over a hole or the melt: keep flying as long as the tank lasts.
  if (!f.ground && f.vy > 80 && world.melt - f.y < 190 && f.fuel > 0) o.up = true
  // A plate under the feet beats a bath.
  if (!f.ground && f.vy > 60 && f.fuel <= 0 && world.melt - f.y < 120 && f.plates > 0 && m.plateFor <= 0 && !ray(map, f.x, f.y, 0, 190, 12) && random(m) < 0.02 + lv.dodge * 0.12) { o.plate = true; m.plateFor = 1.5 }

  if (Math.abs(f.x - m.lx) + Math.abs(f.y - m.ly) < 46 * dt) m.stuck += dt; else m.stuck = Math.max(0, m.stuck - dt * 2)
  m.lx = f.x; m.ly = f.y
  if (fight && m.stuck > 0.16 && f.ground) { m.stuck = 0; if (random(m) < 0.6) { m.hop = 0.3; m.hopFor = 0.7 } else { m.side *= -1; m.sideFor = 0.6 } }
  if (m.stuck > 0.5 && !fight) { m.stuck = 0; m.side = random(m) < 0.5 ? -1 : 1; m.sideFor = 0.5; m.way = null; m.think = 0.35; m.goal = { x: f.x + m.side * 150, y: f.y - 80 } }

  // ---- hands ----
  if (sees) {
    // The error is a wandering angle that shrinks the longer a rival stays in sight. It never reads your thumbs.
    if (m.errFor <= 0) { m.errFor = 0.18 + random(m) * 0.3; m.errTo = (random(m) + random(m) - 1) * lv.miss * (1 + lv.settle * Math.exp(-m.seen * 1.1)) * (foe.ground ? 1 : 1.25) }
    m.err += (m.errTo - m.err) * Math.min(1, dt * 9)
    const goal = lead(f, foe, k, 0.7) + m.err
    m.aim += clamp(turn(m.aim, goal), -lv.turn * dt, lv.turn * dt)
    const on = Math.abs(turn(m.aim, goal)) < 0.18
    if (m.seen > lv.react && m.hush <= 0 && on && d < k.reach * 0.98 && foe.safe <= 0.2) {
      o.fire = true; m.burst += dt
      if (m.burst > lv.hold) { m.burst = 0; m.hush = lv.pause * (0.6 + random(m) * 0.8) * (world.surge >= RULES.rebuilt ? 1.35 : 1) }
    }
  } else {
    const box = world.crates.find((c) => Math.abs(c.x - f.x) < 340 && Math.abs(c.y - f.y) < 130 && clear(map, f.x, f.y, c.x, c.y, 0))
    const goal = box ? Math.atan2(box.y - f.y, box.x - f.x) : Math.abs(gx) > 20 ? Math.atan2(gy * 0.3, gx) : m.aim
    m.aim += clamp(turn(m.aim, goal), -7 * dt, 7 * dt)
    if (box && Math.abs(turn(m.aim, goal)) < 0.1 && m.hush <= 0) o.fire = true
  }
  o.ax = Math.cos(m.aim); o.ay = Math.sin(m.aim)

  // ---- tricks ----
  if (f.dashes > 0 && m.dashFor <= 0) {
    const threat = world.shots.some((s) => s.team !== f.team && Math.abs(s.x - f.x) < 190 && Math.abs(s.y - f.y) < 110 && s.vx * (f.x - s.x) + s.vy * (f.y - s.y) > 0) || world.fighters.some((e) => e.wind > 0.02 && e.wind < 0.16 && foes(e, f) && up(e) && Math.abs(turn(e.aim, Math.atan2(f.y - e.y, f.x - e.x))) < 0.12)
    if (threat && random(m) < lv.dodge * dt * 7) { o.dash = true; o.mx = m.side; o.my = 0 }
    else if (sees && who.charge && d < 330 && d > 90 && f.dashes > 0 && random(m) < dt * 1.6 && !edge(map, world, f, Math.sign(foe.x - f.x), 240)) { o.dash = true; o.mx = (foe.x - f.x) / d; o.my = (foe.y - f.y) / d }
    else if (sees && k.n.ram && d < 260 && random(m) < dt * 2.5) { o.dash = true; o.mx = (foe.x - f.x) / d; o.my = (foe.y - f.y) / d }
    else if (m.urgent && f.ground && m.way?.length > 2 && Math.abs(m.way[0].x - f.x) > 90 && random(m) < dt) { o.dash = true; o.mx = Math.sign(gx); o.my = 0 }
    if (o.dash) { m.dashFor = 0.6; if (f.ground && edge(map, world, f, o.mx, 230)) o.dash = false }
  }
  if (sees && f.ground && f.plates > 0 && m.plateFor <= 0 && d > 170 && f.hurt < 0.4 && random(m) < dt * (who.walls ? 3 : 0.7) * (0.3 + lv.dodge)) { o.plate = true; m.plateFor = who.walls ? 2.5 : 5; o.ax = Math.sign(foe.x - f.x); o.ay = 0; o.fire = false }
  const gun = world.items.find((i) => i.kind === 'gun' && Math.abs(i.x - f.x) < 40 && Math.abs(i.y - f.y) < 48 && !wants(f, i) && who.likes.includes(i.type) && !who.likes.includes(f.gun))
  if (gun && m.take <= 0) { o.take = true; m.take = 2 } else m.take -= dt
  return o
}
// Is there nothing but melt beyond the next step that way?
function edge(map, world, f, side, far = 70) {
  const x = f.x + Math.sign(side) * far
  if (map.ledges.some((l) => x > l.x && x < l.x + l.w && l.y > f.y && l.y < world.melt)) return false
  const hit = ray(map, x, f.y - 4, 0, 520, 4)
  return !hit || f.y - 4 + 520 * hit.t > world.melt - 20
}

// Weigh what is worth doing for the next moment.
function plan(world, f, m, map, k, hunted) {
  const who = m.who, final = world.surge >= RULES.rebuilt, low = kit(f).hp * ((final ? 0.8 : 0.55) - who.brave * 0.4), weak = f.hp < low
  // Who to look at. Somebody already hunted by two is left alone when there is another.
  let best = null, score = -1e9
  for (const e of world.fighters) {
    if (e === f || !foes(e, f) || !up(e)) continue
    const d = Math.hypot(e.x - f.x, (e.y - f.y) * 2.4)
    // A rival knows what a screen would show, and who just hurt it.
    if ((Math.abs(e.x - f.x) > 620 || Math.abs(e.y - f.y) > 300) && !(f.lastBy === e.id && world.tick - f.lastAt < 120)) continue
    const seen = clear(map, f.x, f.y - 6, e.x, e.y - 4), crowd = (hunted.get(e.id) || 0) - (m.target === e.id ? 1 : 0)
    let s = -d + (seen ? 420 : 0) + (m.target === e.id ? 170 : 0) - Math.max(0, crowd - 1) * 330 + (e.safe > 0.4 ? -500 : 0)
    if (world.crown === e.id) s += 190
    if (who.high && e.y > f.y + 60) s += 160
    if (who.vulture) s += (1 - e.hp / 100) * 320
    if (who.grudge && f.nemesis === e.id) s += 420
    if (f.lastBy === e.id && world.tick - f.lastAt < 90) s += 300
    if (s > score) { score = s; best = e }
  }
  if (m.target !== best?.id) { m.target = best?.id ?? null; m.seen = 0 }

  // Where the melt will be, and when to go.
  const ahead = 1.5 + who.climb * 9, floor = Math.min(world.melt - 6, doom(world, ahead) > world.surge || world.rising > 0 ? floorY(doom(world, ahead) - 1) - 66 : 1e9)
  const drowning = f.y + BODY.h > floor - 6
  m.urgent = drowning && (world.melt - f.y < 330 || world.rising > 0)
  const from = nearest(map, f.x, f.y), nodes = map.nav.nodes
  const go = (x, y) => {
    const to = nearest(map, x, y); m.goal = { x, y }
    if (to === from) { m.way = null; return true }
    const way = route(map, from, to, Math.min(world.melt, drowning ? 1e9 : floor)); if (!way) { m.way = null; return false }
    if (way.length > 1 && Math.abs(from.x - f.x) > 30 && f.ground && Math.sign(way[0].x - from.x) !== Math.sign(from.x - f.x)) { /* already on the way */ }
    m.way = way; way.push({ x, y: to.y, via: null })
    return true
  }
  // The two parts beside a winner: one step, and it is on.
  const prize = world.offers.find((o) => o.to === f.id && o.set)
  m.errand = false
  if (prize && !m.urgent) { const v = prize.parts.map((p) => value(p, f, who)); const n = v[0] === v[1] ? (random(m) < 0.5 ? 0 : 1) : v[0] > v[1] ? 0 : 1; m.way = null; m.goal = { x: prize.ax + (n ? prize.rx : prize.lx), y: prize.ay }; m.errand = true; return }
  if (drowning) { // up, to the nearest dry place
    let to = null, near = 1e9
    for (const n of nodes) if (n.y + BODY.h < floor - 20 && n.y > floor - 420) { const d = Math.abs(n.x - f.x) + Math.abs(n.y - f.y) * 0.5 + random(m) * 60; if (d < near) { near = d; to = n } }
    if (to && go(to.x, to.y)) return
  }
  let thing = null, worth = 0
  for (const i of world.items) {
    const d = Math.hypot(i.x - f.x, (i.y - f.y) * 1.7); if (d > 900 || i.y > floor - 10) continue
    let v = 0
    if (i.kind === 'part') v = room(f, i.type) ? 900 : 0
    else if (i.kind === 'oil') v = f.hp < k.hp * 0.55 ? 950 : f.hp < k.hp - 30 ? 420 : 0
    else if (f.gun === 'tapper') v = who.likes.includes(i.type) ? 820 : 640; else if (f.gun === i.type) v = 300; else if (who.likes.includes(i.type) && !who.likes.includes(f.gun)) v = 380
    v = v * (0.6 + who.greed * 0.6) - d; if (v > worth) { worth = v; thing = i }
  }
  for (const c of world.crates) { const d = Math.hypot(c.x - f.x, (c.y - f.y) * 1.7); if (d > 900 || c.y > floor - 10) continue; const v = 760 * (0.6 + who.greed * 0.6) - d; if (v > worth) { worth = v; thing = c } }
  const d = best ? Math.hypot(best.x - f.x, best.y - f.y) : 1e9, fighting = best && d < 520 && clear(map, f.x, f.y - 6, best.x, best.y - 4)
  if (thing && Math.abs(thing.x - f.x) < 30 && Math.abs(thing.y - f.y) < 40) thing = null
  if (thing && (!fighting || weak || worth > (who.magpie ? 150 : 620))) { m.errand = worth > 700 || weak; if (go(thing.x, thing.y)) return }
  if (weak && fighting) { // back off, away and up
    let to = null, far = -1e9
    for (const n of nodes) { const a = Math.abs(n.x - f.x) + Math.abs(n.y - f.y); if (a > 520 || n.y + BODY.h > floor) continue; const s = Math.hypot(n.x - best.x, n.y - best.y) - a * 0.4 - (clear(map, n.x, n.y, best.x, best.y) ? 260 : 0); if (s > far) { far = s; to = n } }
    if (to && go(to.x, to.y)) return
  }
  // Klaus keeps to the heights and Sizzle to the edge of the melt, whoever is about.
  if ((who.high || who.low) && !fighting && !final) { const tier = Math.round((-BODY.h - f.y) / RULES.tier), home = Math.min(RULES.tiers - 2, doom(world, who.low ? 2.5 : ahead) + (who.low ? 0 : 2)); if (tier !== home && random(m) < 0.75) { const t = map.tiers[home]; if (go(clamp(f.x, t.x + 80, t.x + t.w - 80), t.y - BODY.h)) return } }
  if (best) { if (go(best.x, best.y)) return }
  // Nobody near: drift up and in, where everyone ends up.
  const t = map.tiers[Math.min(RULES.tiers - 1, doom(world, ahead) + (who.low ? 0 : who.high || 1))]; go(t.x + t.w * (0.25 + random(m) * 0.5), t.y - BODY.h)
}
// Which part suits this rival and this gun.
function value(p, f, who) {
  const have = f.parts.filter((q) => q === p).length
  let v = PARTS[p].side === 'gun' ? 5 : 4
  if (p === 'twin' || p === 'crank' || p === 'bore' || p === 'boiler') v += 3
  if (p === 'saws' || p === 'ram') v += who.near < 240 ? 4 : -1
  if (p === 'siphon' || p === 'bird') v += 2
  return v + have * 2.5 + (have && have + 1 >= PARTS[p].max ? 3 : 0)
}
