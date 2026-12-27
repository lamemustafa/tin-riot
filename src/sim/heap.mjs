import { BODY, CAN, RHYTHMS, RULES } from './config.mjs'
import { random, sweepBox } from './math.mjs'
// The mountain. Built from a seed, so every match has its own and two phones can build the same one.
// Solids stop robots and shots. Ledges are grates: robots come up through them and shots pass.
export const CELL = 130
const WIDE = [29, 27, 25, 23, 20, 17, 14, 11, 8], BUCKET = 260, SLAB = 28
export const floorY = (tier) => -tier * RULES.tier
// Where the melt rests once `n` surges are over: it covers storey n - 1 to the knee.
export const meltAfter = (n) => n <= 0 ? 74 : floorY(n - 1) - 66
export const W = 4600

export function buildHeap(seed) {
  const s = { seed: seed | 0 }, pick = (list) => list[Math.floor(random(s) * list.length)], chance = (p) => random(s) < p
  const solids = [], ledges = [], pads = [], tiers = []
  const solid = (x, y, w, h, look) => { const b = { x, y, w, h, look, n: Math.floor(random(s) * 1e6) }; solids.push(b); return b }
  const ledge = (x, y, w, look = 'grate') => ledges.push({ x, y, w, h: 12, look })

  // The roof is one of four, and a storey can have a character: a hall without cover, a maze of posts, a room full of springs.
  const roof = Math.floor(random(s) * 4), moods = Array.from({ length: RULES.tiers }, (_, t) => t > 0 && t < 8 && chance(0.55) ? pick(['hall', 'maze', 'springs', 'attic']) : '')

  // 1. Floors: runs of slab broken by grates and holes, so there is always a way up close by.
  for (let t = 0; t < RULES.tiers; t++) {
    const n = WIDE[t], lean = t === 0 || t === RULES.tiers - 1 ? 0 : (random(s) - 0.5) * 90, x0 = W / 2 - n * CELL / 2 + lean, y = floorY(t), kind = Array(n).fill('S')
    if (t > 0 && t < RULES.tiers - 1) {
      let c = 1 + Math.floor(random(s) * 2)
      while (c < n - 1) {
        const open = chance(0.42) ? 'O' : 'G', len = open === 'G' && chance(0.5) ? 2 : 1
        for (let i = 0; i < len && c < n - 1; i++) kind[c++] = open
        c += 2 + Math.floor(random(s) * 2.4)
      }
    } else if (t === RULES.tiers - 1) { kind[1] = 'G'; kind[n - 2] = 'G'; if (roof === 1) kind[3] = kind[4] = 'O' }
    for (let c = 0; c < n;) { let e = c; while (e < n && kind[e] === kind[c]) e++; if (kind[c] === 'S') solid(x0 + c * CELL, y, (e - c) * CELL, SLAB, 'slab'); if (kind[c] === 'G') ledge(x0 + c * CELL, y, (e - c) * CELL); c = e }
    tiers.push({ x: x0, w: n * CELL, y, n, kind })
  }

  // 2. What lies on them: cover to fight round, shelves to fight on, springs under the holes.
  for (let t = 0; t < RULES.tiers; t++) {
    const { x: x0, n, y, kind } = tiers[t], above = tiers[t + 1], busy = Array(n).fill(false), top = t === RULES.tiers - 1
    const opening = (x) => { if (!above) return false; const c = Math.floor((x - above.x) / CELL); return c >= 0 && c < above.n && above.kind[c] !== 'S' }
    const outside = (x) => !above || x < above.x - 10 || x > above.x + above.w + 10
    for (let c = 0; c < n; c++) {
      const mid = x0 + (c + 0.5) * CELL
      if (kind[c] !== 'S') { busy[c] = true; continue }
      if (opening(mid) && !busy[c]) { busy[c] = true; if (t < 7 && opening(mid - 24) && opening(mid + 24) && chance(moods[t] === 'springs' ? 0.85 : 0.34)) pads.push({ x: mid - 42, y: y - 8, w: 84, lift: 1090, tier: t }) }
    }
    if (top) { // the last roof: two low crates and a crow's nest
      const mid = W / 2
      if (roof === 0) { solid(mid - 205, y - 58, 62, 58, 'crate'); solid(mid + 143, y - 58, 62, 58, 'crate'); ledge(mid - 105, y - 122, 210, 'shelf'); ledge(mid - 48, y - 246, 96, 'shelf') } // a crow's nest
      if (roof === 1) { ledge(mid - 66, y - 132, 132, 'grate'); solid(mid - 250, y - 64, 90, 64, 'container'); solid(mid + 160, y - 64, 90, 64, 'container') } // a hole in the middle
      if (roof === 2) { solid(mid - 12, y - 112, 24, 112, 'post'); ledge(mid - 330, y - 124, 150, 'shelf'); ledge(mid + 180, y - 124, 150, 'shelf'); ledge(mid - 75, y - 226, 150, 'grate') } // a wall between two balconies
      if (roof === 3) { solid(mid - 100, y - 70, 200, 70, 'container'); pads.push({ x: mid - 262, y: y - 8, w: 84, lift: 900, tier: t }, { x: mid + 178, y: y - 8, w: 84, lift: 900, tier: t }); ledge(mid - 60, y - 210, 120, 'shelf') } // two springs and a stage
      continue
    }
    for (let c = 0; c < n; c++) {
      if (busy[c]) continue
      const x = x0 + c * CELL, two = c + 1 < n && !busy[c + 1], out = outside(x + 65), mood = moods[t], roll = mood === 'hall' ? 0.2 + random(s) * 1.6 : mood === 'maze' ? 0.2 + random(s) * 0.36 : random(s)
      if (two && roll < 0.2) { const w = 176 + random(s) * 40, h = pick([64, 74]); solid(x + (260 - w) / 2, y - h, w, h, 'container'); busy[c] = busy[c + 1] = true }
      else if (roll < 0.42) { const w = 62 + random(s) * 26, h = pick([52, 60, 98]); solid(x + (CELL - w) / 2, y - h, w, h, h > 90 ? 'boiler' : 'crate'); busy[c] = true; if (h < 90 && chance(0.3)) solid(x + (CELL - 48) / 2, y - h - 44, 48, 44, 'crate') }
      else if (roll < 0.5 && !out) { solid(x + 52, y - 106, 24, 106, 'post'); busy[c] = true }
    }
    // Shelves half way up a storey. Never over a tall thing, where nobody would fit.
    for (let c = 0; c < n - 1; c++) {
      if (!chance(moods[t] === 'attic' ? 0.6 : moods[t] === 'hall' ? 0.4 : 0.24)) continue
      const len = 1 + Math.floor(random(s) * 2.2), x = x0 + c * CELL + 12, w = Math.min(len, n - c) * CELL - 24, h = 118
      if (solids.some((b) => b.look !== 'slab' && b.x < x + w + 30 && b.x + b.w > x - 30 && b.y < y - h + 62 && b.y + b.h > y - h - 60)) continue
      ledge(x, y - h, w, 'shelf'); c += len + 1
    }
  }

  const map = { id: seed | 0, w: W, left: 0, right: W, top: floorY(RULES.tiers) - 500, solids, ledges, pads, tiers, moods, roof, surges: RHYTHMS[Math.floor(random(s) * RHYTHMS.length)] }
  index(map)
  map.nav = roads(map)
  // 3. Where things lie. The good stuff is low, where the melt comes first.
  const places = map.nav.nodes.filter((p) => !pads.some((d) => Math.abs(p.x - d.x - 42) < 80 && Math.abs(p.y + BODY.h - d.y) < 60))
  const spread = (count, weight, apart, used) => {
    const out = []
    for (let tries = 0; tries < 900 && out.length < count; tries++) {
      const p = pick(places); if (random(s) > (weight[p.tier] ?? 0)) continue
      if ([...out, ...used].some((q) => Math.hypot(p.x - q[0], (p.y - q[1]) * 1.6) < apart)) continue
      out.push([p.x, p.y])
    }
    return out
  }
  map.starts = spread(RULES.robots, [1, 1, 0.8, 0.5, 0.2], 420, [])
  while (map.starts.length < RULES.robots) { const p = pick(places); if (p.tier < 5) map.starts.push([p.x, p.y]) }
  map.crates = spread(CAN.crates, [1, 0.9, 0.7, 0.5, 0.3, 0.2], 260, map.starts)
  map.guns = spread(CAN.guns, [0.9, 1, 0.9, 0.7, 0.5, 0.35, 0.2], 230, map.crates)
  map.oils = spread(CAN.oils, [0.4, 0.6, 0.8, 1, 1, 0.8, 0.5], 420, [...map.crates, ...map.guns])
  return map
}

