export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)
export const lerp = (a, b, t) => a + (b - a) * t
export const approach = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by))
export const turn = (a, b) => {
  let d = (b - a) % (Math.PI * 2)
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return d
}
// Small seeded generator. The seed is kept on the holder so a match can be repeated.
export function random(holder) {
  let t = (holder.seed = (holder.seed + 0x6d2b79f5) | 0)
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
// First contact of a moving point with a box grown by `r`. Returns {t,nx,ny} or null.
export function sweepBox(x, y, dx, dy, bx, by, bw, bh, r = 0) {
  const x0 = bx - r, x1 = bx + bw + r, y0 = by - r, y1 = by + bh + r
  if (x > x0 && x < x1 && y > y0 && y < y1) return { t: 0, nx: 0, ny: -1, inside: true }
  let enter = 0, leave = 1, nx = 0, ny = 0
  if (dx === 0) { if (x <= x0 || x >= x1) return null }
  else {
    const a = (x0 - x) / dx, b = (x1 - x) / dx, lo = Math.min(a, b), hi = Math.max(a, b)
    if (lo > enter) { enter = lo; nx = -Math.sign(dx); ny = 0 }
    leave = Math.min(leave, hi)
  }
  if (dy === 0) { if (y <= y0 || y >= y1) return null }
  else {
    const a = (y0 - y) / dy, b = (y1 - y) / dy, lo = Math.min(a, b), hi = Math.max(a, b)
    if (lo > enter) { enter = lo; nx = 0; ny = -Math.sign(dy) }
    leave = Math.min(leave, hi)
  }
  if (enter > leave || (nx === 0 && ny === 0)) return null
  return { t: enter, nx, ny }
}
// First contact of a moving point with a circle, as a fraction of the move.
export function sweepCircle(x, y, dx, dy, cx, cy, r) {
  const fx = x - cx, fy = y - cy, c = fx * fx + fy * fy - r * r
  if (c <= 0) return 0
  const a = dx * dx + dy * dy, b = fx * dx + fy * dy
  if (a === 0 || b >= 0) return -1
  const d = b * b - a * c
  if (d < 0) return -1
  const t = (-b - Math.sqrt(d)) / a
  return t <= 1 ? t : -1
}
