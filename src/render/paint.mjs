// Small brushes shared by every painted part. All art in the game comes from these files, nothing is loaded.
export const INK = '#13202c'
export const LOOKS = [
  { name: 'Sprout', base: '#ff6a4d', light: '#ffa98a', dark: '#b93a35', iris: '#22c7b8' },
  { name: 'Bulb', base: '#ffc93c', light: '#fff0a0', dark: '#cf8420', iris: '#5b6cff' },
  { name: 'Funnel', base: '#e8485f', light: '#ff96a0', dark: '#9c2745', iris: '#ffd24a' },
  { name: 'Scope', base: '#7d8cff', light: '#c3caff', dark: '#4650b5', iris: '#ffe05c' },
  { name: 'Lid', base: '#f58b3b', light: '#ffc58a', dark: '#b2541f', iris: '#7ff0ff' },
  { name: 'Spinner', base: '#5fd58a', light: '#bff7bd', dark: '#2b8f68', iris: '#ff7ab0' },
  { name: 'Siren', base: '#f3efe2', light: '#ffffff', dark: '#a9a59d', iris: '#ff4d4d' },
  { name: 'Moth', base: '#c08bff', light: '#e9d1ff', dark: '#7a4bc0', iris: '#b8ff6a' },
]
export const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
export const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round((v + (y[i] - v) * t) * 255).toString(16).padStart(2, '0')).join('') }
export const fade = (hex, a) => hex + Math.round(a * 255).toString(16).padStart(2, '0')

export function seeded(seed) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), seed | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}
export const down = (c, y0, y1, ...stops) => { const g = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s)); return g }
export const ball = (c, x, y, r, ...stops) => { const g = c.createRadialGradient(x, y, 0, x, y, r); stops.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s)); return g }
export const disc = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, 7); if (fill) { c.fillStyle = fill; c.fill() } }
export const pill = (c, x, y, w, h, r, fill) => { c.beginPath(); c.roundRect(x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill() } }
export const line = (c, pts, color, width, cap = 'round') => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.strokeStyle = color; c.lineWidth = width; c.lineCap = cap; c.lineJoin = 'round'; c.stroke() }

// Enamel: a lit shape with a dark outline, a soft lower shade and one hard glint along the top.
export function enamel(c, shape, box, colors, { ink = 2.2, glint = 0.75, shade = 0.5 } = {}) {
  const [x, y, w, h] = box
  shape(c); c.strokeStyle = INK; c.lineWidth = ink * 2; c.lineJoin = 'round'; c.stroke()
  c.save(); shape(c); c.clip()
  c.fillStyle = down(c, y, y + h, [0, colors.light], [0.28, colors.base], [0.72, colors.base], [1, colors.dark]); c.fillRect(x - 4, y - 4, w + 8, h + 8)
  if (shade) { const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, fade('#ffffff', 0.22)); g.addColorStop(0.35, fade('#ffffff', 0)); g.addColorStop(0.62, fade(colors.dark, 0)); g.addColorStop(1, fade(colors.dark, shade)); c.fillStyle = g; c.fillRect(x - 4, y - 4, w + 8, h + 8) }
  if (glint) { c.globalAlpha = glint; shape(c); c.strokeStyle = colors.light; c.lineWidth = 2.2; c.translate(0.8, 1.2); shape(c); c.globalCompositeOperation = 'source-atop'; c.stroke(); c.translate(-0.8, -1.2) }
  c.restore()
}
export const STEEL = { light: '#dfe9ee', base: '#93a5b1', dark: '#4e5f6e' }
export const IRON = { light: '#7f93a3', base: '#465866', dark: '#263541' }
export const BRASS = { light: '#fff0b0', base: '#e9b246', dark: '#9a6420' }
export const COPPER = { light: '#ffc9a0', base: '#d9764a', dark: '#8a3a2a' }
export const WOOD = { light: '#e3b27c', base: '#a9683f', dark: '#5f3527' }

export function leaf(c, x, y, len, angle, width, fill, vein) {
  c.save(); c.translate(x, y); c.rotate(angle)
  c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(len * 0.25, -width, len * 0.75, -width * 0.9, len, 0); c.bezierCurveTo(len * 0.75, width * 0.9, len * 0.25, width, 0, 0)
  c.fillStyle = fill; c.fill()
  if (vein) { c.beginPath(); c.moveTo(len * 0.05, 0); c.lineTo(len * 0.9, 0); c.strokeStyle = vein; c.lineWidth = Math.max(0.6, width * 0.12); c.stroke() }
  c.restore()
}
export function rivet(c, x, y, r = 1.5, light = '#ffffff', dark = INK) { disc(c, x + 0.3, y + 0.5, r, fade(dark, 0.7)); disc(c, x, y, r * 0.85, fade(light, 0.85)) }