// Solids sorted into columns, so a step or a shot only asks its neighbours.
function index(map) {
  const cols = Math.ceil((map.w + 800) / BUCKET), rows = Math.ceil((RULES.tiers * RULES.tier + 1400) / BUCKET), y0 = floorY(RULES.tiers) - 700
  const cells = Array.from({ length: cols * rows }, () => [])
  const at = (v, o, n) => Math.max(0, Math.min(n - 1, Math.floor((v - o) / BUCKET)))
  for (const b of map.solids) for (let r = at(b.y, y0, rows); r <= at(b.y + b.h, y0, rows); r++) for (let c = at(b.x, -400, cols); c <= at(b.x + b.w, -400, cols); c++) cells[r * cols + c].push(b)
  let stamp = 0
  const seen = new Map()
  map.between = (x0, y0_, x1, y1) => {
    const out = [], id = ++stamp
    for (let r = at(Math.min(y0_, y1), y0, rows), re = at(Math.max(y0_, y1), y0, rows); r <= re; r++) for (let c = at(Math.min(x0, x1), -400, cols), ce = at(Math.max(x0, x1), -400, cols); c <= ce; c++) for (const b of cells[r * cols + c]) if (seen.get(b) !== id) { seen.set(b, id); out.push(b) }
    return out
  }
}
const heaps = new Map()
export function heap(seed) {
  let m = heaps.get(seed)
  if (!m) { m = buildHeap(seed); heaps.set(seed, m); if (heaps.size > 3) heaps.delete(heaps.keys().next().value) }
  return m
}

