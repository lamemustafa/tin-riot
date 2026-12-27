import { BODY, CAN, FORMS, GUNS, PARTS, PLATE, RULES, STEP, kit } from '../sim/config.mjs'
import { heap, meltAfter, ray } from '../sim/heap.mjs'
import { fighter, foes, up } from '../sim/world.mjs'
import { clamp, turn } from '../sim/math.mjs'
import { RIVALS } from '../sim/bots.mjs'
import { CREWS, INK, LOOKS, PART_TONE, THING_ART, box, canvas, disc, paint, poly, put, shade } from './art.mjs'
import * as back from './backdrop.mjs'
import { createRobots } from './robot.mjs'

const VIEW = 560, WIDEST = 1240, NARROW = 760 // world units on the short side of a wide screen; on the long side; across an upright one
const MINE = '#ffe45c', MATE = '#7ff0ff', FOE = '#ff4f7b'

// Draws the world and its events. It never changes them. `view` is a canvas; `calm` softens flashes.
export function createScene(view, { calm = false } = {}) {
  const g = view.getContext('2d', { alpha: false }), robots = createRobots()
  const skyStrip = back.sky(), sunDisc = back.sun(), far = back.skyline(3, '#6a4386', 1500, 420), mid = back.skyline(11, '#43306e', 1700, 460, 1.3)
  // Rust below, steel in the middle, night at the top: the colour behind you says how high you are
  const TONES = ['#6b3340', '#6a4a34', '#4f5a3a', '#2f5f56', '#2b5570', '#38478a', '#573a86', '#6b3672'], walls = TONES.map((c, i) => [0, 1, 2].map((n) => back.wall(i * 5 + n * 2 + 1, c, n === 0 ? i + 1 : 0)))
  const things = Object.fromEntries(['crate', 'oil', 'chute'].map((k) => [k, paint(80, 80, THING_ART[k])])), padPic = back.pad()
  const bolts = Object.fromEntries([MINE, MATE, FOE].map((c) => [c, {
    slug: paint(44, 20, (q) => { q.globalAlpha = 0.28; q.beginPath(); q.ellipse(0, 0, 20, 8, 0, 0, 7); q.fillStyle = c; q.fill(); q.globalAlpha = 1; box(q, -14, -4, 28, 8, 4, c, 0); box(q, -4, -2.4, 17, 4.800, 2.4, '#fff', 0) }),
    ball: paint(34, 34, (q) => { q.globalAlpha = 0.3; disc(q, 0, 0, 15, c, 0); q.globalAlpha = 1; disc(q, 0, 0, 10, INK, 0); disc(q, 0, 0, 7.500, c, 0); disc(q, -2, -2.5, 2.6, '#fff', 0) }),
    saw: paint(40, 40, (q) => { q.globalAlpha = 0.3; disc(q, 0, 0, 18, c, 0); q.globalAlpha = 1; robotsSaw(q, c) }),
  }]))
  function robotsSaw(q, c) { q.beginPath(); for (let i = 0; i < 20; i++) { const a = i * Math.PI / 10, r = i % 2 ? 13 : 9; q.lineTo(Math.cos(a) * r, Math.sin(a) * r) } q.closePath(); q.fillStyle = c; q.fill(); q.strokeStyle = INK; q.lineWidth = 2; q.stroke(); disc(q, 0, 0, 3.4, '#fff', 0) }
  const glow = paint(128, 128, (q) => { const k = q.createRadialGradient(0, 0, 2, 0, 0, 64); k.addColorStop(0, 'rgba(255,240,190,1)'); k.addColorStop(0.25, 'rgba(255,190,90,.65)'); k.addColorStop(1, 'rgba(255,120,40,0)'); q.fillStyle = k; q.fillRect(-64, -64, 128, 128) }, 64, 64, 1)
  const puff = ['#fff4dc', '#8f8bb8', '#ff9a3c', '#3a3560', MINE, FOE, MATE].map((c) => paint(40, 40, (q) => { q.globalAlpha = 0.85; disc(q, 0, 0, 17, c, 0) }, 20, 20, 1))
  const star = paint(70, 70, (q) => { poly(q, Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, r = i % 2 ? 13 : 32; return [Math.cos(a) * r, Math.sin(a) * r] }), '#fff3b0', 0) })
  const steamGrad = canvas(4, 128); { const q = steamGrad.getContext('2d'), k = q.createLinearGradient(0, 0, 0, 128); k.addColorStop(0, 'rgba(255,140,60,0)'); k.addColorStop(1, 'rgba(255,150,60,.62)'); q.fillStyle = k; q.fillRect(0, 0, 4, 128) }
  const meltGrad = canvas(4, 128); { const q = meltGrad.getContext('2d'), k = q.createLinearGradient(0, 0, 0, 128); for (const [at, c] of [[0, '#fff3a0'], [0.07, '#ffd04a'], [0.25, '#ff8a2a'], [1, '#c22a3a']]) k.addColorStop(at, c); q.fillStyle = k; q.fillRect(0, 0, 4, 128) }
  const beacon = canvas(128, 4); { const q = beacon.getContext('2d'), k = q.createLinearGradient(0, 0, 128, 0); k.addColorStop(0, 'rgba(255,60,40,0)'); k.addColorStop(0.5, 'rgba(255,60,40,.3)'); k.addColorStop(1, 'rgba(255,60,40,0)'); q.fillStyle = k; q.fillRect(0, 0, 128, 4) }
  const pics = new Map(), pic = (key, fn) => { let s = pics.get(key); if (!s) { s = fn(); pics.set(key, s) } return s }
  const cam = { x: 2300, y: 0, z: 1, w: 1200, h: 560, scale: 1, set: false }, memory = new Map(), prev = new Map()
  let bits = [], words = [], rings = [], loot = new Map(), met = new Map(), t = 0, me = null, world = null, sharp = 1, shake = 0, cw = 0, ch = 0, lit = 0, looked = { x: 0, y: 0 }

  const recall = (f) => { let a = memory.get(f.id); if (!a) { a = { stride: 0, squash: 0, vsq: 0, kick: 0, flash: 0, wince: 0, happy: 0, blink: 0, cross: 0, crank: 0, odd: Math.abs(f.id.charCodeAt(0) * 1.7) % 6, next: 1 + (f.id.charCodeAt(0) % 5) * 0.7, bar: 1, pop: 0 }; memory.set(f.id, a) } return a }
  function reset(w, id) { world = w; me = id; memory.clear(); prev.clear(); bits = []; words = []; rings = []; loot.clear(); met.clear(); cam.set = false; pics.clear(); shake = 0 }
  function bit(o) { if (bits.length < 240) bits.push({ vx: 0, vy: 0, g: 0, life: 0.4, age: 0, r: 4, kind: 'spark', c: '#fff', spin: 0, a: 0, drag: 0, ...o }) }
  const R = (n) => (Math.random() - 0.5) * 2 * n
  const sparks = (x, y, n, c, v = 300, nx = 0, ny = 0) => { for (let i = 0; i < n; i++) bit({ x, y, vx: R(v) + nx * v, vy: R(v) + ny * v, life: 0.16 + Math.random() * 0.2, c, r: 2 + Math.random() * 2, g: 500 }) }
  const smoke = (x, y, n, k = 0, v = 60, r = 10) => { for (let i = 0; i < n; i++) bit({ kind: 'puff', x: x + R(8), y: y + R(5), vx: R(v), vy: R(v * 0.5) - 20, life: 0.3 + Math.random() * 0.3, r: r * (0.6 + Math.random() * 0.7), k, drag: 3 }) }
  const word = (text, x, y, o = {}) => { if (words.length > 26) words.shift(); words.push({ text: String(text), x, y, age: 0, life: 0.75, size: 20, c: '#fff', vy: -70, ...o }) }

  function before(w) { for (const f of w.fighters) { let p = prev.get(f.id); if (!p) prev.set(f.id, p = {}); p.x = f.x; p.y = f.y } }
  function after(w, list) {
    for (const e of list) {
      const f = e.id !== undefined && e.id !== null ? fighter(w, e.id) : null, a = f ? recall(f) : null, mine = e.id === me, near = e.x === undefined || Math.abs(e.x - cam.x) < cam.w * 0.7 && Math.abs(e.y - cam.y) < cam.h * 0.9
      if (e.k === 'fire') {
        a.kick = Math.min(16, 4 + GUNS[e.gun].kick / 45); a.cross = 0.5; a.crank += 1.2
        if (near) { const big = GUNS[e.gun].kick > 150 ? 1.5 : 0.8; bit({ kind: 'flash', x: e.x + Math.cos(e.a) * 12, y: e.y + Math.sin(e.a) * 12, r: 20 * big, life: 0.05, a: e.a }); if (big > 1) smoke(e.x, e.y, 3, 0, 70, 8); bit({ kind: 'case', x: f.x, y: f.y, vx: -f.face * 90 + R(40), vy: -220 + R(50), g: 1300, life: 0.5, r: 3, c: '#ffc93c', spin: 14 }) }
      } else if (e.k === 'hit' && a) {
        a.flash = 0.09; a.wince = 0.16
        if (near) sparks(e.x, e.y, e.n > 20 ? 7 : 3, e.by === me ? '#fff3a0' : '#ffb08a', 260)
        if (e.by === me && !mine) { a.tab = (a.tabAge < 0.35 ? a.tab : 0) + e.n; a.tabAge = 0; if (a.word && a.word.age < 0.4 && words.includes(a.word)) { a.word.text = String(Math.round(a.tab)); a.word.age = 0; a.word.size = Math.min(34, 19 + a.tab / 6); a.word.x = f.x; a.word.y = f.y - 68 } else { word(Math.round(a.tab), f.x + R(8), f.y - 68, { c: '#fff3a0', size: Math.min(34, 19 + e.n / 5) }); a.word = words[words.length - 1] } }
        if (mine) { a.pop = 0.3; if (e.n > 16 && !calm) shake = Math.min(5, shake + e.n / 14) }
      } else if (e.k === 'beat') {
        if (near) {
          const c = f.color || LOOKS[f.look].base; for (let i = 0; i < 12; i++) bit({ kind: 'chunk', x: e.x + R(12), y: e.y + R(14), vx: R(330) + e.px * 0.4, vy: -160 - Math.random() * 360 + e.py * 0.3, g: 1300, life: 0.7 + Math.random() * 0.5, r: 5 + Math.random() * 8, c: i % 3 ? c : i % 2 ? '#dfe4f2' : shade(c, -0.3), spin: R(16) })
          smoke(e.x, e.y, 7, 0, 150, 16); bit({ kind: 'flash', x: e.x, y: e.y, r: 58, life: 0.09 }); rings.push({ x: e.x, y: e.y, r: 16, to: 92, age: 0, life: 0.28, c: '#fff3b0', w: 9 })
        }
        const by = fighter(w, e.by); if (by) { recall(by).happy = 1.1; loot.set(by.id, { x: e.x, y: e.y }) }
        if (e.by === me && !mine) { word(e.revenge ? 'PAYBACK!' : `GOT ${f.name.toUpperCase()}!`, e.x, e.y - 84, { c: '#ffe45c', size: 30, life: 1, vy: -46 }); if (!calm) shake = Math.min(6, shake + 3.5) }
      } else if (!near) { continue }
      else if (e.k === 'burst' && e.r < 80) { rings.push({ x: e.x, y: e.y, r: e.r * 0.4, to: e.r, age: 0, life: 0.14, c: '#ffd27a', w: 3 }); sparks(e.x, e.y, 3, '#ffe9b0', 240) }
      else if (e.k === 'burst') { const k = e.r / 110; bit({ kind: 'flash', x: e.x, y: e.y, r: e.r * 0.75, life: 0.07 }); rings.push({ x: e.x, y: e.y, r: e.r * 0.3, to: e.r, age: 0, life: 0.2, c: '#ffd27a', w: 8 * k + 3 }); smoke(e.x, e.y, Math.ceil(5 * k), 2, 170 * k, 17 * k); smoke(e.x, e.y, Math.ceil(4 * k), 1, 120 * k, 20 * k); if (e.r > 90 && !calm) shake = Math.min(5, shake + 1.6) }
      else if (e.k === 'wall') sparks(e.x, e.y, 3, '#ffe9b0', 170, e.nx * 0.6, e.ny * 0.6)
      else if (e.k === 'bounce') { sparks(e.x, e.y, 4, '#ffffff', 220, e.nx * 0.5, e.ny * 0.5) }
      else if (e.k === 'clang') { sparks(e.x, e.y, 5, '#ffffff', 260, e.nx * 0.7, e.ny * 0.7) }
      else if (e.k === 'chip') sparks(e.x, e.y, 4, '#e8a552', 220)
      else if (e.k === 'crack') { for (let i = 0; i < 9; i++) bit({ kind: 'chunk', x: e.x + R(14), y: e.y + R(12), vx: R(280), vy: -100 - Math.random() * 280, g: 1300, life: 0.6, r: 5 + Math.random() * 7, c: i % 2 ? '#e8a552' : '#c98238', spin: R(14) }); smoke(e.x, e.y, 4, 0, 90, 12) }
      else if (e.k === 'jump') { a.vsq = -3.4; smoke(e.x, e.y + 24, 3, 0, 80, 7) }
      else if (e.k === 'land') { a.vsq = Math.min(5, e.v / 170); smoke(e.x, e.y + 24, Math.ceil(e.v / 260), 0, 130, 9) }
      else if (e.k === 'pad') { a.vsq = -5; rings.push({ x: e.x, y: e.y + 24, r: 12, to: 50, age: 0, life: 0.2, c: '#ff9ab0', w: 5 }) }
      else if (e.k === 'dash') { a.vsq = -1.5; for (let i = 0; i < 5; i++) bit({ kind: 'streak', x: e.x - e.dx * i * 8, y: e.y + R(18), vx: -e.dx * 220, vy: -e.dy * 220, life: 0.2 + Math.random() * 0.1, r: 22 + Math.random() * 18, c: '#fff', a: Math.atan2(e.dy, e.dx) }) }
      else if (e.k === 'dodge' && mine) { if (!a.dodged || t - a.dodged > 0.5) { a.dodged = t; word('dodged', e.x, e.y - 44, { c: '#7ff0ff', size: 19 }) } }
      else if (e.k === 'dip') { for (let i = 0; i < 12; i++) bit({ kind: 'blob', x: e.x + R(16), y: e.y, vx: R(190), vy: -200 - Math.random() * 420, g: 1300, life: 0.7, r: 4 + Math.random() * 6, c: i % 2 ? '#ffd04a' : '#ff8a2a' }); rings.push({ x: e.x, y: e.y, r: 14, to: 70, age: 0, life: 0.25, c: '#fff3a0', w: 7 }) }
      else if (e.k === 'plop') bit({ kind: 'blob', x: e.x, y: e.y, vx: R(40), vy: -200, g: 1300, life: 0.4, r: 4, c: '#ffd04a' })
      else if (e.k === 'spawn') { a.vsq = 3; a.bar = 1; rings.push({ x: e.x, y: e.y, r: 70, to: 14, age: 0, life: 0.25, c: '#7ff0ff', w: 6 }) }
      else if (e.k === 'bolt') { a.happy = 0.9; a.vsq = 2.5; const c = PART_TONE[PARTS[e.part].side]; rings.push({ x: f.x, y: f.y, r: 14, to: e.form ? 150 : 64, age: 0, life: e.form ? 0.5 : 0.3, c: e.form ? '#ffd23f' : c, w: e.form ? 12 : 7 }); if (e.form) { sparks(f.x, f.y, 18, '#ffd23f', 460); if (!mine) word(FORMS[e.part][0], f.x, f.y - 60, { c: '#ffd23f', size: 20, life: 1.1 }) } sparks(f.x, f.y, 9, c, 330); if (Math.abs(e.x - f.x) < 200) bit({ kind: 'home', part: e.part, x: e.x, y: e.y, to: f, life: 0.16, r: 1 }) }
      else if (e.k === 'crown') { rings.push({ x: e.x, y: e.y, r: 14, to: 80, age: 0, life: 0.35, c: '#ffd23f', w: 8 }); sparks(e.x, e.y - 30, 10, '#ffd23f', 300); if (!mine) word('crown', e.x, e.y - 60, { c: '#ffd23f', size: 18 }) }
      else if (e.k === 'drop') { rings.push({ x: e.x, y: e.y, r: 90, to: 20, age: 0, life: 0.7, c: '#7ff0ff', w: 5 }) }
      else if (e.k === 'spare' && mine) { rings.push({ x: f.x, y: f.y, r: 20, to: 110, age: 0, life: 0.4, c: '#7dffb8', w: 9 }); sparks(f.x, f.y, 14, '#7dffb8', 420) }
      else if (e.k === 'shed') bit({ kind: 'part', part: e.part, x: e.x, y: e.y - 10, vx: R(120), vy: -330, g: 1200, life: 1, r: 1, spin: R(8) })
      else if (e.k === 'take' && mine) { sparks(e.x, e.y, 5, '#fff', 220); if (e.kind === 'oil') word('+40', e.x, e.y - 40, { c: '#7dffb8', size: 24 }) }
      else if (e.k === 'zap') bit({ kind: 'zap', x: e.x, y: e.y, x2: e.x2, y2: e.y2, life: 0.13 })
      else if (e.k === 'stamp') { rings.push({ x: e.x, y: e.y - 20, r: 10, to: 50, age: 0, life: 0.18, c: '#fff', w: 6 }) }
      else if (e.k === 'ping') sparks(e.x, e.y, 2, '#7ff0ff', 160)
      else if (e.k === 'plate') { smoke(e.x, e.y, 4, 0, 90, 9) }
      else if (e.k === 'unplate' && !e.worn) for (let i = 0; i < 6; i++) bit({ kind: 'chunk', x: e.x + R(e.wall ? 5 : 40), y: e.y + R(e.wall ? 40 : 5), vx: R(200), vy: -60 + R(160), g: 1200, life: 0.5, r: 5 + Math.random() * 6, c: '#c9cfe0', spin: R(12) })
    }
  }

  function resize() {
    const r = view.getBoundingClientRect ? { width: view.clientWidth, height: view.clientHeight } : view, dpr = Math.min(2, globalThis.devicePixelRatio || 1) * sharp
    const w = Math.max(2, Math.round((r.width || view.width) * dpr)), h = Math.max(2, Math.round((r.height || view.height) * dpr))
    if (view.width !== w || view.height !== h) { view.width = w; view.height = h }
    cw = w; ch = h
    cam.css = (r.width || w) / w
  }
  // How the camera moves: it leads your aim and your speed a little, leans to the nearest rival, and never kicks.
  function follow(w, f, dt, aiming) {
    const base = cw >= ch ? Math.max(ch / VIEW, cw / WIDEST) : cw / NARROW
    let pull = 1, lx = 0, ly = 0
    if (f) {
      lx = clamp(f.vx * 0.13, -60, 60) + (aiming ? Math.cos(f.aim) * 70 : f.face * 24); ly = clamp(f.vy * 0.05, -30, 46) + (aiming ? Math.sin(f.aim) * 40 : 0) - 24
      let close = 1.5, tx = 0, ty = 0; const vw = cw / base, vh = ch / base
      for (const e of w.fighters) if (e !== f && up(e) && foes(e, f)) { const n = Math.max(Math.abs(e.x - f.x) / (vw / 2), Math.abs(e.y - f.y) / (vh / 2)); if (n < close) { close = n; tx = e.x - f.x; ty = e.y - f.y } }
      lx += clamp(tx * 0.13, -vw * 0.07, vw * 0.07); ly += clamp(ty * 0.24, -vh * 0.13, vh * 0.13)
      if (close > 0.86 && close < 1.3) pull = Math.min(1.13, 1 + (close - 0.86) * 0.5)
      if (close < 0.6 && w.phase === 'play' && w.fighters.filter((e) => !e.out).length === 2) pull = 0.9 // the last two: move in
    }
    // At the edge of the tower look inwards: there is nothing to see in the sky.
    if (f) { const map = heap(w.map), q = map.tiers[clamp(Math.floor(-f.y / RULES.tier), 0, map.tiers.length - 1)], vw = cw / base, l = q.x - (f.sx - vw / 2), r = f.sx + vw / 2 - q.x - q.w; if (q.w > vw * 0.7) lx += clamp(l * 0.6, 0, vw * 0.17) - clamp(r * 0.6, 0, vw * 0.17) }
    const k = cam.set ? 1 - Math.exp(-dt * 7) : 1, kz = cam.set ? 1 - Math.exp(-dt * 2.2) : 1
    looked.x += (lx - looked.x) * k; looked.y += (ly - looked.y) * k; cam.z += (pull - cam.z) * kz
    cam.scale = base / cam.z; cam.w = cw / cam.scale; cam.h = ch / cam.scale
    if (f) { const kk = cam.set ? 1 - Math.exp(-dt * (f.dead > 0 ? 6 : 16)) : 1; cam.x += (f.sx + looked.x - cam.x) * kk; cam.y += (f.sy + looked.y - cam.y) * kk }
    cam.x = clamp(cam.x, cam.w / 2 - 60, w.wide - cam.w / 2 + 60)
    cam.y = Math.min(cam.y, w.melt + 96 - cam.h / 2)
    cam.set = true
  }

  function draw(w, alpha, dt, o = {}) {
    if (!cw || o.fit) resize()
    const map = heap(w.map), id = o.watch ?? me, focus = fighter(w, id); t += dt; w.wide = map.w
    for (const f of w.fighters) { const p = prev.get(f.id), k = p && Math.hypot(f.x - p.x, f.y - p.y) < 90 ? alpha : 1; f.sx = p ? p.x + (f.x - p.x) * k : f.x; f.sy = p ? p.y + (f.y - p.y) * k : f.y }
    follow(w, focus, Math.max(dt, 0.0001), o.aim)
    shake = Math.max(0, shake - dt * 22)
    const S = cam.scale, ox = cw / 2 - cam.x * S + (calm ? 0 : R(shake) * S), oy = ch / 2 - cam.y * S + (calm ? 0 : R(shake) * S), L = cam.x - cam.w / 2 - 20, T = cam.y - cam.h / 2 - 20, RR = L + cam.w + 40, B = T + cam.h + 40
    const shown = (x, y, r) => x > L - r && x < RR + r && y > T - r && y < B + r

    // ---- behind ----
    const high = clamp((-cam.y + 60) / 2100, 0, 1), top = (1 - high) * 330
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.drawImage(skyStrip, 0, top, 4, 182, 0, 0, cw, ch)
    const strip = (s, k, y) => { const W = s.w * S * 0.9, x0 = ((-cam.x * k * S) % W + W) % W - W, yy = ch / 2 - (cam.y * k) * S + y * S; for (let x = x0; x < cw; x += W) g.drawImage(s.c, Math.round(x), Math.round(yy), Math.ceil(W) + 1, s.h * S * 0.9); const floor = yy + s.h * S * 0.9; if (floor < ch) { g.fillStyle = s === far ? '#6a4386' : '#43306e'; g.fillRect(0, floor - 1, cw, ch - floor + 2) } }
    // Inside the tower there is no sky to see, so most frames skip the most expensive part of the picture.
    const lo = Math.floor(-B / RULES.tier), hi = Math.floor(-T / RULES.tier), inside = lo >= 0 && hi < map.tiers.length - 1 && map.tiers.slice(lo, hi + 2).every((q) => q.x + 24 < L && q.x + q.w - 24 > RR)
    if (!inside) {
    const sx = cw * 0.68 - cam.x * 0.03 * S, sy = ch * 0.42 - cam.y * 0.05 * S; g.drawImage(sunDisc.c, sx - 210 * S, sy - 210 * S, 420 * S, 420 * S)
    strip(far, 0.12, -150); strip(mid, 0.26, -120)
    }

    g.setTransform(S, 0, 0, S, ox, oy)
    // ---- the mountain ----
    for (let i = 0; i < map.tiers.length - 1; i++) {
      const a = map.tiers[i], b = map.tiers[i + 1], y = b.y
      if (y > B || a.y < T) continue
      const x0 = Math.max(a.x + 20, b.x + 4), x1 = Math.min(a.x + a.w - 20, b.x + b.w - 4)
      for (let x = x0, n = i * 3; x < x1; x += 520, n++) if (x < RR && x + 520 > L) { const W = Math.min(520, x1 - x); g.drawImage(walls[i][n % 3].c, 0, 0, W, 232, x, y, W + 0.5, 232.5) }
    }
    for (const l of map.ledges) if (l.y < B && l.y > T - 40 && l.x < RR && l.x + l.w > L) put(g, pic(l, () => back.ledge(l)), l.x, l.y)
    for (const p of map.pads) if (shown(p.x, p.y, 100)) put(g, padPic, p.x + p.w / 2, p.y + 8)
    for (const b of map.solids) if (b.y < B && b.y + b.h > T && b.x < RR && b.x + b.w > L) put(g, pic(b, () => back.solid(b)), b.x, b.y)
    if (pics.size > 260) pics.clear()

    // ---- things ----
    const mineTeam = focus?.team
    for (const p of w.plates) if (shown(p.x, p.y, 120)) { const c = p.by === me ? '#ffe45c' : w.crews ? CREWS[p.team % 3].color : p.team === mineTeam ? MATE : '#ff8a8a', wall = p.h > p.w, s = pic('plate' + wall + c, () => back.plate(wall, c)), k = Math.min(1, p.age * 12), hurt = 1 - p.hp / p.full; g.save(); g.translate(p.x + p.w / 2, p.y + p.h / 2); g.scale(wall ? 1 : k, wall ? k : 1); if (hurt > 0.4) g.rotate(R(0.012)); g.globalAlpha = p.age > PLATE.life - 1 ? 0.55 : 1; put(g, s); if (hurt > 0.3) { g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); const q = wall ? 1 : 0; g.moveTo(q ? -7 : -20, q ? -14 : -7); g.lineTo(q ? 2 : -8, q ? -4 : 1); g.lineTo(q ? -3 : -13, q ? 6 : 7); if (hurt > 0.6) { g.moveTo(q ? 7 : 22, q ? 26 : -7); g.lineTo(q ? -3 : 14, q ? 18 : 6) } g.stroke() } g.restore() }
    for (const c of w.crates) if (shown(c.x, c.y, 80)) { if (c.chute) put(g, things.chute, c.x, c.y - 54); put(g, things.crate, c.x, c.y) }
    for (const i of w.items) if (shown(i.x, i.y, 80)) {
      const y = i.y - (i.still ? 6 + Math.sin(t * 3.4 + i.id) * 4 : 0), blink = i.life < 3 && t * 8 % 2 < 1; if (blink) continue
      if (i.chute) put(g, things.chute, i.x, y - 48)
      if (i.kind === 'gun') { halo(i.x, y, '#fff6d0', 0.42); g.save(); g.translate(i.x - 6, y); g.scale(1.15, 1.15); put(g, robots.guns[i.type]); g.restore() }
      else if (i.kind === 'part') capsule(i.x, y, i.type, 1)
      else { halo(i.x, y, '#7dffb8', 0.45); put(g, things.oil, i.x, y) }
    }

    // ---- robots ----
    for (const f of w.fighters) if (f.wind > 0 && up(f) && shown(f.x, f.y, 900)) aimLine(map, f, w)
    if (o.aim && focus && up(focus) && w.phase !== 'over') guide(map, focus, w)
    for (const f of w.fighters) {
      const a = recall(f); remember(a, f, dt, w)
      if (!up(f) || !shown(f.x, f.y, 90)) continue
      const keep = [f.x, f.y]; f.x = f.sx; f.y = f.sy
      if (w.crews) badge(f)
      if (f.jet) { g.save(); g.translate(f.x, f.y + 22); const k = 0.8 + Math.random() * 0.5; g.fillStyle = '#ff8a2a'; g.beginPath(); g.moveTo(-7, 0); g.lineTo(0, 26 * k); g.lineTo(7, 0); g.fill(); g.fillStyle = '#fff3a0'; g.beginPath(); g.moveTo(-4, 0); g.lineTo(0, 14 * k); g.lineTo(4, 0); g.fill(); g.restore(); if (Math.random() < dt * 34) smoke(f.x, f.y + 36, 1, 0, 40, 7) }
      if (f.dash > 0) { g.globalAlpha = 0.25; for (const j of [1, 2]) put(g, robots.dressed(f.look, f.color), f.x - f.dx * j * 24, f.y - f.dy * j * 24); g.globalAlpha = 1 }
      robots.draw(g, f, a, t, { mine: f.id === me, foe: mineTeam !== undefined && f.team !== mineTeam })
      if (f.safe > 0.05) { g.globalAlpha = Math.min(0.8, f.safe * 2) * (0.5 + 0.2 * Math.sin(t * 12)); g.strokeStyle = '#9ff4ff'; g.lineWidth = 3; g.beginPath(); g.arc(f.x, f.y, 39, 0, 7); g.stroke(); g.globalAlpha = 1 }
      f.x = keep[0]; f.y = keep[1]
    }
    // ---- shots ----
    for (const s of w.shots) {
      const x = s.x - s.vx * STEP * (1 - alpha), y = s.y - s.vy * STEP * (1 - alpha); if (!shown(x, y, 60)) continue
      const c = s.by === id ? MINE : s.team === mineTeam ? MATE : FOE, a = Math.atan2(s.vy, s.vx), p = bolts[c], fast = Math.hypot(s.vx, s.vy)
      if (s.kind === 'thumper') { if (Math.random() < dt * 40) smoke(x, y, 1, c === MINE ? 4 : c === FOE ? 5 : 6, 20, 5); g.drawImage(p.ball.c, x - 17 * s.radius / 10, y - 17 * s.radius / 10, 34 * s.radius / 10, 34 * s.radius / 10) }
      else if (s.kind === 'ripper') { g.save(); g.translate(x, y); g.rotate(t * 22); const k = s.radius / 11; g.scale(k, k); put(g, p.saw); g.restore() }
      else {
        const trail = Math.min(fast * (s.kind === 'needle' ? 0.05 : 0.032), s.age * fast), th = s.radius * (s.kind === 'needle' ? 1.3 : 0.85)
        g.strokeStyle = c; g.globalAlpha = 0.42; g.lineWidth = th; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - Math.cos(a) * trail, y - Math.sin(a) * trail); g.lineTo(x, y); g.stroke(); g.globalAlpha = 1
        g.save(); g.translate(x, y); g.rotate(a); const k = s.radius / 5 * 0.86; g.scale(k, k); put(g, p.slug); g.restore()
      }
    }
    drawBits(dt)
    if (w.rising > 0) warn(w, L, RR, T, B)
    meltFront(w, L, RR, B, dt)
    for (const f of w.fighters) if (f !== focus && up(f) && shown(f.x, f.y, 60)) bar(f, recall(f), w, id, dt)
    if (focus && up(focus)) bar(focus, recall(focus), w, id, dt)
    drawWords(dt)
    for (const q of w.offers) if (q.to === id && focus && up(focus)) {
      // They fly out of the beaten robot, float along beside you, settle when you slow down, and light up when ready.
      const left = CAN.choose - q.age, bob = Math.sin(t * 5) * 3, fly = Math.min(1, q.age / 0.35), from = loot.get(id), ready = q.set && q.arm <= 0, hx = q.set ? q.ax : focus.sx, hy = q.set ? q.ay : focus.sy
      for (const n of [0, 1]) {
        const ex = hx + (n ? q.rx || 88 : q.lx || -88), ey = hy - 6 + bob, u = 1 - (1 - fly) ** 3, x = from && u < 1 ? from.x + (ex - from.x) * u : ex, y = from && u < 1 ? from.y + (ey - from.y) * u - Math.sin(u * 3.1) * 50 : ey, p = PARTS[q.parts[n]]
        g.globalAlpha = q.set ? 1 : 0.8; capsule(x, y, q.parts[n], (0.5 + 0.5 * u) * (ready ? left < 2 ? 1.05 + Math.sin(t * 14) * 0.06 : 1.05 : 0.9)); g.globalAlpha = 1
        if (q.set && !ready) { g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, 26, -1.57, -1.57 + 6.28 * (1 - q.arm / CAN.arm)); g.stroke() }
        if (u < 1) continue
        label(p.name, x, y + 38, 15, '#fff'); label(p.hint, x, y + 54, 13, PART_TONE[p.side]); if (!ready) continue
        g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.globalAlpha = 0.8; g.beginPath(); g.arc(x, y, 27, -1.57, -1.57 + 6.28 * Math.max(0, left / CAN.choose)); g.stroke(); g.globalAlpha = 1
        const d = n ? 1 : -1; g.fillStyle = '#fff'; for (const j of [0, 1]) { g.globalAlpha = (Math.sin(t * 9 - j * 1.4) + 1) / 2; g.beginPath(); g.moveTo(q.ax + d * (30 + j * 11), y - 7); g.lineTo(q.ax + d * (38 + j * 11), y); g.lineTo(q.ax + d * (30 + j * 11), y + 7); g.fill() } g.globalAlpha = 1
      }
    }
    if (w.phase === 'count' && me && focus) { const y = focus.sy + 62 + Math.sin(t * 7) * 5; label('You', focus.sx, y, 24, MINE); poly(g, [[focus.sx - 11, y - 15], [focus.sx + 11, y - 15], [focus.sx, y - 28]], MINE, 3) }
    // ---- edge marks: who is just off the screen, and which way ----
    if (o.marks !== false && focus && up(focus) && w.phase === 'play') marks(w, focus)
    if (lit > 0) { lit = Math.max(0, lit - dt * 3) }
  }
  function remember(a, f, dt, w) {
    a.scared = w.phase === 'play' && w.melt - f.y < 175 && w.melt - f.y > -40
    if (a.scared && up(f) && shownNow(f) && Math.random() < dt * 9) bit({ kind: 'blob', x: f.x + R(14), y: f.y - 26, vx: R(120), vy: -90, g: 700, life: 0.35, r: 2.6, c: '#9fe8ff' })
    a.stride += Math.abs(f.vx) * dt * 0.052; a.kick = Math.max(0, a.kick - dt * (a.kick * 14 + 20)); a.flash = Math.max(0, a.flash - dt); a.wince = Math.max(0, a.wince - dt); a.happy = Math.max(0, a.happy - dt); a.cross = Math.max(0, a.cross - dt); a.pop = Math.max(0, a.pop - dt); a.tabAge = (a.tabAge ?? 9) + dt
    a.vsq += (-a.squash * 420 - a.vsq * 17) * dt; a.squash = clamp(a.squash + a.vsq * dt, -0.24, 0.3)
    a.next -= dt; if (a.next < 0) { a.next = 1.8 + Math.random() * 3; a.blink = 0.12 } a.blink = Math.max(0, a.blink - dt)
  }
  const shownNow = (f) => Math.abs(f.x - cam.x) < cam.w / 2 && Math.abs(f.y - cam.y) < cam.h / 2
  const halo = (x, y, c, k) => { g.globalAlpha = k * (0.8 + 0.2 * Math.sin(t * 4 + x)); g.fillStyle = c; g.beginPath(); g.arc(x, y, 27, 0, 7); g.fill(); g.globalAlpha = 1 }
  function capsule(x, y, part, k) { const c = PART_TONE[PARTS[part].side]; g.save(); g.translate(x, y); g.scale(k, k); put(g, pic('cap' + c, () => paint(56, 56, (q) => { q.globalAlpha = 0.3; disc(q, 0, 0, 27, c, 0); q.globalAlpha = 1; disc(q, 0, 0, 21, '#2a2550', 3); disc(q, 0, 0, 19, null, 0); q.strokeStyle = c; q.lineWidth = 3.4; q.beginPath(); q.arc(0, 0, 18.500, 0, 7); q.stroke() }))); g.scale(0.92, 0.92); put(g, robots.parts[part]); g.restore() }
  const font = (n) => `${n}px Lilita, "Arial Black", sans-serif`
  function label(text, x, y, size, c, a = 1) {
    // Never smaller than 11 points on the glass, whatever the screen.
    const least = 11 / (cam.scale * (cam.css || 1)); if (size < least) size = Math.min(22, Math.ceil(least))
    const s = pic(`w${text}|${size}|${c}`, () => { const m = canvas(4, 4).getContext('2d'); m.font = font(size); const W = m.measureText(text).width + 14; return paint(W, size + 12, (q) => { q.font = font(size); q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineWidth = size > 22 ? 7 : 5; q.strokeStyle = INK; q.strokeText(text, 0, 0); q.fillStyle = c; q.fillText(text, 0, 0) }) })
    if (a < 1) g.globalAlpha = a; put(g, s, x, y); g.globalAlpha = 1
  }
  function badge(f) { const c = CREWS[f.team % 3]; g.globalAlpha = 0.5; g.fillStyle = c.color; g.beginPath(); g.ellipse(f.x, f.y + 25, 27, 7, 0, 0, 7); g.fill(); g.globalAlpha = 1 }
  // Health, and whose it is. Yours is always shown; theirs once hurt.
  function bar(f, a, w, id, dt) {
    const k = kit(f), now = f.hp / k.hp, own = f.id === id, x = f.sx, y = f.sy - (k.n.fuse || k.n.wire ? 56 : 46); a.bar = a.bar < now ? now : a.bar + (now - a.bar) * Math.min(1, dt * 5)
    const mate = w.crews && !own && f.team === fighter(w, id)?.team, c = own ? (now < 0.35 && t * 5 % 2 < 1 ? '#fff' : '#7dffb8') : w.crews ? CREWS[f.team % 3].color : '#ff6b81', W = own ? 54 : 44
    if (w.crews) mark(x - W / 2 - 12, y, CREWS[f.team % 3])
    // The first time a rival comes near, it is introduced
    if (!own && f.bot && id === me && w.phase === 'play') { let s = met.get(f.id); if (s === undefined && Math.abs(f.sx - cam.x) < cam.w * 0.42 && Math.abs(f.sy - cam.y) < cam.h * 0.42) met.set(f.id, s = t); if (s !== undefined && t - s < 2.4) { label(f.name, x, y - 28, 16, '#fff', 1); label(RIVALS[f.bot].line, x, y - 13, 12, '#ffe9b0', 0.95) } }
    if (!own && now > 0.99 && !w.crews && w.crown !== f.id) { if (f.hurt > 6 && !(t - (met.get(f.id) ?? -9) < 2.4)) return label(f.name, x, y, 13, '#e6e2ff', 0.75) }
    g.fillStyle = INK; g.beginPath(); g.roundRect(x - W / 2 - 2, y - 5, W + 4, 10, 4); g.fill(); g.fillStyle = '#fff'; g.fillRect(x - W / 2, y - 3, W * clamp(a.bar, 0, 1), 6); g.fillStyle = c; g.fillRect(x - W / 2, y - 3, W * clamp(now, 0, 1), 6)
    if (!own && id === me && fighter(w, me)?.nemesis === f.id) { g.save(); g.translate(x, y - 14 + Math.sin(t * 4) * 1.5); g.strokeStyle = INK; for (const [c, W] of [[INK, 7], ['#ff4f7b', 3]]) { g.strokeStyle = c; g.lineWidth = W; g.beginPath(); for (const q of [0, 1, 2, 3]) { const a = q * Math.PI / 2, u = Math.cos(a), v = Math.sin(a); g.moveTo(u * 3 - v * 8, v * 3 + u * 8); g.quadraticCurveTo(u * 3 - v * 3, v * 3 + u * 3, u * 8 - v * 3, v * 8 + u * 3) } g.stroke() } g.restore() } // who beat you last: an angry mark
    if (w.crown === f.id && !f.out) { g.save(); g.translate(x, y - (own ? 14 : 15) + Math.sin(t * 4) * 1.5); poly(g, [[-13, 7], [-15, -7], [-6, 0], [0, -11], [6, 0], [15, -7], [13, 7]], '#ffd23f', 2.6); g.restore() }
    else if (own) poly(g, [[x - 6, y - 15], [x + 6, y - 15], [x, y - 8]], MINE, 2)
    if (own) { // the tank and the dashes, right where you look
      if (f.fuel < 0.995) { g.fillStyle = INK; g.fillRect(x - W / 2 - 2, y + 6, W + 4, 6); g.fillStyle = f.fuel < 0.25 ? '#ff8a2a' : '#7ff0ff'; g.fillRect(x - W / 2, y + 7, W * f.fuel, 4) }
      if (f.wind > 0) label('...', x, y - 14, 18, '#ff6fa8')
    } else if (mate) label(f.name, x, y - 13, 12, '#e6e2ff', 0.8)
  }
  function mark(x, y, c) { g.fillStyle = c.color; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); if (c.mark === 'square') g.rect(x - 7, y - 7, 14, 14); else if (c.mark === 'disc') g.arc(x, y, 7.6, 0, 7); else { g.moveTo(x, y - 9); g.lineTo(x + 9, y + 7); g.lineTo(x - 9, y + 7); g.closePath() } g.fill(); g.stroke() }
  // A Needle lining up is drawn for everybody. It is the warning.
  function aimLine(map, f, w) { const k = 1 - f.wind / GUNS.needle.wind, c = Math.cos(f.aim), s = Math.sin(f.aim), hit = ray(map, f.x, f.y, c * 1150, s * 1150, 2, w.plates, f.team), d = 1150 * (hit ? hit.t : 1); g.strokeStyle = f.id === me ? '#ffe45c' : '#ff2f6a'; g.globalAlpha = 0.35 + 0.6 * k; g.lineWidth = 1.5 + 3 * k; g.beginPath(); g.moveTo(f.sx + c * 50, f.sy + s * 50); g.lineTo(f.sx + c * d, f.sy + s * d); g.stroke(); g.globalAlpha = 1 }
  function guide(map, f, w) { // short dashes as far as the gun carries; for a lobbed shot, its curve
    const k = kit(f), c = Math.cos(f.aim), s = Math.sin(f.aim); g.strokeStyle = MINE; g.lineWidth = 3; g.lineCap = 'round'
    const dash = (x, y, dx, dy, a) => { g.globalAlpha = a; g.beginPath(); g.moveTo(x - dx * 5, y - dy * 5); g.lineTo(x + dx * 5, y + dy * 5); g.stroke() }
    if (k.gravity) { let x = f.sx + c * 34, y = f.sy + s * 34, vx = c * k.speed, vy = s * k.speed; for (let i = 0; i < 34; i++) { const dt = 0.022, hit = ray(map, x, y, vx * dt, vy * dt, 6); if (hit) { g.globalAlpha = 0.9; disc(g, x, y, 6, '#ffe45c', 2.4); break } x += vx * dt; y += vy * dt; vy += k.gravity * dt; if (i % 2) { const v = Math.hypot(vx, vy) || 1; dash(x, y, vx / v, vy / v, 0.7 - i * 0.015) } } g.globalAlpha = 1; return }
    const hit = ray(map, f.x, f.y - 2, c * k.reach, s * k.reach, 3), d = k.reach * (hit ? hit.t : 1)
    for (let i = 60, n = 0; i < d; i += 26, n++) dash(f.sx + c * i, f.sy - 2 + s * i, c, s, 0.6 * (1 - i / k.reach * 0.75))
    if (hit) { g.globalAlpha = 0.8; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(f.sx + c * d, f.sy + s * d, 5, 0, 7); g.stroke() }
    if (hit && k.bounces > 0) { const dx = hit.nx ? -c : c, dy = hit.ny ? -s : s, x = f.sx + c * d, y = f.sy + s * d; for (let i = 20; i < 150; i += 26) dash(x + dx * i, y + dy * i, dx, dy, 0.5 * (1 - i / 170)) }
    g.globalAlpha = 1
  }
  function marks(w, f) {
    const near = w.fighters.filter((e) => e !== f && up(e) && foes(e, f)).map((e) => [Math.hypot(e.x - f.x, e.y - f.y), e]).filter(([d]) => d < 1300).sort((a, b) => a[0] - b[0]).slice(0, 3), px = 30 * Math.min(1.300, (cam.css ? 1 / cam.css : 1) / cam.scale)
    const list = near.map(([d, e]) => ({ x: e.sx, y: e.sy, e, k: 1 - d / 1700 })), king = w.fighters.find((e) => e.id === w.crown && e !== f && up(e))
    if (king && !list.some((m) => m.e === king)) list.push({ x: king.sx, y: king.sy, e: king, k: 1 })
    for (const c of w.crates) if (c.chute && Math.hypot(c.x - f.x, c.y - f.y) < 1500) list.push({ x: c.x, y: c.y, box: true, k: 1 })
    for (const m of list) {
      const dx = m.x - cam.x, dy = m.y - cam.y, unit = 1 / (cam.scale * (cam.css || 1)), hx = cam.w / 2 - 34, hy = cam.h / 2 - (dy < 0 ? Math.max(40, 84 * unit) : 40); // below the faces at the top
      if (Math.abs(dx) < cam.w / 2 - 6 && Math.abs(dy) < cam.h / 2 - 2) continue
      const k = Math.min(hx / Math.abs(dx || 1), hy / Math.abs(dy || 1)), x = cam.x + dx * k, y = cam.y + dy * k, a = Math.atan2(dy, dx)
      g.save(); g.translate(x, y); g.globalAlpha = 0.55 + 0.45 * m.k; g.rotate(a); poly(g, [[25, 0], [14, -9], [14, 9]], m.box || m.e?.id === w.crown ? '#ffc93c' : w.crews ? CREWS[m.e.team % 3].color : '#ff6b81', 2.4); g.rotate(-a); disc(g, 0, 0, 16, '#2a2550', 2.4); g.scale(0.5, 0.5); if (m.box) put(g, things.crate); else put(g, robots.dressed(m.e.look, m.e.color), 0, 6); if (m.e?.id === w.crown) poly(g, [[-17, -22], [-20, -44], [-8, -33], [0, -50], [8, -33], [20, -44], [17, -22]], '#ffd23f', 4); g.restore()
    }
    g.globalAlpha = 1
  }
  function drawBits(dt) {
    bits = bits.filter((b) => {
      b.age += dt; if (b.age >= b.life) return false
      b.vy += b.g * dt; if (b.drag) { b.vx *= 1 - b.drag * dt; b.vy *= 1 - b.drag * dt } b.x += b.vx * dt; b.y += b.vy * dt; const k = 1 - b.age / b.life
      if (b.kind === 'spark') { g.strokeStyle = b.c; g.lineWidth = b.r * k + 0.6; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03); g.stroke() }
      else if (b.kind === 'puff') { const r = b.r * (0.6 + 0.8 * (1 - k)); g.globalAlpha = k * 0.6; g.drawImage(puff[b.k].c, b.x - r, b.y - r, r * 2, r * 2); g.globalAlpha = 1 }
      else if (b.kind === 'chunk') { g.save(); g.translate(b.x, b.y); g.rotate(b.age * b.spin); const r = b.r * Math.min(1, k * 3); g.fillStyle = INK; g.fillRect(-r / 2 - 2, -r / 2.6 - 2, r + 4, r / 1.3 + 4); g.fillStyle = b.c; g.fillRect(-r / 2, -r / 2.6, r, r / 1.3); g.restore() }
      else if (b.kind === 'case') { g.save(); g.translate(b.x, b.y); g.rotate(b.age * b.spin); g.fillStyle = b.c; g.fillRect(-3, -1.500, 6, 3); g.restore() }
      else if (b.kind === 'flash') { const r = b.r * (0.75 + 0.4 * k); if (!calm || b.r < 40) { g.save(); g.translate(b.x, b.y); g.rotate(b.a + b.age * 9); g.scale(r / 32, r / 32); put(g, star); g.restore() } if (!calm) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; g.drawImage(glow.c, b.x - r * 2, b.y - r * 2, r * 4, r * 4); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' } }
      else if (b.kind === 'streak') { g.globalAlpha = k * 0.7; g.strokeStyle = b.c; g.lineWidth = 3; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - Math.cos(b.a) * b.r, b.y - Math.sin(b.a) * b.r); g.stroke(); g.globalAlpha = 1 }
      else if (b.kind === 'blob') { disc(g, b.x, b.y, b.r * (0.5 + k * 0.5), b.c, 0) }
      else if (b.kind === 'home') { const u = 1 - k; put(g, robots.parts[b.part], b.x + (b.to.x - b.x) * u, b.y + (b.to.y - b.y) * u) }
      else if (b.kind === 'part') { g.save(); g.translate(b.x, b.y); g.rotate(b.age * b.spin); g.globalAlpha = Math.min(1, k * 2); put(g, robots.parts[b.part]); g.restore(); g.globalAlpha = 1 }
      else if (b.kind === 'zap') { g.strokeStyle = '#ffe95c'; g.lineWidth = 4 * k + 1; g.beginPath(); g.moveTo(b.x, b.y); for (let i = 1; i < 5; i++) g.lineTo(b.x + (b.x2 - b.x) * i / 5 + R(13), b.y + (b.y2 - b.y) * i / 5 + R(13)); g.lineTo(b.x2, b.y2); g.stroke() }
      return true
    })
    rings = rings.filter((r) => { r.age += dt; const k = r.age / r.life; if (k >= 1) return false; g.globalAlpha = 1 - k * k; g.strokeStyle = r.c; g.lineWidth = r.w * (1 - k) + 1; g.beginPath(); g.arc(r.x, r.y, r.r + (r.to - r.r) * (1 - (1 - k) ** 2), 0, 7); g.stroke(); g.globalAlpha = 1; return true })
  }
  function drawWords(dt) { words = words.filter((w) => { w.age += dt; if (w.age > w.life) return false; w.y += w.vy * dt * (1 - w.age / w.life); const pop = w.age < 0.08 ? 0.6 + w.age * 7.500 : 1; g.save(); g.translate(w.x, w.y); g.scale(pop, pop); label(w.text, 0, 0, Math.round(w.size / 3) * 3, w.c, Math.min(1, (w.life - w.age) * 5)); g.restore(); return true }) }
  // Before the melt climbs, red light sweeps the walls and a line shows how high it will come.
  function warn(w, L, RR, T, B) {
    const soon = w.rising > RULES.rise, y = meltAfter(w.surge)
    if (soon && !calm) { const at = (t * 0.8) % 1 * 1.6 - 0.3, W = (RR - L) * 0.8; g.globalAlpha = 0.6 + 0.4 * Math.sin(t * 7); g.drawImage(beacon, L + (RR - L) * at - W / 2, T, W, B - T); g.globalAlpha = 1 }
    if (y > T && y < B) { g.strokeStyle = '#ffd04a'; g.lineWidth = 4; g.globalAlpha = 0.55 + 0.4 * Math.sin(t * 9); g.setLineDash([22, 14]); g.lineDashOffset = -t * 60; g.beginPath(); g.moveTo(L, y); g.lineTo(RR, y); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; label('The melt comes up to here', L + 20 + Math.max(150, cam.w * 0.2), y - 14, 13, '#ffd04a') }
  }
  function meltFront(w, L, RR, B, dt) {
    const y = w.melt; if (y > B + 160) return
    g.globalAlpha = w.rising > 0 ? 0.9 : 0.62; g.drawImage(steamGrad, L, y - 170, RR - L, 172); g.globalAlpha = 1
    if (y > B + 20) return
    const wave = (x) => Math.sin(x * 0.013 + t * 1.7) * 5 + Math.sin(x * 0.031 - t * 2.3) * 3
    g.save(); g.beginPath(); g.moveTo(L, B + 10); for (let x = L; x <= RR + 26; x += 26) g.lineTo(x, y + wave(x)); g.lineTo(RR + 26, B + 10); g.closePath(); g.clip(); g.drawImage(meltGrad, L, y - 9, RR - L + 26, 260); if (B > y + 250) { g.fillStyle = '#c22a3a'; g.fillRect(L, y + 249, RR - L + 26, B - y) }
    g.fillStyle = 'rgba(160,40,40,.4)'; for (let i = 0; i < 9; i++) { const x = L + ((i * 197 + t * 14 * (i % 2 ? 1 : -0.6)) % (RR - L) + (RR - L)) % (RR - L), yy = y + 30 + (i % 4) * 26; g.beginPath(); g.ellipse(x, yy, 34 + (i % 3) * 16, 6, 0, 0, 7); g.fill() } g.restore()
    g.strokeStyle = '#fffbe0'; g.lineWidth = 4; g.beginPath(); for (let x = L; x <= RR + 26; x += 26) g.lineTo(x, y + wave(x)); g.stroke()
    if (Math.random() < dt * (w.rising > 0 ? 26 : 9)) bit({ kind: 'blob', x: L + Math.random() * (RR - L), y: y + 2, vx: R(30), vy: -60 - Math.random() * 190, g: 420, life: 0.8, r: 2 + Math.random() * 4, c: Math.random() < 0.5 ? '#ffd04a' : '#ff8a2a' })
  }
  return {
    party(w, id) { for (const f of w.fighters) if (id ? f.id === id : !f.out) for (let i = 0; i < 60; i++) bit({ kind: 'chunk', x: f.x + R(60), y: f.y - 30, vx: R(420), vy: -260 - Math.random() * 520, g: 620, life: 1.6 + Math.random() * 1.2, r: 6 + Math.random() * 6, c: ['#ffd23f', '#7dffb8', '#7ff0ff', '#ff6fa8', '#fff'][i % 5], spin: R(14) }) },
    cam, before, after, draw, reset, resize, robots, looks: LOOKS,
    toScreen: (x, y) => [((x - cam.x) * cam.scale + cw / 2) * (cam.css || 1), ((y - cam.y) * cam.scale + ch / 2) * (cam.css || 1)],
    calmer(v) { calm = v }, get sharp() { return sharp }, soften(v) { sharp = v; resize() },
    get counts() { return { bits: bits.length, words: words.length, pics: pics.size } },
  }
}
