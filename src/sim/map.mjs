import { sweepBox } from './math.mjs'
// The Glasshouse. Solids are boxes, ledges can be flown through from below.
const mirror = (list, w) => list.flatMap((b) => [b, [w - b[0] - b[2], ...b.slice(1)]])
const W = 2200, H = 1400
const box = ([x, y, w, h]) => ({ x, y, w, h })

export const glasshouse = {
  id: 'glasshouse', name: 'The Glasshouse', w: W, h: H,
  solids: [
    [-80, -80, W + 160, 100], [-80, 1300, W + 160, 180], [-80, -80, 100, H + 160], [W - 20, -80, 100, H + 160],
    [860, 1120, 480, 52], [1010, 640, 180, 210],
    ...mirror([[20, 1185, 250, 115], [310, 985, 330, 42], [130, 735, 300, 38], [430, 575, 38, 198], [580, 505, 270, 36], [20, 430, 190, 34]], W),
  ].map(box),
  ledges: [[960, 372, 280], ...mirror([[700, 905, 175], [880, 760, 130], [300, 330, 170]], W)].map(([x, y, w]) => ({ x, y, w, h: 14 })),
  pads: mirror([[735, 1288, 90]], W).map(([x, y, w]) => ({ x, y, w, h: 12, lift: 1010 })),
  spawns: [[120, 1150], [2080, 1150], [470, 950], [1730, 950], [260, 700], [1940, 700], [700, 470], [1500, 470], [1100, 340], [1100, 1085], [110, 395], [2090, 395]],
  guns: [[470, 950], [1730, 950], [260, 700], [1940, 700], [1100, 1270], [1100, 340], [715, 470], [1485, 470]],
  powers: [[1100, 600], [1100, 1070], [110, 390], [2090, 390]],
  oils: [[380, 1270], [1820, 1270], [385, 300], [1815, 300]],
}
export const MAPS = { glasshouse }

export function rayMap(map, x, y, dx, dy, r = 0) {
  let best = null
  for (const b of map.solids) {
    const hit = sweepBox(x, y, dx, dy, b.x, b.y, b.w, b.h, r)
    if (hit && (!best || hit.t < best.t)) best = hit
  }
  return best
}
export const clear = (map, x0, y0, x1, y1, r = 0) => !rayMap(map, x0, y0, x1 - x0, y1 - y0, r)

// Coarse grid of places a body fits, used by the bots to find a way.
const grids = new Map()
export const CELL = 44
export function grid(map) {
  if (grids.has(map.id)) return grids.get(map.id)
  const cols = Math.ceil(map.w / CELL), rows = Math.ceil(map.h / CELL), open = new Uint8Array(cols * rows), floor = new Uint8Array(cols * rows)
  const fits = (x, y) => !map.solids.some((b) => x + 19 > b.x && x - 19 < b.x + b.w && y + 23 > b.y && y - 23 < b.y + b.h)
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = (c + 0.5) * CELL, y = (r + 0.5) * CELL
    if (!fits(x, y)) continue
    open[r * cols + c] = 1
    if (!fits(x, y + CELL) || map.ledges.some((l) => x > l.x && x < l.x + l.w && l.y >= y && l.y < y + CELL + 22)) floor[r * cols + c] = 1
  }
  const g = { cols, rows, open, floor }
  grids.set(map.id, g)
  return g
}