// First thing a moving point of size r meets. `extra` are the plates.
export function ray(map, x, y, dx, dy, r = 0, extra = null, mine = null) {
  let best = null
  for (const b of map.between(x - r + Math.min(0, dx), y - r + Math.min(0, dy), x + r + Math.max(0, dx), y + r + Math.max(0, dy))) {
    const hit = sweepBox(x, y, dx, dy, b.x, b.y, b.w, b.h, r)
    if (hit && (!best || hit.t < best.t)) { best = hit; best.b = b }
  }
  if (extra) for (const b of extra) {
    if (mine !== null && b.team === mine) continue // your own shots pass through your own plates
    const hit = sweepBox(x, y, dx, dy, b.x, b.y, b.w, b.h, r)
    if (hit && (!best || hit.t < best.t)) { best = hit; best.b = b }
  }
  return best
}
export const clear = (map, x0, y0, x1, y1, r = 0, plates = null) => !ray(map, x0, y0, x1 - x0, y1 - y0, r, plates)

// Places to stand, and how to get from one to the next. Bots plan on this; people never need it.
function roads(map) {
  const { w, h } = BODY, nodes = [], tops = []
  for (const b of map.solids) tops.push([b.x, b.y, b.w, false])
  for (const l of map.ledges) tops.push([l.x, l.y, l.w, true])
  const fits = (x, y) => !map.between(x - w, y - h, x + w, y + h).some((b) => x + w - 1 > b.x && x - w + 1 < b.x + b.w && y + h - 1 > b.y && y - h < b.y + b.h)
  tops.forEach(([x, y, width, thin], id) => {
    const n = Math.max(1, Math.round((width - 24) / 74))
    for (let i = 0; i < n; i++) {
      const px = width < 60 ? x + width / 2 : x + 20 + (width - 40) * (n === 1 ? 0.5 : i / (n - 1)), py = y - h
      if (fits(px, py)) nodes.push({ i: nodes.length, x: px, y: py, on: id, thin, tier: Math.max(0, Math.min(RULES.tiers - 1, Math.round((-y - 30) / RULES.tier))), out: [] })
    }
  })
  // A straight sweep of the body, a little slimmer than life. Grates do not count.
  const open = (x0, y0, x1, y1) => {
    const lo = Math.min(x0, x1) - w + 3, hi = Math.max(x0, x1) + w - 3, a = Math.min(y0, y1) - h + 2, b = Math.max(y0, y1) + h - 2
    return !map.between(lo, a, hi, b).some((s) => hi > s.x && lo < s.x + s.w && b > s.y && a < s.y + s.h)
  }
  const link = (a, b, cost, via) => a.out.push({ to: b.i, cost, via })
  for (const a of nodes) for (const b of nodes) {
    if (a === b) continue
    const dx = b.x - a.x, dy = b.y - a.y, ax = Math.abs(dx)
    if (ax > 250 || dy < -300 || dy > 560) continue
    if (Math.abs(dy) < 1 && a.on === b.on) { if (ax < 160 && open(a.x, a.y, b.x, b.y)) link(a, b, ax, null) }
    else if (dy <= 20 && dy > -300) { // up: rise beside it, then over
      const lift = b.y - 16
      if (open(a.x, a.y, a.x, lift) && open(a.x, lift, b.x, lift)) link(a, b, ax + Math.max(60, -dy * 1.5) + 40, [a.x, lift])
    } else if (dy > 20) { // down: over, then fall. Through a grate only from a grate.
      if (open(a.x, a.y - 8, b.x, a.y - 8) && open(b.x, a.y - 8, b.x, b.y) && (ax > 30 || a.thin)) link(a, b, ax + dy * 0.6 + 30, [b.x, a.y])
    }
  }
  return { nodes }
}
// The nearest place to stand, at or below the body first.
export function nearest(map, x, y) {
  let best = null, far = 1e9
  for (const n of map.nav.nodes) { const dy = n.y - y, d = Math.abs(n.x - x) + (dy < -20 ? -dy * 3 : dy * 1.2); if (d < far) { far = d; best = n } }
  return best
}
// Shortest way that never dips below `floor` (the melt), as a list of links.
export function route(map, from, to, floor) {
  const nodes = map.nav.nodes, cost = new Float64Array(nodes.length).fill(Infinity), back = new Int32Array(nodes.length).fill(-1), via = new Array(nodes.length), done = new Uint8Array(nodes.length)
  const open = [[0, from.i]]; cost[from.i] = 0
  while (open.length) {
    let m = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[m][0]) m = i
    const [, i] = open[m]; open[m] = open[open.length - 1]; open.pop()
    if (done[i]) continue
    done[i] = 1
    if (i === to.i) break
    for (const e of nodes[i].out) {
      const n = nodes[e.to]
      if (n.y + BODY.h > floor || done[e.to]) continue
      const c = cost[i] + e.cost
      if (c < cost[e.to]) { cost[e.to] = c; back[e.to] = i; via[e.to] = e.via; open.push([c + Math.abs(n.x - to.x) + Math.abs(n.y - to.y) * 0.6, e.to]) }
    }
  }
  if (cost[to.i] === Infinity) return null
  const way = []
  for (let i = to.i; i !== from.i; i = back[i]) way.push({ x: nodes[i].x, y: nodes[i].y, via: via[i], thin: nodes[back[i]].thin, fx: nodes[back[i]].x })
  way.cost = cost[to.i]
  return way.reverse()
}
