import { robots } from './robots.mjs'
import { guns } from './guns.mjs'
import { parts } from './parts.mjs'
import { INK } from './paint.mjs'
// Packs every painted part into one sheet, then hands out short draw calls for them.
export const canvasOf = (w, h) => { if (typeof document === 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const SIZE = 2048, GAP = 6

export function createAtlas(gl, { scale = 3, font = 'system-ui' } = {}) {
  const sheet = canvasOf(SIZE, SIZE), c = sheet.getContext('2d')
  const list = [], sprites = new Map()
  const add = (name, w, h, paint) => list.push({ name, w, h, paint })
  robots(add); guns(add); parts(add)
  list.sort((a, b) => b.h - a.h)
  let x = GAP, y = GAP, row = 0
  const place = (w, h) => {
    if (x + w + GAP > SIZE) { x = GAP; y += row + GAP; row = 0 }
    if (y + h + GAP > SIZE) throw new Error('The sheet is full')
    const at = [x, y]; x += w + GAP; row = Math.max(row, h); return at
  }
  const keep = (name, px, py, pw, ph, w, h) => sprites.set(name, { u0: px / SIZE, v0: py / SIZE, u1: (px + pw) / SIZE, v1: (py + ph) / SIZE, w, h })
  for (const s of list) {
    const pw = Math.ceil(s.w * scale), ph = Math.ceil(s.h * scale), [px, py] = place(pw, ph)
    c.save(); c.beginPath(); c.rect(px, py, pw, ph); c.clip(); c.translate(px + pw / 2, py + ph / 2); c.scale(scale, scale); s.paint(c); c.restore()
    keep(s.name, px, py, pw, ph, s.w, s.h)
  }
  const mark = { x, y: y + row + GAP }
  // Name tags change per match, so they live in their own strip at the bottom of the sheet.
  function labels(names) {
    x = GAP; y = mark.y; row = 0
    c.clearRect(0, mark.y, SIZE, SIZE - mark.y)
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'
    for (const [key, text, size, color] of names) {
      c.font = `${size * scale}px ${font}`
      const pw = Math.ceil(c.measureText(text).width + 8 * scale), ph = Math.ceil(size * 1.6 * scale), [px, py] = place(pw, ph)
      c.strokeStyle = INK; c.lineWidth = Math.max(3, size * 0.32) * scale * 0.8; c.strokeText(text, px + pw / 2, py + ph / 2)
      c.fillStyle = color; c.fillText(text, px + pw / 2, py + ph / 2)
      keep(key, px, py, pw, ph, pw / scale, ph / scale)
    }
    gl?.load(0, sheet)
  }
  const get = (name) => sprites.get(name)
  function put(name, x, y, sx = 1, sy = sx, turn = 0, r = 1, g = 1, b = 1, a = 1, light = 0, flash = 0) {
    const s = sprites.get(name)
    if (!s) return
    gl.quad(0, s.u0, s.v0, s.u1, s.v1, x, y, s.w * sx, s.h * sy, turn, r, g, b, a, light, flash)
  }
  return { sheet, labels, get, put, has: (n) => sprites.has(n), used: () => (y + row) / SIZE }
}
