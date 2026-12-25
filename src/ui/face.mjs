import { LOOKS } from '../render/paint.mjs'
// Small pictures for the menus, copied out of the game's own sheet of parts.
export function createFaces(atlas) {
  const cache = new Map(), Q = 2
  const picture = (key, w, h, fn) => { if (!cache.has(key)) { const c = document.createElement('canvas'); c.width = w * Q; c.height = h * Q; const g = c.getContext('2d'); g.scale(Q, Q); g.imageSmoothingQuality = 'high'; fn(g); cache.set(key, c.toDataURL()) } return cache.get(key) }
  // Draws one part with its own middle at x, y.
  const part = (g, name, x, y, k = 1, turn = 0) => { const s = atlas.get(name); if (!s) return; g.save(); g.translate(x, y); g.rotate(turn); g.scale(k, k); const S = atlas.sheet.width; g.drawImage(atlas.sheet, s.u0 * S, s.v0 * S, (s.u1 - s.u0) * S, (s.v1 - s.v0) * S, -s.w / 2, -s.h / 2, s.w, s.h); g.restore() }
  return {
    robot: (look, size = 44) => picture(`r${look}-${size}`, size, size, (g) => { const k = size / 62; part(g, 'body' + look, size / 2, size * .56, k); part(g, 'iris' + look, size / 2 + 5 * k, size * .56 + 2 * k, k) }),
    gun: (id, tier = 0, w = 74, h = 34) => picture(`g${id}${tier}-${w}`, w, h, (g) => { const s = atlas.get(id + tier); if (!s) return; const k = Math.min((w - 6) / s.w, (h - 4) / s.h); part(g, id + tier, w / 2, h / 2, k) }),
    any: (name, size = 30) => picture(`a${name}-${size}`, size, size, (g) => { const s = atlas.get(name); if (!s) return; const k = (size - 2) / Math.max(s.w, s.h); part(g, name, size / 2, size / 2, k) }),
    color: (look) => LOOKS[look]?.base || '#fff',
  }
}
