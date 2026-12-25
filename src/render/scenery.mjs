import { BRASS, COPPER, INK, STEEL, ball, disc, down, enamel, fade, leaf, line, mix, pill, rivet, seeded } from './paint.mjs'
import { frond } from './parts.mjs'
import { canvasOf } from './atlas.mjs'
// The glasshouse itself, painted once when a match loads. Solids are dark with bright tops so a floor always reads as a floor.
const DARK = { light: '#3f6470', base: '#23404d', dark: '#13262f' }, SOIL = '#4a2f35'

function glass(c, x, y, w, h, tint) { c.fillStyle = tint; c.fillRect(x, y, w, h) }

// Far picture: a dusk sky through old iron arches. Near picture: plant shadows and hanging lamps with holes to see through.
export function paintBackdrop(size = 2048) {
  const sheet = canvasOf(size, size), c = sheet.getContext('2d'), w = 2048, h = 1024, r = seeded(7)
  c.scale(size / 2048, size / 2048)
  c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip()
  c.fillStyle = down(c, 0, h, [0, '#3b3f7a'], [0.3, '#7a5a98'], [0.55, '#d77f8f'], [0.74, '#ffb488'], [0.88, '#ffdca6'], [1, '#e9b58f']); c.fillRect(0, 0, w, h)
  c.fillStyle = ball(c, 1180, 640, 620, [0, '#fff6d8'], [0.1, '#ffeebf'], [0.13, fade('#ffdf9f', 0.75)], [0.45, fade('#ffc38a', 0.3)], [1, fade('#ffb488', 0)]); c.fillRect(0, 0, w, h)
  for (let i = 0; i < 26; i++) { // long flat clouds
    const x = r() * w, y = 120 + r() * 430, l = 120 + r() * 340
    c.fillStyle = fade(y < 330 ? '#b07fae' : '#ffc9a4', 0.2 + r() * 0.2); c.beginPath(); c.ellipse(x, y, l, 5 + r() * 13, 0, 0, 7); c.fill()
  }
  for (const [y, k, a, n] of [[760, '#b9788f', 0.55, 9], [830, '#8d5f86', 0.6, 13]]) { // hills and far trees
    c.fillStyle = fade(k, a); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 16) c.lineTo(x, y - Math.sin(x / 190 + n) * 34 - Math.sin(x / 61 + n * 3) * 10 - (n > 10 ? Math.abs(Math.sin(x / 23)) * 14 : 0)); c.lineTo(w, h); c.fill()
  }
  // the roof: ribs, panes and a few that are missing
  const rib = '#54407a'
  for (let i = -1; i < 5; i++) {
    const x = i * 512 + 100, top = 60
    for (const [a, b] of [[0, 1], [0.12, 0.6], [0.25, 0.45]]) { c.beginPath(); c.moveTo(x + a * 256, h); c.lineTo(x + a * 256, 460); c.bezierCurveTo(x + a * 256, 180, x + 150 + a * 60, top + a * 220, x + 256, top + a * 220); c.bezierCurveTo(x + 362 - a * 60, top + a * 220, x + 512 - a * 256, 180, x + 512 - a * 256, 460); c.lineTo(x + 512 - a * 256, h); c.strokeStyle = fade(rib, 0.62 * b); c.lineWidth = 13 * b; c.stroke() }
    for (let k = 1; k < 8; k++) line(c, [[x + k * 64, h], [x + k * 64, 250 + Math.abs(k - 4) * 46]], fade(rib, 0.32), 3)
    for (let y = 300; y < h; y += 118) line(c, [[x + 6, y + 160], [x + 506, y + 160]], fade(rib, 0.32), 4)
    for (let n = 0; n < 9; n++) { const k = Math.floor(r() * 8), q = Math.floor(r() * 5); glass(c, x + k * 64 + 3, 462 + q * 118, 58, 112, fade(r() < 0.5 ? '#ffffff' : '#7a5a98', 0.05 + r() * 0.1)) }
    disc(c, x + 256, top + 4, 22, fade(rib, 0.7)); disc(c, x + 256, top + 4, 12, fade('#ffcf9a', 0.55))
  }
  for (let i = 0; i < 9; i++) { // slanting light
    const x = 200 + i * 210 + r() * 60, s = 40 + r() * 80; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + s, 0); c.lineTo(x + s - 420, h); c.lineTo(x - 540, h); c.closePath(); c.fillStyle = down(c, 0, h, fade('#fff0c8', 0.17), fade('#ffdca6', 0.06), fade('#ffdca6', 0)); c.fill()
  }
  c.fillStyle = down(c, 620, h, fade('#e79a8c', 0), fade('#8d5f86', 0.5)); c.fillRect(0, 620, w, h - 620)
  c.restore()

  // near layer
  c.save(); c.translate(0, h); c.beginPath(); c.rect(0, 0, w, h); c.clip()
  const shade = '#3a4a78', lit = '#5a659c'
  for (let i = 0; i < 26; i++) { const x = r() * w, s = 150 + r() * 260, base = h + 20; for (let k = 0; k < 7; k++) frond(c, x + (r() - 0.5) * 30, base, s * (0.7 + r() * 0.5), -1.57 + (k - 3) * 0.3, fade(shade, 0.8), fade(i % 3 ? shade : lit, 0.8)) }
  for (let i = 0; i < 16; i++) { // broad leaves
    const x = r() * w, y = h - 40 - r() * 120; for (let k = 0; k < 4; k++) { const a = -1.57 + (k - 1.5) * 0.5 + (r() - 0.5) * 0.3, l = 90 + r() * 120; line(c, [[x, h], [x + Math.cos(a) * 60, y]], fade(shade, 0.85), 6); leaf(c, x + Math.cos(a) * 60, y, l, a, l * 0.34, fade(k % 2 ? shade : lit, 0.85), fade('#7884b8', 0.6)) }
  }
  for (let i = 0; i < 20; i++) { // vines from the roof
    const x = r() * w, l = 120 + r() * 330; let px = x; for (let y = -10; y < l; y += 15) { const nx = x + Math.sin(y / 46 + i) * 15; line(c, [[px, y - 15], [nx, y]], fade(shade, 0.7), 3.4); leaf(c, nx, y, 23, (y / 15) % 2 ? 0.7 : 2.4, 7, fade((y / 15) % 3 ? shade : lit, 0.72)); px = nx }
  }
  for (const [x, l] of [[190, 250], [560, 150], [900, 330], [1310, 190], [1660, 300], [1950, 160]]) {
    line(c, [[x, -10], [x, l]], fade(shade, 0.85), 4); c.fillStyle = ball(c, x, l + 30, 90, fade('#ffe3a0', 0.6), fade('#ffc97a', 0.18), fade('#ffc97a', 0)); c.fillRect(x - 90, l - 60, 180, 180)
    c.beginPath(); c.moveTo(x - 30, l + 22); c.quadraticCurveTo(x, l - 24, x + 30, l + 22); c.closePath(); c.fillStyle = shade; c.fill(); disc(c, x, l + 27, 11, '#fff0c0')
  }
  c.restore()
  return sheet
}

