import { BRASS, COPPER, INK, IRON, STEEL, WOOD, ball, disc, down, enamel, fade, leaf, line, pill, rivet, seeded } from './paint.mjs'
// Light, smoke, shots, pickups and the small plants that move. White parts are tinted when drawn.
const TEAL = { light: '#c6fff2', base: '#35d0bd', dark: '#157a80' }, GOLD = { light: '#fff6bd', base: '#ffc933', dark: '#c0761c' }
const ROSE = { light: '#ffd3e0', base: '#ff6f91', dark: '#a62f63' }, SKY = { light: '#e4fbff', base: '#7fd8ff', dark: '#3a76c4' }
const VIOLET = { light: '#efdcff', base: '#b387ff', dark: '#6440b8' }
const star = (c, n, a, b, turn = 0) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? b : a, t = turn + (i * Math.PI) / n; c.lineTo(Math.cos(t) * r, Math.sin(t) * r) } c.closePath() }

export function parts(add) {
  // light
  add('glow', 96, 96, (c) => { c.fillStyle = ball(c, 0, 0, 46, [0, '#ffffff'], [0.18, fade('#ffffff', 0.62)], [0.45, fade('#ffffff', 0.2)], [0.75, fade('#ffffff', 0.05)], [1, fade('#ffffff', 0)]); c.fillRect(-48, -48, 96, 96) })
  add('spark', 48, 10, (c) => { const g = c.createLinearGradient(-22, 0, 22, 0); g.addColorStop(0, fade('#ffffff', 0)); g.addColorStop(0.8, '#ffffff'); g.addColorStop(1, '#ffffff'); c.beginPath(); c.moveTo(-22, 0); c.quadraticCurveTo(10, -3.4, 21, -1.8); c.quadraticCurveTo(23, 0, 21, 1.8); c.quadraticCurveTo(10, 3.4, -22, 0); c.fillStyle = g; c.fill() })
  add('ring', 128, 128, (c) => { c.fillStyle = ball(c, 0, 0, 62, [0, fade('#ffffff', 0)], [0.8, fade('#ffffff', 0.02)], [0.93, fade('#ffffff', 0.4)], [0.965, fade('#ffffff', 0.9)], [1, fade('#ffffff', 0)]); disc(c, 0, 0, 62, c.fillStyle) })
  add('halo', 64, 64, (c) => { c.beginPath(); c.arc(0, 0, 27, 0, 7); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.stroke() })
  add('muzzle', 64, 44, (c) => { c.beginPath(); c.moveTo(-22, -3); c.quadraticCurveTo(-8, -7, -2, -18); c.quadraticCurveTo(2, -7, 28, 0); c.quadraticCurveTo(2, 7, -2, 18); c.quadraticCurveTo(-8, 7, -22, 3); c.closePath(); c.fillStyle = ball(c, -8, 0, 34, '#ffffff', '#ffffff', fade('#ffffff', 0.35)); c.fill() })
  add('pow', 72, 72, (c) => { star(c, 8, 33, 15, 0.2); c.fillStyle = ball(c, 0, 0, 33, '#ffffff', '#ffffff', fade('#ffffff', 0.7)); c.fill() })
  add('flame', 26, 44, (c) => { c.beginPath(); c.moveTo(-8, -18); c.quadraticCurveTo(-11, -2, 0, 20); c.quadraticCurveTo(11, -2, 8, -18); c.quadraticCurveTo(0, -23, -8, -18); c.fillStyle = down(c, -20, 20, '#ffffff', fade('#ffffff', 0.85), fade('#ffffff', 0)); c.fill() })
  add('beam', 64, 16, (c) => { c.fillStyle = down(c, -7, 7, fade('#ffffff', 0), fade('#ffffff', 0.35), '#ffffff', fade('#ffffff', 0.35), fade('#ffffff', 0)); c.fillRect(-32, -7, 64, 14) })
  add('dot', 12, 12, (c) => disc(c, 0, 0, 4.6, '#ffffff'))
  add('block', 8, 8, (c) => { c.fillStyle = '#ffffff'; c.fillRect(-4, -4, 8, 8) })
  for (let i = 0; i < 3; i++) add('puff' + i, 56, 56, (c) => { // smoke with a lit top and a cool belly
    const r = seeded(40 + i), blobs = Array.from({ length: 6 }, (_, n) => [Math.cos(n * 1.05) * (9 + r() * 4), Math.sin(n * 1.05) * (8 + r() * 4), 9 + r() * 5])
    blobs.push([0, 0, 15]); c.beginPath(); for (const [x, y, s] of blobs) { c.moveTo(x + s, y); c.arc(x, y, s, 0, 7) }
    c.save(); c.clip(); c.fillStyle = down(c, -24, 24, '#ffffff', '#f3eef0', '#b9b4c6'); c.fillRect(-28, -28, 56, 56); for (const [x, y, s] of blobs) disc(c, x - 1.5, y - 2, s * 0.62, fade('#ffffff', 0.35)); c.restore()
  })
  add('wisp', 24, 24, (c) => { c.fillStyle = ball(c, 0, 0, 11, '#ffffff', fade('#ffffff', 0.55), fade('#ffffff', 0)); c.fillRect(-12, -12, 24, 24) })
  // things blown loose
  add('leafbit', 16, 10, (c) => leaf(c, -6, 0, 12, 0, 4, '#ffffff', fade('#000000', 0.18)))
  add('petal', 12, 10, (c) => { c.beginPath(); c.ellipse(0, 0, 4.6, 3, 0, 0, 7); c.fillStyle = down(c, -3, 3, '#ffffff', '#ffd6e2'); c.fill() })
  add('casing', 12, 8, (c) => { pill(c, -4.6, -2.4, 9.2, 4.8, 1, INK); pill(c, -3.6, -1.5, 7.2, 3, 0.6, '#ffd35c'); pill(c, -3.6, -1.5, 2, 3, 0.4, '#b06a20') })
  add('chip', 10, 10, (c) => { c.beginPath(); c.moveTo(-3, -2); c.lineTo(2, -3.4); c.lineTo(3.4, 1.6); c.lineTo(-1, 3.2); c.closePath(); c.fillStyle = '#ffffff'; c.fill() })

  // shots
  add('shot-popper', 30, 14, (c) => { pill(c, -11, -4.6, 24, 9.2, 4.6, '#0f6f74'); pill(c, -9.6, -3.4, 21.2, 6.8, 3.4, '#4ff0d8'); pill(c, -2, -2.2, 12.4, 4.4, 2.2, '#ffffff') })
  add('shot-rattler', 34, 10, (c) => { c.beginPath(); c.moveTo(-15, -1); c.lineTo(9, -3.4); c.lineTo(15, 0); c.lineTo(9, 3.4); c.lineTo(-15, 1); c.closePath(); c.fillStyle = '#ff7a2e'; c.fill(); c.beginPath(); c.moveTo(-6, -0.7); c.lineTo(9, -2); c.lineTo(13, 0); c.lineTo(9, 2); c.lineTo(-6, 0.7); c.closePath(); c.fillStyle = '#fff4c0'; c.fill() })
  add('shot-bellows', 16, 16, (c) => { star(c, 4, 7, 3.8); c.fillStyle = '#ff6a2a'; c.fill(); disc(c, 0, 0, 3.4, '#fff1b0') })
  add('shot-longneck', 60, 12, (c) => { c.beginPath(); c.moveTo(-28, 0); c.lineTo(16, -4.6); c.lineTo(28, 0); c.lineTo(16, 4.6); c.closePath(); c.fillStyle = '#ff4d7e'; c.fill(); c.beginPath(); c.moveTo(-14, 0); c.lineTo(15, -2.2); c.lineTo(25, 0); c.lineTo(15, 2.2); c.closePath(); c.fillStyle = '#ffffff'; c.fill() })
  add('shot-kettle', 30, 30, (c) => { enamel(c, (c) => { c.beginPath(); c.arc(0, 0, 9.4, 0, 7) }, [-9.4, -9.4, 18.8, 18.8], COPPER, { ink: 1.8 }); pill(c, -10, -1.8, 20, 3.6, 1, '#5a2520'); for (const x of [-6, 0, 6]) rivet(c, x, 0, 1.1, '#ffe0a0'); disc(c, -3, -5, 2.2, fade('#ffffff', 0.75)) })
  add('shot-magpie', 30, 30, (c) => { star(c, 9, 12.6, 8.8); c.fillStyle = INK; c.fill(); star(c, 9, 10.6, 7.6); c.fillStyle = down(c, -10, 10, '#ffffff', '#b9a4ff', '#6c4fd0'); c.fill(); disc(c, 0, 0, 4.4, INK); disc(c, 0, 0, 2.8, '#ffe05c') })
  add('bomb', 28, 32, (c) => { line(c, [[0, -9], [4, -13]], INK, 5); line(c, [[0, -9], [4, -13]], '#e9b246', 2.2); enamel(c, (c) => { c.beginPath(); c.arc(0, 1, 9, 0, 7) }, [-9, -8, 18, 18], IRON, { ink: 1.8 }); pill(c, -9.4, -0.4, 18.8, 3.4, 1, '#ee4a4f'); disc(c, -3, -3.4, 2, fade('#ffffff', 0.8)) })

  // things to pick up
  add('scrap0', 18, 18, (c) => { star(c, 6, 7, 5.6); c.fillStyle = INK; c.fill(); star(c, 6, 5.6, 4.6); c.fillStyle = down(c, -6, 6, '#fff6bd', '#ffc933', '#c0761c'); c.fill(); disc(c, 0, 0, 2.6, INK) })
  add('scrap1', 18, 18, (c) => { star(c, 8, 8, 5.6); c.fillStyle = INK; c.fill(); star(c, 8, 6.6, 4.8); c.fillStyle = down(c, -6, 6, '#fff6bd', '#ffc933', '#c0761c'); c.fill(); disc(c, 0, 0, 2.2, INK); disc(c, -2.4, -3, 1, '#ffffff') })
  add('scrap2', 18, 18, (c) => { for (const [w, k] of [[4.6, INK], [2.4, '#ffd24a']]) line(c, [[-4, -5.4], [4, -3], [-4, 0], [4, 3], [-4, 5.4]], k, w) })
  add('oil', 40, 44, (c) => {
    line(c, [[8, -3], [16, -13]], INK, 6); line(c, [[8, -3], [16, -13]], '#dfe9ee', 2.8)
    enamel(c, (c) => { c.beginPath(); c.moveTo(-11, 13); c.lineTo(-9, -3); c.lineTo(-3, -11); c.lineTo(3, -11); c.lineTo(9, -3); c.lineTo(11, 13); c.closePath() }, [-11, -11, 22, 24], { light: '#a9ffd0', base: '#39cf86', dark: '#177a5e' })
    pill(c, -4, -16, 8, 5, 1.6, INK); pill(c, -2.8, -15, 5.6, 3, 1, '#dfe9ee')
    pill(c, -2, -2, 4, 11, 1.2, '#ffffff'); pill(c, -5.5, 1.5, 11, 4, 1.2, '#ffffff')
  })
  const badge = (name, k, mark) => add('power-' + name, 56, 56, (c) => {
    enamel(c, (c) => { c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(Math.sin(i * 1.0472) * 21, -Math.cos(i * 1.0472) * 21); c.closePath() }, [-19, -21, 38, 42], k, { ink: 2.4 })
    disc(c, 0, 0, 14.2, fade(INK, 0.85)); c.save(); mark(c); c.restore(); pill(c, -13, -14.5, 7, 2.4, 1.2, fade('#ffffff', 0.7))
  })
  badge('overclock', GOLD, (c) => { c.beginPath(); c.moveTo(3, -11); c.lineTo(-7, 2); c.lineTo(-0.5, 2); c.lineTo(-3, 11); c.lineTo(7, -2.4); c.lineTo(0.6, -2.4); c.closePath(); c.fillStyle = '#ffe05c'; c.fill() })
  badge('shell', SKY, (c) => { for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.beginPath(); c.arc(0, 0, 9, -0.62, 0.62); c.strokeStyle = '#a8ecff'; c.lineWidth = 4; c.lineCap = 'round'; c.stroke() } disc(c, 0, 0, 3, '#ffffff') })
  badge('feather', ROSE, (c) => { c.rotate(-0.7); leaf(c, -10, 0, 20, 0, 6, '#ffffff', '#ff6f91'); for (const x of [-3, 1, 5]) line(c, [[x, 0], [x + 3, -4]], '#ff9fb8', 1) })
  badge('mirror', VIOLET, (c) => { c.beginPath(); c.arc(-4, 0, 11, -0.95, 0.95); c.strokeStyle = '#e6d4ff'; c.lineWidth = 4; c.lineCap = 'round'; c.stroke(); line(c, [[-9, -4], [2, 0], [-9, 5]], '#ffffff', 2) })
  add('lock', 72, 72, (c) => { c.lineCap = 'round'; for (const [ink, w] of [['#2a1a14', 7], ['#ffffff', 3.6]]) for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; c.beginPath(); c.arc(0, 0, 29, a - 0.36, a + 0.36); c.strokeStyle = ink; c.lineWidth = w; c.stroke() } })
  add('arc', 40, 84, (c) => { c.beginPath(); c.arc(-26, 0, 40, -0.95, 0.95); c.lineCap = 'round'; c.strokeStyle = fade('#ffffff', 0.35); c.lineWidth = 9; c.stroke(); c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.stroke() })
  add('cradle', 60, 20, (c) => { enamel(c, (c) => { c.beginPath(); c.moveTo(-24, -4); c.quadraticCurveTo(0, 7, 24, -4); c.lineTo(20, 5); c.quadraticCurveTo(0, 9, -20, 5); c.closePath() }, [-24, -5, 48, 13], BRASS, { ink: 1.8 }); lampDot(c, 0, 4) })
  add('arrow', 26, 26, (c) => { const p = (c) => { c.beginPath(); c.moveTo(-8, -9); c.lineTo(10, 0); c.lineTo(-8, 9); c.lineTo(-4, 0); c.closePath() }; p(c); c.strokeStyle = INK; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke(); p(c); c.fillStyle = '#ffffff'; c.fill() })

  // bounce toadstool: the stalk stays, the cap squashes
  add('cap', 116, 48, (c) => {
    const shape = (c) => { c.beginPath(); c.moveTo(-50, 8); c.bezierCurveTo(-48, -22, -20, -20, 0, -20); c.bezierCurveTo(20, -20, 48, -22, 50, 8); c.quadraticCurveTo(0, 19, -50, 8); c.closePath() }
    enamel(c, shape, [-50, -20, 100, 34], { light: '#ffb0a0', base: '#ff5a5f', dark: '#a5264f' }, { ink: 2.6 })
    c.save(); shape(c); c.clip(); for (const [x, y, r] of [[-31, -3, 6.4], [-9, -12, 7.6], [15, -5, 5.4], [33, -6, 6.4], [2, 7, 4], [-19, 9, 3.6]]) { disc(c, x, y + 0.8, r, '#d99aa8'); disc(c, x, y, r - 0.6, '#fff6ea') } c.restore()
  })
  add('stalk', 52, 26, (c) => enamel(c, (c) => { c.beginPath(); c.moveTo(-13, -11); c.quadraticCurveTo(-11, 2, -20, 11); c.lineTo(20, 11); c.quadraticCurveTo(11, 2, 13, -11); c.closePath() }, [-20, -11, 40, 22], { light: '#fff8e4', base: '#ead9bd', dark: '#a98d85' }))

  // plants that sway, root at the bottom middle
  const greens = [['#2c7a55', '#58b85a', '#a9e66a'], ['#256a55', '#46a35c', '#8edb66'], ['#2f7d4a', '#74c653', '#d3f27c']]
  for (let i = 0; i < 4; i++) add('tuft' + i, 40, 34, (c) => {
    const r = seeded(90 + i * 7), g = greens[i % 3], n = 9
    for (let b = 0; b < n; b++) { const x = -11 + (22 * b) / (n - 1) + r() * 2, h = 9 + r() * (i === 3 ? 19 : 12), l = (x * 0.45) + (r() - 0.5) * 8; c.beginPath(); c.moveTo(x - 1.7, 16); c.quadraticCurveTo(x - 0.6, 16 - h * 0.6, x + l, 16 - h); c.quadraticCurveTo(x + 1.6, 16 - h * 0.5, x + 1.7, 16); c.fillStyle = down(c, 16 - h, 16, g[2], g[1], g[0]); c.fill() }
  })
  const heads = [['#ff8fb1', '#ffe3ec', '#ffd24a'], ['#fff6ea', '#ffffff', '#ffb52e'], ['#ffc24a', '#fff0b0', '#d5641c'], ['#a996ff', '#e6deff', '#ffe05c']]
  heads.forEach(([a, b, m], i) => add('bloom' + i, 30, 46, (c) => {
    line(c, [[0, 22], [1.5, 6], [0, -8]], '#2f7d4a', 2.2); leaf(c, 0.8, 12, 11, -0.6, 3.4, '#58b85a'); leaf(c, 0.8, 15, 10, -2.5, 3.2, '#46a35c')
    for (let p = 0; p < 6; p++) { c.save(); c.translate(0, -10); c.rotate(p * 1.0472 + 0.2); c.beginPath(); c.ellipse(6, 0, 5.4, 3.5, 0, 0, 7); c.fillStyle = ball(c, 3, 0, 9, a, a, b); c.fill(); c.restore() }
    disc(c, 0, -10, 3.4, m); disc(c, -0.8, -11, 1.2, fade('#ffffff', 0.8))
  }))
  add('fern', 70, 56, (c) => { for (const [a, l] of [[-2.75, 33], [-0.4, 33], [-2.3, 40], [-0.85, 40], [-1.57, 40]]) frond(c, 0, 26, l, a) })
  add('lamp', 24, 34, (c) => { pill(c, -4.5, -14, 9, 7, 2, INK); pill(c, -3.4, -13, 6.8, 4.6, 1.2, '#e9b246'); disc(c, 0, 1, 9.4, INK); disc(c, 0, 1, 7.6, ball(c, -1.5, -1, 9, '#ffffff', '#fff1b0', '#ffb347')) })
}
function lampDot(c, x, y) { disc(c, x, y, 2.6, INK); disc(c, x, y, 1.6, '#7ff0ff') }
export function frond(c, x, y, len, angle, dark = '#256a55', light = '#7ccf62') {
  const bend = Math.cos(angle) * 0.5, pts = []
  for (let i = 0, a = angle, px = x, py = y; i <= 10; i++) { pts.push([px, py, a]); px += Math.cos(a) * len / 10; py += Math.sin(a) * len / 10; a += bend * 0.16 }
  line(c, pts.map((p) => [p[0], p[1]]), dark, 1.8)
  pts.slice(2).forEach(([px, py, a], i) => { const s = (1 - i / 10) * len * 0.26 + 1.6; leaf(c, px, py, s, a - 1.05, s * 0.24, light); leaf(c, px, py, s, a + 1.05, s * 0.24, dark) })
}
