// Sky, far-off scrapyard, the inside of the mountain, floors and blocks. Painted once, drawn many times.
import { INK, box, canvas, disc, paint, poly, shade } from './art.mjs'
const dice = (n) => () => { n = (n * 1664525 + 1013904223) >>> 0; return n / 4294967296 }
const line = (g, x0, y0, x1, y1, color, w) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.strokeStyle = color; g.lineWidth = w; g.stroke() }

export function sky() { // one tall strip: night at the top, furnace light at the bottom
  const c = canvas(4, 512), g = c.getContext('2d'), k = g.createLinearGradient(0, 0, 0, 512)
  for (const [at, color] of [[0, '#141a4a'], [0.3, '#3b2f78'], [0.55, '#8a4a90'], [0.76, '#e8706e'], [0.9, '#ffb060'], [1, '#ffd98a']]) k.addColorStop(at, color)
  g.fillStyle = k; g.fillRect(0, 0, 4, 512)
  return c
}
export const sun = () => paint(420, 420, (g) => { const k = g.createRadialGradient(0, 0, 60, 0, 0, 210); k.addColorStop(0, 'rgba(255,236,180,.9)'); k.addColorStop(0.32, 'rgba(255,200,130,.35)'); k.addColorStop(1, 'rgba(255,160,110,0)'); g.fillStyle = k; g.fillRect(-210, -210, 420, 420); disc(g, 0, 0, 74, '#fff0c4', 0) }, 210, 210, 1)

// Chimneys, cranes and heaps on the horizon. Repeats every `w`.
export function skyline(seed, color, w = 1500, h = 420, busy = 1) {
  const r = dice(seed)
  return paint(w, h, (g) => {
    g.fillStyle = color
    g.beginPath(); g.moveTo(0, h); let y = h * 0.62; const y0 = y
    for (let x = 0; x <= w; x += 50) { y = x > w - 120 ? y + (y0 - y) * 0.5 : Math.max(h * 0.42, Math.min(h * 0.8, y + (r() - 0.5) * 60)); g.lineTo(x, y); g.lineTo(x + 30, y + (r() - 0.5) * 16) } g.lineTo(w, h); g.fill()
    for (let i = 0; i < 7 * busy; i++) {
      const x = 60 + r() * (w - 240), kind = r()
      if (kind < 0.42) { const k = 18 + r() * 16, t = 40 + r() * 130; g.fillRect(x, t, k, h); g.fillRect(x - 5, t, k + 10, 12); g.fillRect(x - 3, t + 34, k + 6, 5) }
      else if (kind < 0.7) { const t = 60 + r() * 90; g.fillRect(x, t, 12, h); g.fillRect(x - 60, t, 190, 10); g.fillRect(x + 110, t, 3, 90); g.fillRect(x + 100, t + 86, 23, 18); g.beginPath(); g.moveTo(x, t - 34); g.lineTo(x + 12, t - 34); g.lineTo(x + 124, t + 3); g.lineTo(x - 58, t + 3); g.lineTo(x, t - 30); g.fill() }
      else { const t = 170 + r() * 70, k = 70 + r() * 70; g.beginPath(); g.ellipse(x, t + 20, k / 2, 34, 0, Math.PI, 0); g.fill(); g.fillRect(x - k / 2, t + 20, k, h) }
    }
  }, 0, 0, 1)
}