function vine(c, r, x, y, len, thick = 1) {
  let px = x, py = y
  for (let i = 0; i * 7 < len; i++) {
    const nx = x + Math.sin(i * 0.5 + x) * 4 * thick, ny = y + i * 7; line(c, [[px, py], [nx, ny]], '#1c4a40', 2 * thick)
    leaf(c, nx, ny, (8 + r() * 5) * thick * (1 - (i * 7) / len * 0.4), i % 2 ? 0.5 + r() * 0.4 : 2.3 + r() * 0.4, 3.6 * thick, r() < 0.4 ? '#8edb66' : r() < 0.6 ? '#46a35c' : '#2c7a55', fade('#1c4a40', 0.35)); px = nx; py = ny
  }
}
function moss(c, r, x, y, w) { // the bright lip that says: stand here
  c.beginPath(); c.moveTo(x - 3, y + 3); for (let i = 0; i <= w; i += 6) c.lineTo(x + i, y - 3.5 - r() * 2.4)
  c.lineTo(x + w + 3, y + 3); for (let i = w; i >= 0; i -= 9) { const d = 7 + r() * 9; c.quadraticCurveTo(x + i + 1, y + d, x + i - 4.5, y + 5) } c.closePath()
  c.strokeStyle = INK; c.lineWidth = 3.4; c.lineJoin = 'round'; c.stroke(); c.fillStyle = down(c, y - 6, y + 14, '#dcf77f', '#86d45c', '#2f8a56'); c.fill()
  for (let i = 5; i < w - 3; i += 5 + r() * 9) line(c, [[x + i, y - 1], [x + i + 1.5, y + 3 + r() * 4]], fade('#2f8a56', 0.55), 1.4)
  line(c, [[x + 2, y - 3.4], [x + w - 2, y - 3.4]], fade('#f8ffc4', 0.85), 1.6)
}
function trough(c, r, b) { // riveted iron planter
  const { x, y, w, h } = b
  c.beginPath(); c.roundRect(x, y, w, h, 7); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(); c.fillStyle = down(c, y, y + h, DARK.light, DARK.base, DARK.dark); c.fill()
  c.save(); c.clip()
  c.fillStyle = SOIL; c.fillRect(x, y, w, 11); for (let i = 0; i < w; i += 9) disc(c, x + i + r() * 6, y + 6 + r() * 5, 1.3, fade('#8a5a50', 0.8))
  c.fillStyle = fade('#0c1a22', 0.55); c.fillRect(x, y + 11, w, 3); c.fillStyle = fade('#8fc4c8', 0.5); c.fillRect(x, y + 14, w, 1.5)
  for (let i = 30; i < w; i += 74) { c.fillStyle = fade('#0c1a22', 0.5); c.fillRect(x + i, y + 14, 2.5, h); c.fillStyle = fade('#8fc4c8', 0.25); c.fillRect(x + i + 2.5, y + 14, 1.5, h) }
  if (h > 24) for (let i = 14; i < w; i += 18.5) { rivet(c, x + i, y + 19.5, 1.5, '#9fc6cc'); if (h > 60) rivet(c, x + i, y + h - 8, 1.5, '#9fc6cc') }
  for (let n = 0; n < w * h / 5200; n++) { const px = x + r() * w, py = y + 18 + r() * h; c.fillStyle = fade('#b0603f', 0.16); c.beginPath(); c.ellipse(px, py, 8 + r() * 14, 4 + r() * 9, 0, 0, 7); c.fill() }
  c.fillStyle = fade('#0c1a22', 0.45); c.fillRect(x, y + h - 4, w, 4); c.restore()
}
function wallBricks(c, r, x, y, w, h) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#182b38'; c.fillRect(x, y, w, h)
  for (let j = 0; j * 20 < h; j++) for (let i = -1; i * 42 < w; i++) { const v = r(); c.fillStyle = mix('#20394a', v < 0.12 ? '#3b5a62' : '#2b4958', r()); c.beginPath(); c.roundRect(x + i * 42 + (j % 2) * 21 + 1.4, y + j * 20 + 1.4, 39, 17, 2.5); c.fill(); if (v > 0.93) disc(c, x + i * 42 + 20, y + j * 20 + 10, 5, fade('#86d45c', 0.35)) }
  c.restore()
}
function boiler(c, r, b) { // the copper heart in the middle of the map
  const { x, y, w, h } = b, mid = x + w / 2, eye = y + h * 0.52
  for (const [px, s] of [[x + 26, -1], [x + w - 26, 1]]) { line(c, [[px, y + 20], [px, y - 22], [px + s * 30, y - 22], [px + s * 30, y - 640]], INK, 15); line(c, [[px, y + 20], [px, y - 22], [px + s * 30, y - 22], [px + s * 30, y - 640]], '#3c5b68', 9.5); line(c, [[px - 2.4, y + 20], [px - 2.4, y - 24], [px + s * 30 - 2.4, y - 24], [px + s * 30 - 2.4, y - 640]], fade('#a9d3d6', 0.45), 2); for (let k = 90; k < 600; k += 130) { pill(c, px + s * 30 - 9.5, y - k, 19, 9, 2, INK); pill(c, px + s * 30 - 8, y - k + 1.5, 16, 6, 1.5, '#6c8c96') } }
  enamel(c, (c) => { c.beginPath(); c.roundRect(x, y, w, h, 20) }, [x, y, w, h], COPPER, { ink: 3, shade: 0.75 })
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, 20); c.clip()
  for (const yy of [y + 26, y + h - 38]) { c.fillStyle = fade('#5a2520', 0.55); c.fillRect(x, yy, w, 13); c.fillStyle = fade('#ffd9b8', 0.5); c.fillRect(x, yy, w, 1.8); for (let i = 10; i < w; i += 16) rivet(c, x + i, yy + 7, 2, '#ffd9b8') }
  for (let n = 0; n < 11; n++) { c.fillStyle = fade('#4fc3a8', 0.14 + r() * 0.12); c.beginPath(); c.ellipse(x + r() * w, y + h * (0.2 + r() * 0.8), 5 + r() * 15, 9 + r() * 20, 0, 0, 7); c.fill() }
  c.restore()
  disc(c, mid, eye, 49, INK); disc(c, mid, eye, 45.5, down(c, eye - 46, eye + 46, BRASS.light, BRASS.base, BRASS.dark)); for (let i = 0; i < 10; i++) rivet(c, mid + Math.cos(i * 0.628) * 40, eye + Math.sin(i * 0.628) * 40, 2.3, '#fff6cf'); disc(c, mid, eye, 34, INK)
  disc(c, mid, eye, 31, ball(c, mid, eye + 12, 40, '#fff7c8', '#ffb33f', '#e2542f', '#7a2438'))
  for (const [dx, l] of [[-13, 21], [0, 32], [13, 23]]) { c.beginPath(); c.moveTo(mid + dx - 9, eye + 24); c.quadraticCurveTo(mid + dx - 7, eye + 8, mid + dx, eye + 24 - l); c.quadraticCurveTo(mid + dx + 7, eye + 8, mid + dx + 9, eye + 24); c.fillStyle = fade('#fff3b0', 0.8); c.fill() }
  c.beginPath(); c.ellipse(mid - 11, eye - 16, 11, 5, -0.6, 0, 7); c.fillStyle = fade('#ffffff', 0.6); c.fill()
}
function slats(c, r, l) {
  for (const x of [l.x + 16, l.x + l.w - 16]) { line(c, [[x, l.y + 8], [x, l.y + 30], [x + (x < l.x + l.w / 2 ? 14 : -14), l.y + 12]], INK, 5.5); line(c, [[x, l.y + 8], [x, l.y + 30], [x + (x < l.x + l.w / 2 ? 14 : -14), l.y + 12]], '#e9b246', 2.4) }
  c.beginPath(); c.roundRect(l.x - 2, l.y - 1, l.w + 4, 15, 5); c.fillStyle = INK; c.fill()
  for (let x = l.x, i = 0; x < l.x + l.w - 2; i++) { const w = Math.min(28 + r() * 16, l.x + l.w - x); const k = i % 3; pill(c, x + 0.8, l.y + 1.2, w - 1.6, 10.6, 2, down(c, l.y, l.y + 12, ['#ffdca6', '#f7cb92', '#ffe4b8'][k], ['#c98a55', '#b87a4a', '#d59a62'][k], '#7c4a35')); line(c, [[x + 5, l.y + 6], [x + w - 6, l.y + 6.6]], fade('#7c4a35', 0.4), 1); disc(c, x + 4, l.y + 4, 0.9, INK); x += w }
  const n = Math.max(2, Math.round(l.w / 38)); line(c, Array.from({ length: n * 6 + 1 }, (_, i) => [l.x + 4 + ((l.w - 8) * i) / (n * 6), l.y + 14 + Math.abs(Math.sin((i / 6) * Math.PI)) * 9]), INK, 1.6)
  for (let i = 0; i < n; i++) { const x = l.x + 4 + ((l.w - 8) * (i + 0.5)) / n, y = l.y + 27; disc(c, x, y, 4.4, INK); disc(c, x, y, 3.1, ['#fff0a0', '#ffb08a', '#b8f3e4'][i % 3]) }
}