// The wall behind a storey: patched sheets, windows, pipes. Dark and quiet, so robots stand out.
const props = ['window', 'fan', 'lamp', 'window', 'shelf', 'poster', 'window', 'board', 'lamp', 'window', 'shelf']
export function wall(seed, tone, number = 0) {
  const r = dice(seed), w = 520, h = 232
  return paint(w, h, (g) => {
    g.fillStyle = tone; g.fillRect(0, 0, w, h)
    for (let x = 0; x < w;) { const k = 60 + Math.floor(r() * 3) * 35, e = Math.min(w, x + k); g.fillStyle = shade(tone, (r() - 0.5) * 0.12); g.fillRect(x, 0, e - x, h); g.fillStyle = 'rgba(10,8,30,.22)'; g.fillRect(x, 0, 2.5, h); for (let y = 22; y < h; y += 52) { g.beginPath(); g.arc(x + 8, y, 1.8, 0, 7); g.arc(e - 8, y, 1.8, 0, 7); g.fill() } x = e }
    // Two things on every sheet: a window, a fan, a shelf of pots, a poster, a lamp or a gauge board
    const dark = shade(tone, -0.34), pale = shade(tone, 0.2), ink = 'rgba(10,8,30,.35)'
    for (let i = 0; i < 2; i++) {
      const x = 34 + i * 258 + r() * 70, y = 48 + r() * 18, kind = props[(seed + i * 3) % props.length]
      if (kind === 'window') { g.fillStyle = ink; g.fillRect(x - 4, y - 4, 84, 62); const k = g.createLinearGradient(0, y, 0, y + 54); k.addColorStop(0, '#6d5aa8'); k.addColorStop(1, '#f0906e'); g.fillStyle = k; g.globalAlpha = 0.5; g.fillRect(x, y, 76, 54); g.globalAlpha = 1; line(g, x + 38, y, x + 38, y + 54, dark, 4); line(g, x, y + 27, x + 76, y + 27, dark, 4) }
      if (kind === 'fan') { g.fillStyle = ink; g.beginPath(); g.arc(x + 45, y + 40, 44, 0, 7); g.fill(); g.fillStyle = shade(tone, 0.1); for (let b = 0; b < 5; b++) { const a = b * 1.257 + 0.3; g.beginPath(); g.moveTo(x + 45, y + 40); g.arc(x + 45, y + 40, 37, a, a + 0.62); g.fill() } g.fillStyle = dark; g.beginPath(); g.arc(x + 45, y + 40, 8, 0, 7); g.fill(); g.strokeStyle = dark; g.lineWidth = 5; g.beginPath(); g.arc(x + 45, y + 40, 43, 0, 7); g.stroke() }
      if (kind === 'shelf') { for (const q of [36, 84]) { g.fillStyle = shade(tone, -0.14); g.fillRect(x - 2, y + q, 116, 3); let u = x; while (u < x + 104) { const pw = 13 + r() * 13, ph = 14 + r() * 16; g.fillStyle = shade(tone, r() < 0.3 ? 0.24 : 0.12); g.beginPath(); g.roundRect(u, y + q - ph, pw, ph, 4); g.fill(); u += pw + 5 } } }
      if (kind === 'poster') { g.save(); g.translate(x + 40, y + 46); g.rotate((r() - 0.5) * 0.12); g.fillStyle = shade(tone, 0.26); g.fillRect(-30, -40, 60, 80); g.fillStyle = dark; g.beginPath(); g.arc(0, -10, 18, 0, 7); g.fill(); g.fillStyle = shade(tone, 0.26); g.fillRect(-11, -14, 8, 8); g.fillRect(3, -14, 8, 8); g.fillStyle = dark; g.fillRect(-20, 17, 40, 5); g.fillRect(-14, 26, 28, 5); g.restore() }
      if (kind === 'lamp') { line(g, x + 45, 0, x + 45, 34, dark, 3); const k = g.createLinearGradient(0, 46, 0, 200); k.addColorStop(0, 'rgba(255,214,140,.3)'); k.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = k; g.beginPath(); g.moveTo(x + 30, 46); g.lineTo(x + 60, 46); g.lineTo(x + 118, 200); g.lineTo(x - 28, 200); g.fill(); g.fillStyle = dark; g.beginPath(); g.moveTo(x + 38, 30); g.lineTo(x + 52, 30); g.lineTo(x + 64, 47); g.lineTo(x + 26, 47); g.fill(); g.fillStyle = '#ffe2a0'; g.fillRect(x + 34, 46, 22, 4) }
      if (kind === 'board') { g.fillStyle = ink; g.beginPath(); g.roundRect(x, y, 104, 62, 6); g.fill(); for (let q = 0; q < 3; q++) { g.fillStyle = pale; g.beginPath(); g.arc(x + 20 + q * 32, y + 24, 12, 0, 7); g.fill(); const a = -2.4 + r() * 2; line(g, x + 20 + q * 32, y + 24, x + 20 + q * 32 + Math.cos(a) * 9, y + 24 + Math.sin(a) * 9, dark, 2.6) } g.fillStyle = shade(tone, 0.12); g.fillRect(x + 10, y + 46, 84, 7) }
    }
    if (number) { g.save(); g.translate(w / 2 + 6, 150); g.font = '150px Lilita, "Arial Black", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = shade(tone, 0.16); g.globalAlpha = 0.75; g.fillText(String(number), 0, 0); g.restore() }
    if (r() < 0.8) { const y = 18 + r() * 14; line(g, 0, y, w, y, 'rgba(10,8,30,.3)', 11); line(g, 0, y - 1, w, y - 1, shade(tone, 0.14), 6) }
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(12,8,34,.42)'); s.addColorStop(0.35, 'rgba(12,8,34,0)'); s.addColorStop(1, 'rgba(12,8,34,.12)'); g.fillStyle = s; g.fillRect(0, 0, w, h)
  }, 0, 0, 1)
}

const TIN = ['#4d8fa8', '#c0643f', '#d29a35', '#7a6bb0', '#5a9a6a', '#b34d63']
const rust = (g, x, y, w, h, r) => { g.fillStyle = 'rgba(60,20,30,.16)'; for (let i = 0; i < w * h / 5200; i++) { g.beginPath(); g.ellipse(x + r() * w, y + r() * h, 4 + r() * 12, 2 + r() * 5, 0, 0, 7); g.fill() } }
// One solid, drawn to its own size.
export function solid(b) {
  const r = dice(b.n + 5), pad = 6, { w, h } = b
  return paint(w + pad * 2, h + pad * 2, (g) => {
    if (b.look === 'slab') {
      box(g, 0, 0, w, h, 5, '#5b628f'); g.save(); g.beginPath(); g.roundRect(1.5, 1.5, w - 3, h - 3, 4); g.clip()
      g.fillStyle = '#474d78'; g.fillRect(0, 12, w, h); g.fillStyle = '#373b62'; for (let x = 10; x < w; x += 26) { g.beginPath(); g.moveTo(x, 14); g.lineTo(x + 13, 14); g.lineTo(x + 6.5, h - 4); g.fill() }
      g.fillStyle = '#dfe6ff'; g.fillRect(0, 0, w, 5); g.fillStyle = '#9aa6d6'; g.fillRect(0, 5, w, 3)
      g.restore()
    } else if (b.look === 'container') {
      const c = TIN[Math.floor(r() * TIN.length)]; box(g, 0, 0, w, h, 5, c); g.fillStyle = shade(c, -0.18); for (let x = 12; x < w - 12; x += 15) g.fillRect(x, 10, 6, h - 18)
      rust(g, 6, 8, w - 12, h - 14, r); g.fillStyle = shade(c, 0.45); g.fillRect(3, 2.5, w - 6, 5); g.fillStyle = shade(c, -0.35); g.fillRect(3, h - 8, w - 6, 5); box(g, w / 2 - 22, h / 2 - 9, 44, 18, 3, shade(c, 0.6), 2.2); g.fillStyle = INK; for (let i = 0; i < 3; i++) g.fillRect(w / 2 - 15 + i * 11, h / 2 - 4, 7, 8)
    } else if (b.look === 'boiler') {
      const c = TIN[Math.floor(r() * TIN.length)]; box(g, 0, 0, w, h, 14, c); g.fillStyle = shade(c, -0.2); g.fillRect(w * 0.62, 6, w * 0.3, h - 12); g.fillStyle = shade(c, 0.4); g.fillRect(9, 14, 6, h - 30); g.fillRect(12, 2.5, w - 24, 4); for (const y of [h * 0.3, h * 0.72]) { g.fillStyle = INK; g.fillRect(1, y, w - 2, 7); g.fillStyle = shade(c, 0.15); g.fillRect(2, y + 1.5, w - 4, 4) } disc(g, w / 2, h * 0.51, 9, '#f3efff', 2.6); line(g, w / 2, h * 0.51, w / 2 + 4, h * 0.51 - 5, '#f2493d', 2.2)
    } else if (b.look === 'post') {
      box(g, 0, 0, w, h, 4, '#747ca8'); g.fillStyle = '#565d88'; g.fillRect(w * 0.6, 3, w * 0.3, h - 6); for (let y = 16; y < h - 10; y += 34) { g.fillStyle = INK; g.fillRect(1, y, w - 2, 3) } g.fillStyle = '#c3cbf0'; g.fillRect(3, 2, w - 6, 4)
    } else {
      // A block of concrete or a steel safe. Wood is only ever a crate that opens.
      const c = r() < 0.5 ? '#7f86a8' : '#8d6a94'; box(g, 0, 0, w, h, 5, c); g.fillStyle = shade(c, -0.16); g.fillRect(3, h * 0.55, w - 6, h * 0.45 - 3); box(g, 9, 11, w - 18, h - 20, 3, null, 2); line(g, w / 2 - 9, h / 2, w / 2 + 9, h / 2, shade(c, 0.4), 4); g.fillStyle = shade(c, 0.45); g.fillRect(3, 2.5, w - 6, 4); for (const [x, y] of [[6, 9], [w - 6, 9], [6, h - 7], [w - 6, h - 7]]) { g.fillStyle = shade(c, 0.5); g.beginPath(); g.arc(x, y, 1.9, 0, 7); g.fill() }
    }
  }, pad, pad)
}
export const ledge = (l) => paint(l.w + 8, 40, (g) => {
  if (l.look === 'grate') { // open bars you can see through, with a small arrow: up and down are both free here
    g.fillStyle = 'rgba(28,20,48,.35)'; g.fillRect(2, 3, l.w - 4, 9); g.fillStyle = INK; for (let x = 6; x < l.w - 4; x += 12) g.fillRect(x, 4, 4.4, 9); box(g, 0, 0, l.w, 5, 2, '#ffd86a', 2.4); g.fillStyle = '#ffc93c'; for (let x = 7; x < l.w - 4; x += 12) g.fillRect(x, 6, 2.2, 6)
    for (let x = l.w / 2 % 130 < 14 ? 130 : l.w / 2 % 130; x < l.w - 12; x += 130) poly(g, [[x - 8, 17], [x + 8, 17], [x, 25]], '#ffd86a', 2.2)
  }
  else { for (const x of [10, l.w - 10]) { line(g, x, 8, x + (x < 20 ? 14 : -14), 26, INK, 7); line(g, x, 8, x + (x < 20 ? 14 : -14), 26, '#6d74a4', 3) } box(g, 0, 0, l.w, 11, 3, '#b87a4a', 2.8); g.fillStyle = '#ffd9a8'; g.fillRect(3, 1.4, l.w - 6, 2.4); g.fillStyle = 'rgba(28,20,48,.35)'; for (let x = 34; x < l.w - 10; x += 38) g.fillRect(x, 3, 2, 7) }
}, 4, 4)
export const pad = () => paint(100, 40, (g) => { for (const x of [-26, 0, 26]) { for (const [c, k] of [[INK, 7], ['#dfe4f2', 3]]) { g.beginPath(); g.moveTo(x - 8, 14); g.lineTo(x + 8, 9); g.lineTo(x - 8, 4); g.lineTo(x + 8, 0); g.strokeStyle = c; g.lineWidth = k; g.stroke() } } box(g, -42, -9, 84, 10, 4, '#ff5a78', 2.8); g.fillStyle = '#ffd0da'; g.fillRect(-37, -7, 74, 2.6); poly(g, [[-7, -1.500], [0, -7], [7, -1.5]], '#fff', 0) }, 50, 20)
export const plate = (wall, team) => paint(wall ? 24 : 116, wall ? 116 : 24, (g) => { const w = wall ? 15 : 104, h = wall ? 104 : 15; box(g, -w / 2, -h / 2, w, h, 4, team, 3); g.fillStyle = 'rgba(255,255,255,.5)'; if (wall) g.fillRect(-4, -h / 2 + 5, 2.6, h - 10); else g.fillRect(-w / 2 + 5, -4.500, w - 10, 2.6); for (const k of [-0.38, 0, 0.38]) disc(g, wall ? 1.500 : k * w, wall ? k * h : 1.5, 2.2, INK, 0) })