export function paintLevel(map, scale = 1.4) {
  const sheet = canvasOf(Math.round(map.w * scale), Math.round(map.h * scale)), c = sheet.getContext('2d'), r = seeded(21)
  c.scale(scale, scale)
  const inner = map.solids.filter((b) => b.x > 0 && b.y > 0 && b.x + b.w < map.w && b.y < map.h - 110)
  // what holds the planters up
  for (const b of inner) if (b.w > b.h && b.h < 60 && b.x > 40 && b.x + b.w < map.w - 40) for (const x of [b.x + 26, b.x + b.w - 26]) { let top = 20; for (const o of [...map.solids, ...map.ledges]) if (x > o.x && x < o.x + o.w && o.y + o.h < b.y && o.y + o.h > top) top = o.y + o.h; for (let y = top; y < b.y; y += 11) { c.beginPath(); c.ellipse(x, y + 5, (y / 11) % 2 < 1 ? 3 : 1.4, 6, 0, 0, 7); c.strokeStyle = fade('#22384a', 0.8); c.lineWidth = 2; c.stroke() } }
  for (const b of inner) if (b.w > b.h && b.h < 60) { const n = Math.floor(b.w / 34); for (let i = 0; i < n; i++) if (r() < 0.62) vine(c, r, b.x + 12 + (i + r()) * (b.w - 24) / n, b.y + b.h - 4, 18 + r() * r() * 120) }
  // shell of the building
  const t = 20, floor = 1300
  wallBricks(c, r, 0, 0, map.w, t); wallBricks(c, r, 0, 0, t, map.h); wallBricks(c, r, map.w - t, 0, t, map.h); wallBricks(c, r, 0, floor, map.w, map.h - floor)
  for (let x = 0; x < map.w; x += 220) { pill(c, x + 96, floor + 34, 28, 40, 4, INK); pill(c, x + 99, floor + 37, 22, 34, 3, '#0e1a24'); for (let k = 0; k < 4; k++) c.fillStyle = '#46606c', c.fillRect(x + 101 + k * 5.4, floor + 37, 2, 34) }
  c.fillStyle = SOIL; c.fillRect(0, floor, map.w, 16); for (let i = 0; i < 520; i++) disc(c, r() * map.w, floor + 5 + r() * 10, 1 + r() * 1.6, fade(r() < 0.5 ? '#8a5a50' : '#2c1c26', 0.8))
  line(c, [[t, floor], [t, t], [map.w - t, t], [map.w - t, floor]], INK, 5)
  line(c, [[t + 2.8, floor], [t + 2.8, t + 2.8], [map.w - t - 2.8, t + 2.8], [map.w - t - 2.8, floor]], fade('#6c98a0', 0.55), 1.8)
  for (let i = 0; i < 46; i++) vine(c, r, 30 + r() * (map.w - 60), t, 22 + r() * r() * 150, 1.1)
  for (const x of [t + 5, map.w - t - 5]) for (let y = 60; y < 1280; y += 26 + r() * 74) for (let k = 0; k < 3; k++) leaf(c, x, y + k * 6, 13 + r() * 8, x < 100 ? -0.7 + k * 0.6 : 3.84 - k * 0.6, 5, r() < 0.5 ? '#46a35c' : '#2c7a55', '#1c4a40')
  for (const b of inner) if (b.h > 150 && b.w > 100 && b.y < 1000) boiler(c, r, b); else trough(c, r, b)
  for (const b of inner) { moss(c, r, b.x + 1, b.y, b.w - 2); if (b.h > 150 && b.w < 60) for (let y = b.y + 14; y < b.y + b.h - 10; y += 13) leaf(c, b.x + b.w * (0.2 + r() * 0.6), y, 12 + r() * 7, r() * 6.3, 5, ['#46a35c', '#8edb66', '#2c7a55'][Math.floor(r() * 3)], '#1c4a40') }
  // the floor lip, cut where toadstools grow out of it
  moss(c, r, t, floor, map.w - t * 2)
  for (const l of map.ledges) slats(c, r, l)
  return sheet
}

// Plants that sway, one entry per root.
export function plants(map) {
  const r = seeded(5), out = []
  const tops = [...map.solids.filter((b) => b.y > 100 && b.w > 60).map((b) => [Math.max(24, b.x + 8), Math.min(map.w - 24, b.x + b.w - 8), b.y])]
  for (const [x0, x1, y] of tops) for (let x = x0 + 6; x < x1; x += 11 + r() * 32) {
    if (map.pads.some((p) => x > p.x - 16 && x < p.x + p.w + 16)) continue
    const v = r(), name = v < 0.72 ? 'tuft' + Math.floor(r() * 4) : v < 0.93 ? 'bloom' + Math.floor(r() * 4) : 'fern'
    out.push({ name, x, y: y + 2, size: 0.75 + r() * 0.45, flip: r() < 0.5 ? -1 : 1, seed: r() * 6.3, front: r() < 0.45, push: 0 })
  }
  return out
}
