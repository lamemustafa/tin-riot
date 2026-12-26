import { createGl } from './gl.mjs'
import { createAtlas } from './atlas.mjs'
import { LOOKS, rgb, seeded } from './paint.mjs'
import { paintBackdrop, paintLevel, plants } from './scenery.mjs'
import { MAPS } from '../sim/map.mjs'
import { BODY, GUNS, POWERS } from '../sim/config.mjs'
import { follow } from './view.mjs'
// Draws the match. It never changes the match: it reads positions and the list of things that just happened.
const TINT = { popper: '#4ff0d8', rattler: '#ff9a3d', bellows: '#ff7a2e', longneck: '#ff5f8e', kettle: '#ffa060', magpie: '#b9a4ff', bomb: '#ff6a4a' }
const tint = Object.fromEntries(Object.entries(TINT).map(([k, v]) => [k, rgb(v)]))
const color = LOOKS.map((l) => rgb(l.base)), pale = LOOKS.map((l) => rgb(l.light))
const GOLD = rgb('#ffd24a'), MINT = rgb('#7dffb8'), DANGER = rgb('#ff4a4a'), CREAM = rgb('#fff3d6'), SMOKE = rgb('#cfc4d8'), SOOT = rgb('#6b5f7c'), WHITE = [1, 1, 1], GREEN = [rgb('#8edb66'), rgb('#46a35c'), rgb('#d3f27c')]
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, rnd = (a, b) => a + Math.random() * (b - a)
const turnTo = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t
const POINTS = 900

// Drops what is finished without making a new list every picture.
function keep(list, live) { let n = 0; for (const b of list) if (live(b)) list[n++] = b; list.length = n }
export function createScene(canvas, { font = 'system-ui', calm = false } = {}) {
  const gl = createGl(canvas), atlas = createAtlas(gl, { font }), put = atlas.put
  gl.load(2, paintBackdrop(), true)
  let map, solids, green = [], level = '', me = null, time = 0, trauma = 0, punch = 0, friend = null
  const cam = { x: 0, y: 0, pull: 1, vw: 0, vh: 0, set: false }
  let bits = [], words = [], anims = new Map(), prev = new Map(), was = new Map(), sway = 0
  let sharp = 1, dpr = 1

  const reset = (world, meId) => {
    map = MAPS[world.map]; me = meId; solids = map.solids; bits = []; words = []; anims = new Map(); prev = new Map(); was = new Map(); cam.set = false; trauma = 0
    if (level !== world.map) { level = world.map; gl.load(1, paintLevel(map, Math.min(1.4, (gl.max || 4096) / map.w)), true); green = plants(map) }
    friend = world.fighters.find((f) => f.id !== meId && f.team === world.fighters.find((g) => g.id === meId)?.team)?.id ?? null
    const tags = world.fighters.map((f) => ['tag' + f.id, f.name, 13, f.id === meId ? '#ffffff' : f.id === friend ? '#a9ffd0' : '#ffe9dc'])
    for (let i = 0; i < 10; i++) tags.push(['n' + i, String(i), 19, '#ffffff'])
    atlas.labels(tags)
  }
  const anim = (f) => {
    let a = anims.get(f.id)
    if (!a) anims.set(f.id, a = { squash: 0, sv: 0, lean: 0, phase: Math.random() * 6, blink: rnd(1, 4), happy: 0, flash: 0, kick: 0, aim: f.aim, puff: 0, ghost: 0, x: f.x, y: f.y, bar: 0, show: 0, face: f.face })
    return a
  }
  const add = (name, x, y, o = {}) => {
    if (bits.length > POINTS) bits.splice(0, 40)
    bits.push({ name, x, y, vx: 0, vy: 0, age: 0, life: 0.4, a: 1, s0: 1, s1: 1, sx: 1, turn: 0, spin: 0, fall: 0, drag: 0, tint: WHITE, light: 0, bounce: false, ...o })
  }
  const inside = (x, y) => { for (const b of solids) if (x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h) return b; return null }
  const near = (x, y) => cam.set && Math.abs(x - cam.x) < cam.vw * 0.62 && Math.abs(y - cam.y) < cam.vh * 0.62
  const shake = (n, x, y) => { const d = x === undefined ? 0 : Math.hypot(x - cam.x, y - cam.y); trauma = Math.min(1, trauma + n * clamp(1.25 - d / 700, 0, 1) * (calm ? 0.3 : 1)) }
  const sparks = (x, y, n, k, a = null, speed = 420, wide = 0.7) => { for (let i = 0; i < n; i++) { const t = a === null ? rnd(0, 6.283) : a + rnd(-wide, wide), v = speed * rnd(0.35, 1); add('spark', x, y, { vx: Math.cos(t) * v, vy: Math.sin(t) * v, turn: t, follow: true, life: rnd(0.14, 0.34), drag: 5, s0: rnd(0.4, 0.85), s1: 0.15, tint: k, light: 0.8 }) } }
  const smoke = (x, y, n, size, k = SMOKE, up = 40) => { for (let i = 0; i < n; i++) { const t = rnd(0, 6.283), v = rnd(20, 90) * size; add('puff' + (i % 3), x + Math.cos(t) * 8 * size, y + Math.sin(t) * 8 * size, { vx: Math.cos(t) * v, vy: Math.sin(t) * v - up, turn: t, spin: rnd(-2, 2), life: rnd(0.35, 0.75), drag: 3.4, s0: size * rnd(0.5, 0.85), s1: size * 1.15, a: 0.8, tint: k }) } }
  const flashAt = (x, y, size, k, life = 0.12) => add('glow', x, y, { life, s0: size, s1: size * 0.5, tint: k, light: 1 })

  const on = {
    fire(e, w) {
      const g = GUNS[e.gun], k = tint[e.gun], big = g.shake * (1 + e.level * 0.25), f = w.fighters.find((p) => p.id === e.id), a = f && anim(f)
      if (a) { a.kick = Math.min(1.6, a.kick + 0.5 + big * 3); a.sv -= big * 3 }
      if (!near(e.x, e.y)) return
      const x = e.x + Math.cos(e.a) * 9, y = e.y + Math.sin(e.a) * 9, s = e.gun === 'rattler' ? 0.5 : e.gun === 'popper' ? 0.5 : e.gun === 'magpie' ? 0.6 : 0.95
      add('muzzle', x, y, { life: 0.07, s0: s * rnd(0.85, 1.2) * (1 + e.level * 0.15), s1: s * 0.5, turn: e.a, tint: k, light: 0.55 }); add('muzzle', x, y, { life: 0.05, s0: s * 0.6, s1: s * 0.3, turn: e.a, light: 0.3 })
      flashAt(x, y, s * 1.7, k, 0.09)
      if (e.gun !== 'popper' && e.gun !== 'kettle' && e.gun !== 'magpie') add('casing', e.x - Math.cos(e.a) * 20, e.y - Math.sin(e.a) * 20, { vx: -Math.cos(e.a) * 90 + rnd(-50, 50), vy: rnd(-260, -150), fall: 900, life: 0.45, spin: rnd(-20, 20), bounce: true, s0: e.gun === 'rattler' ? 0.8 : 1.25, s1: 0.8 })
      if (e.gun === 'bellows' || e.gun === 'longneck') { sparks(x, y, e.gun === 'bellows' ? 9 : 5, k, e.a, 620, 0.45); smoke(x, y, 3, 0.5) }
      if (e.gun === 'kettle') smoke(x, y, 3, 0.55)
      if (e.id === me) { shake(big * 0.55); punch = Math.max(punch, big * 0.5) }
    },
    hit(e, w) {
      const f = w.fighters.find((p) => p.id === e.id), a = f && anim(f), dir = Math.atan2(e.py || 0, e.px || 0)
      if (a) { if (a.flash < 0.2) a.flash = 1; a.bar = 2.2; a.sv += 4; a.happy = 0; a.hurt = 0.3 }
      if (near(e.x, e.y)) {
        const k = tint[e.gun] || CREAM, n = clamp(e.n / 7, 2, 9)
        sparks(e.x, e.y, n, k, dir, 460, 0.9); const s = e.by === me || e.id === me ? 1 : 0.6; add('pow', e.x, e.y, { life: 0.07, s0: s * (0.16 + e.n / 130), s1: s * (0.32 + e.n / 100), turn: rnd(0, 6), light: 0.2 })
        for (let i = 0; i < n / 2.5; i++) add('chip', e.x, e.y, { vx: Math.cos(dir) * 130 + rnd(-140, 140), vy: rnd(-260, -40), fall: 1000, spin: rnd(-18, 18), life: rnd(0.4, 0.8), bounce: true, s0: rnd(0.6, 1), s1: 0.5, tint: f ? color[f.look] : CREAM })
      }
      if (e.by === me && e.id !== me) { const last = words.find((q) => q.id === e.id && q.age < 0.28); if (last) { last.n += e.n; last.age = 0; last.pop = 1 } else words.push({ id: e.id, n: e.n, x: e.x, y: e.y - 34, age: 0, pop: 1, side: rnd(-16, 16) }) }
      if (e.id === me) shake(0.12 + e.n / 130)
    },
    beat(e, w) {
      const winner = w.fighters.find((p) => p.id === e.by)
      if (winner && winner.dead <= 0 && near(winner.x, winner.y)) { add('ring', winner.x, winner.y, { life: 0.4, s0: 1.3, s1: 0.4, tint: MINT, light: 0.8 }); for (let i = 0; i < (e.by === me ? 12 : 4); i++) add('spark', winner.x + rnd(-20, 20), winner.y + 18, { vy: rnd(-340, -140), turn: -1.57, life: rnd(0.3, 0.5), s0: 0.5, s1: 0.1, tint: MINT, light: 0.8 }) }
      const f = w.fighters.find((p) => p.id === e.id), look = f?.look ?? 0, k = color[look]
      add('ring', e.x, e.y, { life: 0.34, s0: 0.25, s1: 1.7, tint: pale[look], light: 0.7 }); flashAt(e.x, e.y, 3.2, k, 0.22); add('pow', e.x, e.y, { life: 0.12, s0: 0.9, s1: 1.9, turn: rnd(0, 6), light: 0.1 })
      const fly = (name, o = {}) => add(name, e.x + rnd(-9, 9), e.y + rnd(-14, 10), { vx: (e.px || 0) * 0.45 + rnd(-290, 290), vy: (e.py || 0) * 0.35 + rnd(-520, -120), fall: 1150, spin: rnd(-16, 16), life: rnd(1.1, 2), bounce: true, s0: 1, s1: 0.9, fade: 0.25, ...o })
      for (let i = 0; i < 5; i++) fly('shard' + look, { s0: rnd(0.8, 1.3) }); fly('iris' + look, { s0: 1.3 }); fly('spring'); fly('spring'); fly('gear'); fly('bolt'); fly('bolt'); fly('foot'); fly('foot'); fly('pack')
      smoke(e.x, e.y, 8, 1.05, SMOKE); smoke(e.x, e.y, 3, 0.8, SOOT); sparks(e.x, e.y, 18, GOLD, null, 720)
      const by = w.fighters.find((p) => p.id === e.by); if (by) anim(by).happy = 1.5
      shake(e.id === me || e.by === me ? 0.5 : 0.22, e.x, e.y); if (e.by === me) punch = Math.max(punch, 0.6)
    },
    burst(e) {
      const s = e.r / 105, k = tint[e.gun] || tint.bomb
      flashAt(e.x, e.y, s * 4.4, k, 0.24); add('pow', e.x, e.y, { life: 0.1, s0: s * 1.4, s1: s * 2.5, turn: rnd(0, 6), light: 0.2 }); add('ring', e.x, e.y, { life: 0.3, s0: 0.3 * s, s1: s * 1.75, tint: CREAM, light: 0.85 })
      smoke(e.x, e.y, 9, 1.25 * s, SMOKE, 30); smoke(e.x, e.y, 5, 0.9 * s, k, 10); sparks(e.x, e.y, 16, GOLD, null, 850 * s); rustle(e.x, e.y, e.r * 1.6, 1); shake(0.55 * s, e.x, e.y)
      for (let i = 0; i < 7; i++) add('leafbit', e.x + rnd(-50, 50), e.y + rnd(-50, 20), { vx: rnd(-260, 260), vy: rnd(-330, -60), fall: 240, drag: 1.6, spin: rnd(-8, 8), life: rnd(0.8, 1.6), tint: GREEN[i % 3], s0: rnd(0.8, 1.4) })
    },
    wall(e) { if (!near(e.x, e.y)) return; const t = Math.atan2(e.ny || 0, e.nx || 0); sparks(e.x, e.y, e.gun === 'longneck' ? 9 : 3, tint[e.gun] || CREAM, t, 330, 1); add('wisp', e.x, e.y, { life: 0.3, s0: 0.5, s1: 1.2, a: 0.5, vx: Math.cos(t) * 40, vy: Math.sin(t) * 40 - 20 }); if (Math.random() < 0.3) add('chip', e.x, e.y, { vx: Math.cos(t) * 120 + rnd(-80, 80), vy: Math.sin(t) * 120 - 120, fall: 900, life: 0.5, spin: 9, tint: GREEN[1] }) },
    bounce(e) { if (near(e.x, e.y)) { sparks(e.x, e.y, 6, tint[e.gun] || CREAM, Math.atan2(e.ny || 0, e.nx || 0), 380, 1.1); add('ring', e.x, e.y, { life: 0.16, s0: 0.05, s1: 0.3, tint: tint[e.gun], light: 0.8 }) } },
    fade(e) { if (near(e.x, e.y)) add('wisp', e.x, e.y, { life: 0.16, s0: 0.5, s1: 0.2, tint: tint[e.gun] || CREAM, light: 0.6 }) },
    dash(e, w) { const f = w.fighters.find((p) => p.id === e.id); if (f) { anim(f).ghost = 0.17; anim(f).sv -= 5 } if (near(e.x, e.y)) { smoke(e.x - e.dx * 12, e.y - e.dy * 12, 4, 0.6, SMOKE, 0); sparks(e.x, e.y, 6, f ? pale[f.look] : CREAM, Math.atan2(-e.dy, -e.dx), 420, 0.4) } },
    hop(e, w) { const f = w.fighters.find((p) => p.id === e.id); if (!f) return; anim(f).sv -= 5; if (near(f.x, f.y)) smoke(f.x, f.y + BODY.h, 2, 0.35, SMOKE, 0) },
    pad(e, w) { const f = w.fighters.find((p) => p.id === e.id); if (!f) return; anim(f).sv -= 9; const p = nearestPad(f.x, f.y); if (p) { pads.set(p, 1) } smoke(f.x, f.y + BODY.h, 5, 0.6, CREAM, 0); add('ring', f.x, f.y + BODY.h, { life: 0.3, s0: 0.2, s1: 0.9, sx: 1.6, tint: rgb('#ffb0a0'), light: 0.4 }) },
    land(e, w) { const f = w.fighters.find((p) => p.id === e.id); if (!f) return; const v = clamp((e.v || 300) / 780, 0.2, 1); anim(f).sv += 9 * v; if (near(f.x, f.y) && v > 0.35) for (const s of [-1, 1]) add('puff0', f.x + s * 12, f.y + BODY.h - 3, { vx: s * 120 * v, vy: -18, drag: 5, life: 0.3, s0: 0.2, s1: 0.5 * v, a: 0.7, tint: CREAM }) },
    mirror(e) { add('arc', e.x, e.y, { life: 0.16, s0: 1, s1: 1.3, turn: e.a, tint: rgb('#d9c4ff'), light: 0.8 }); sparks(e.x, e.y, 6, tint.magpie, e.a, 480, 0.8) },
    ping(e) { if (e.x !== undefined) sparks(e.x, e.y, 5, rgb('#a8ecff'), null, 340) },
    plate(e, w) { const f = w.fighters.find((p) => p.id === e.id); if (f) { sparks(f.x, f.y, 9, rgb('#a8ecff'), null, 480); for (let i = 0; i < 3; i++) add('plate', f.x + rnd(-14, 14), f.y + rnd(-14, 14), { vx: rnd(-240, 240), vy: rnd(-380, -140), fall: 1100, spin: rnd(-14, 14), life: 0.8, s0: 0.7, s1: 0.5 }) } },
    spawn(e, w) { const f = w.fighters.find((p) => p.id === e.id); if (!f) return; const k = pale[f.look]; prev.delete(f.id); add('beam', f.x, f.y - 70, { life: 0.4, s0: 4.4, s1: 0.4, turn: Math.PI / 2, tint: k, light: 0.8 }); add('ring', f.x, f.y, { life: 0.42, s0: 1.1, s1: 0.15, tint: k, light: 0.8 }); sparks(f.x, f.y, 10, k, -Math.PI / 2, 460, 0.9); anim(f).sv -= 7 },
    scrap(e, w) { const f = w.fighters.find((p) => p.id === e.id); if (f && near(f.x, f.y)) add('ring', f.x, f.y, { life: 0.16, s0: 0.35, s1: 0.2, tint: GOLD, light: 0.7 }) },
    grow(e, w) { const f = w.fighters.find((p) => p.id === e.id); if (!f || !near(f.x, f.y)) return; add('ring', f.x, f.y, { life: 0.5, s0: 0.2, s1: 1.4, tint: GOLD, light: 0.8 }); flashAt(f.x, f.y, 3, GOLD, 0.35); for (let i = 0; i < 14; i++) add('spark', f.x + rnd(-24, 24), f.y + 20, { vy: rnd(-420, -160), turn: -1.57, life: rnd(0.3, 0.6), s0: 0.6, s1: 0.1, tint: GOLD, light: 0.8 }); anim(f).sv -= 8; anim(f).happy = 1 },
    take(e, w) { const f = w.fighters.find((p) => p.id === e.id); if (!f || !near(f.x, f.y)) return; const k = e.kind === 'gun' ? tint[e.type] : e.kind === 'oil' ? rgb('#7dffb8') : POWER[e.type]; add('ring', f.x, f.y, { life: 0.3, s0: 0.2, s1: 0.95, tint: k, light: 0.8 }); sparks(f.x, f.y, 12, k, -Math.PI / 2, 420, 1.4); anim(f).sv -= 4 },
  }
  const POWER = { overclock: GOLD, shell: rgb('#7fd8ff'), feather: rgb('#ff9fb8'), mirror: rgb('#c9a8ff') }
  const pads = new Map()
  const nearestPad = (x, y) => map.pads.findIndex((p) => x > p.x - 30 && x < p.x + p.w + 30 && Math.abs(y - p.y) < 90)
  function rustle(x, y, r, n) { for (const p of green) if (Math.abs(p.x - x) < r && Math.abs(p.y - y) < r) p.push = clamp(p.push + Math.sign(p.x - x || 1) * n * (1 - Math.abs(p.x - x) / r), -1.2, 1.2) }

  // Called after each step of the match, with the positions from just before it.
  function before(world) {
    for (const f of world.fighters) { let p = prev.get(f.id); if (!p) prev.set(f.id, p = {}); p.x = f.x; p.y = f.y }
    was.clear(); for (const s of world.shots) was.set(s.id, [s.x, s.y])
  }
  function after(world, events = world.events) { for (const e of events) on[e.k]?.(e, world) }

  function resize(limit = 2) {
    dpr = Math.min(limit, window.devicePixelRatio || 1) * sharp
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr)), h = Math.max(1, Math.round(canvas.clientHeight * dpr))
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
    const wide = w > h; cam.vh = wide ? 530 : (570 * h) / w; cam.vw = wide ? (530 * w) / h : 570
    if (cam.vh > 1180) { cam.vw *= 1180 / cam.vh; cam.vh = 1180 }
    if (cam.vw > 1240) { cam.vh *= 1240 / cam.vw; cam.vw = 1240 }
    cam.vw *= cam.pull; cam.vh *= cam.pull
  }

  function look(world, dt, t, at) {
    const f = world.fighters.find((p) => p.id === (at ?? me)) || world.fighters[0], p = prev.get(f.id) || f
    follow(cam, f, lerp(p.x, f.x, t), lerp(p.y, f.y, t), world.fighters.filter((o) => o.team !== f.team && o.dead <= 0), map, dt)
  }

  function robot(world, f, t, dt) {
    const a = anim(f), p = prev.get(f.id) || f, x = lerp(p.x, f.x, t), y = lerp(p.y, f.y, t), L = f.look
    a.sv += (-a.squash * 260 - a.sv * 17) * dt; a.squash = clamp(a.squash + a.sv * dt, -0.32, 0.36)
    a.lean = lerp(a.lean, clamp(f.vx / 1500, -0.3, 0.3) + (f.jet ? f.face * 0.05 : 0), 1 - Math.exp(-dt * 12))
    a.aim = turnTo(a.aim, f.aim, 1 - Math.exp(-dt * (f.id === me ? 75 : 32))); a.kick *= Math.exp(-dt * 13); a.flash = Math.max(0, a.flash - dt * 13); a.hurt = Math.max(0, (a.hurt || 0) - dt); a.happy = Math.max(0, a.happy - dt); a.bar = Math.max(0, a.bar - dt); a.ghost = Math.max(0, a.ghost - dt)
    a.blink -= dt; if (a.blink < -0.13) a.blink = rnd(1.6, 5)
    if (f.ground) a.phase += Math.abs(f.vx) * dt * 0.052
    if (f.dead > 0) return
    rustle(x, y + 20, 34, Math.min(1, Math.abs(f.vx) / 345) * dt * 14)
    const face = Math.cos(a.aim) < -0.02 ? -1 : Math.cos(a.aim) > 0.02 ? 1 : a.face; a.face = face
    const running = f.ground && Math.abs(f.vx) > 30, bob = running ? Math.abs(Math.sin(a.phase)) * 3 : Math.sin(time * 3 + a.phase) * 0.8
    const sq = a.squash, bx = 1 + sq * 0.8, by = 1 - sq, hide = f.safe > 0 && world.phase === 'play' ? 0.55 + 0.35 * Math.sin(time * 22) : 1, fl = a.flash * 0.6
    const cy = y + BODY.h - (BODY.h + bob) * by, lean = a.lean, cos = Math.cos(lean), sin = Math.sin(lean)
    const at = (px, py) => [x + px * bx * cos - py * by * sin, cy + px * bx * sin + py * by * cos]
    if (a.ghost > 0 && Math.random() < 0.4) add('body' + L, x, cy - 8, { life: 0.12, s0: 0.95, s1: 0.7, a: 0.22, light: 0.6, flipX: face, turn: lean })
    if (f.streak >= 3 || world.bounty === f.id) put('glow', x, cy, 1.5, 1.5, 0, ...GOLD, 0.32 + 0.1 * Math.sin(time * 6), 1)
    else put('glow', x, cy, 1.15, 1.15, 0, ...(f.id === me ? pale[L] : color[L]), 0.17, 1)
    // thruster pack and its flame
    const [kx, ky] = at(-15 * face, 1)
    if (f.jet) {
      const s = rnd(0.75, 1.15), low = f.feather > 0
      const c1 = low ? POWER.feather : rgb('#ff9a3d'); put('flame', kx, ky + 26 * s, 0.85, s, -lean * 1.6, ...c1, 0.95, 0.75); put('flame', kx, ky + 20 * s, 0.42, s * 0.7, -lean * 1.6, 1, 0.97, 0.8, 1, 0.6); put('glow', kx, ky + 24, 0.8, 0.8, 0, ...c1, 0.4, 1)
      a.puff -= dt; if (a.puff < 0 && near(x, y)) { a.puff = 0.045; add('puff' + Math.floor(rnd(0, 3)), kx + rnd(-3, 3), ky + 34, { vx: f.vx * 0.1 + rnd(-24, 24), vy: rnd(60, 150), drag: 3, life: rnd(0.25, 0.5), s0: 0.16, s1: 0.5, a: 0.45, tint: low ? pale[7] : CREAM, spin: rnd(-3, 3) }) }
    }
    // A white edge round your own robot, so you never lose it in a fight.
    if (f.id === me) { const [wx, wy] = at(0, -8); put('pack', kx, ky, face * bx * 1.22, by * 1.16, lean, 1, 1, 1, hide * 0.95, 0, 1); put('body' + L, wx, wy, face * bx * 1.17, by * 1.12, lean, 1, 1, 1, hide * 0.95, 0, 1) }
    put('pack', kx, ky, face * bx, by, lean, 1, 1, 1, hide, 0, fl)
    if (f.feather > 0) for (const s of [-1, 1]) { const flap = Math.sin(time * (f.jet ? 34 : 10)) * 0.5; put('leafbit', kx - face * 7, ky - 8 + s * 3, 1.7, 1.7, (face > 0 ? Math.PI : 0) + s * (0.5 + flap) , ...POWER.feather, 0.95) }
    // feet
    const step = (n) => { const h = a.phase + n * Math.PI; return running ? [Math.sin(h) * 9 * Math.sign(f.vx), Math.max(0, Math.cos(h)) * 6, Math.cos(h) * 0.35 * Math.sign(f.vx)] : f.ground ? [0, 0, 0] : [-f.vx * 0.012 - n * 2, -clamp(f.vy / 160, -3, 4) - 2 + n * 2, clamp(f.vx / 900, -0.5, 0.5)] }
    const foot = (n) => { const [fx, up, r] = step(n), ox = n ? 7.5 : -7.5; const gx = x + ox * bx + fx, gy = y + BODY.h - 5 - up; put('foot', gx, gy, face, 1, r + (f.ground ? 0 : lean), 1, 1, 1, hide, 0, fl) }
    foot(face > 0 ? 0 : 1)
    // body and the big eye
    const [ox, oy] = at(0, -8); put('body' + L, ox, oy, face * bx, by, lean, 1, 1, 1, hide, 0, fl)
    const shut = a.blink < 0 || a.hurt > 0.12, lx = Math.cos(a.aim), ly = Math.sin(a.aim), [ex, ey] = at(lx * 4.2 + face * 1.6, -4 + ly * 3.2)
    if (!shut) { put('glow', ex, ey, 0.34, 0.34, 0, ...pale[L], 0.5, 1); put('iris' + L, ex, ey, 1 + a.kick * 0.1, 1 + a.kick * 0.1, 0, 1, 1, 1, hide, 0, fl) }
    const [qx, qy] = at(face * 1.6, -4)
    if (shut) { put('lid', qx, qy, bx, by, lean, ...color[L], hide, 0, fl); put('lidline', qx, qy + 1, bx * 0.8, a.hurt > 0.12 ? 1.3 : 1, lean + (a.hurt > 0.12 ? 0.2 * face : 0), 1, 1, 1, hide, 0, fl) }
    foot(face > 0 ? 1 : 0)
    // gun, held out toward the aim
    const lvl = f.scrap >= 14 ? 2 : f.scrap >= 6 ? 1 : 0, back = a.kick * 5.5, [gx, gy] = at(face * 5, 6), hx = gx + lx * (8 - back), hy = gy + ly * (8 - back), up = a.kick * 0.14 * -face
    const hot = f.overclock > 0 ? 0.18 + 0.18 * Math.sin(time * 40) : 0
    put((f.gun || 'popper') + lvl, hx, hy, 1, face, a.aim + up, 1, 1, 1, hide, 0, Math.max(fl, hot)); put('hand', hx - lx * 1, hy + 2, 1, 1, a.aim, 1, 1, 1, hide, 0, fl)
    if (f.overclock > 0) { put('glow', hx + lx * 16, hy + ly * 16, 0.9, 0.9, 0, ...GOLD, 0.5, 1); if (Math.random() < 0.35) sparks(x + rnd(-16, 16), y + rnd(-20, 20), 1, GOLD, -1.57, 260, 0.6) }
    if (f.shell > 0) { const left = Math.ceil(f.shell / POWERS.shell.plate); for (let i = 0; i < left; i++) { const q = time * 2.6 + (i * Math.PI * 2) / Math.max(left, 1), z = Math.sin(q); put('plate', x + Math.cos(q) * 31, cy + z * 9, 0.62 + 0.2 * z, 0.75 + 0.12 * z, Math.cos(q) * 0.25, 1, 1, 1, 0.95) } put('halo', x, cy, 1.25, 1.25, 0, ...POWER.shell, 0.4, 0.8) }
    if (f.mirror > 0) { const v = 0.75 + 0.25 * Math.sin(time * 14); put('arc', x + lx * 34, cy + ly * 34, 1, 1, a.aim, ...POWER.mirror, v, 0.6) }
    if (f.burn > 0) for (let i = 0; i < 2; i++) put('flame', x + rnd(-12, 12), cy + rnd(-20, 2), 0.7, -rnd(0.5, 0.9), rnd(-0.2, 0.2), 1, 0.55, 0.2, 0.8, 0.8)
    if (world.bounty === f.id) { put('crown', x, cy - 45 + Math.sin(time * 4) * 2, 1, 1, Math.sin(time * 3) * 0.08); if (Math.random() < 0.08) add('dot', x + rnd(-16, 16), cy - 44, { life: 0.5, s0: 0.5, s1: 0, vy: -30, tint: GOLD, light: 0.8 }) }
    f_at.set(f.id, [x, cy])
  }
  const f_at = new Map()

  function overlay(world, f) {
    const at = f_at.get(f.id); if (!at || f.dead > 0) return
    const [x, y] = at, top = y - (world.bounty === f.id ? 66 : 44), mine = f.id === me, mate = f.id === friend
    if (me && !mine) put('tag' + f.id, x, top - 11, 0.92, 0.92, 0, 1, 1, 1, mate ? 1 : 0.86)
    if (mine ? f.hp < BODY.hp : f.hp < BODY.hp || anim(f).bar > 0) { const w = 38, n = clamp(f.hp / BODY.hp, 0, 1), k = mine || mate ? rgb('#7dffb8') : n < 0.35 ? rgb('#ff5a5f') : rgb('#ffb347'); put('block', x, top + 2, (w + 4) / 8, 8.4 / 8, 0, 0.07, 0.12, 0.17, 0.85); put('block', x - (w * (1 - n)) / 2, top + 2, (w * n) / 8, 4.6 / 8, 0, ...k, 1) }
    // fuel beside the player, only while it matters
    if (mine && f.fuel < 0.98) { const h = 34, n = clamp(f.fuel, 0, 1), k = n < 0.25 ? rgb('#ff5a5f') : rgb('#7ff0ff'); put('block', x - 31, y + 2, 7 / 8, (h + 4) / 8, 0, 0.07, 0.12, 0.17, 0.7); put('block', x - 31, y + 2 + (h * (1 - n)) / 2, 3.6 / 8, (h * n) / 8, 0, ...k, 0.95) }
  }

  function draw(world, t = 1, dt = 1 / 60, opt = {}) {
    if (!gl.ok()) return
    dt = Math.min(dt, 0.05); time += dt; resize(); look(world, dt, t, opt.watch)
    trauma = Math.max(0, trauma - dt * 1.9); punch *= Math.exp(-dt * 14)
    const q = trauma * trauma * 15, ox = Math.sin(time * 71) * q, oy = Math.cos(time * 83) * q, z = 1 - punch * 0.02
    const cx = cam.x + ox, cy = cam.y + oy, vw = cam.vw * z, vh = cam.vh * z
    gl.begin(canvas.width, canvas.height, 0.1, 0.17, 0.23); gl.look(cx, cy, vw, vh)
    // backdrop in two depths
    for (const [v, slow, a] of [[0, 0.16, 1], [0.5, 0.42, 1]]) {
      const h = Math.max(vh + (map.h + 190 - vh) * slow + 40, (vw + Math.max(0, map.w - vw) * slow + 40) / 2)
      gl.quad(2, 0, v + 0.001, 1, v + 0.499, cx + (map.w / 2 - cx) * slow, cy + (map.h / 2 - cy) * slow, h * 2, h, 0, 1, 1, 1, a, 0, 0)
    }
    const overdrive = world.phase === 'play' && world.left < 30
    if (overdrive) put('block', cx, cy, vw / 8, vh / 8, 0, 1, 0.25, 0.2, 0.09 + 0.04 * Math.sin(time * 6), 0.5)
    // floating dust in the light
    for (let i = 0; i < 26; i++) { const s = i * 97.13, x = ((s * 13 + time * (6 + (i % 5) * 3)) % (vw + 60)) - vw / 2 - 30, y = ((s * 7 + Math.sin(time * 0.4 + i) * 22 - time * (3 + (i % 3) * 2)) % (vh + 60) + vh + 60) % (vh + 60) - vh / 2 - 30; put('wisp', cx + x, cy + y, 0.18 + (i % 4) * 0.07, undefined, 0, 1, 0.92, 0.7, 0.3 + 0.2 * Math.sin(time + i), 0.8) }
    for (let i = 0; i < map.pads.length; i++) { // toadstools
      const p = map.pads[i], hit = Math.max(0, (pads.get(i) || 0) - dt * 1.7); pads.set(i, hit)
      const w = Math.sin(hit * 20) * hit * 0.4 + Math.sin(time * 2 + i) * 0.02; put('stalk', p.x + p.w / 2, p.y + 4, 1, 1 - w * 0.4); put('cap', p.x + p.w / 2, p.y + 3 + w * 9, 1 + w * 0.5, 1 - w * 0.8)
    }
    gl.quad(1, 0, 0, 1, 1, map.w / 2, map.h / 2, map.w, map.h, 0, 1, 1, 1, 1, 0, 0)
    // under the floor: more brick, darker the deeper it goes
    for (let i = 0; i < 8 && cy + vh / 2 > map.h + i * 60; i++) { const v = 0.62 * 0.8 ** i; gl.quad(1, 0, (map.h - 60) / map.h, 1, 0.9995, map.w / 2, map.h + 30 + i * 60, map.w, 60, 0, v, v, v, 1, 0, 0) }
    const wind = Math.sin(time * 1.3) * 0.05
    const plant = (p) => { if (Math.abs(p.x - cx) > vw / 2 + 40 || Math.abs(p.y - 20 - cy) > vh / 2 + 50) return; const s = atlas.get(p.name), a = wind + Math.sin(time * 2.1 + p.seed) * 0.045 + p.push * 0.6, h = (s.h * p.size) / 2; put(p.name, p.x + Math.sin(a) * h, p.y - Math.cos(a) * h, p.size * p.flip, p.size, a) }
    for (const p of green) { p.push *= Math.exp(-dt * 3.2); if (!p.front) plant(p) }

    // things to pick up
    for (const [x, y] of map.powers) if (Math.abs(x - cx) < vw / 2 + 40) put('cradle', x, y + 24, 0.8, 0.8)
    for (const i of world.items) {
      const y = i.y + Math.sin(time * 3 + i.id) * 3 - 2, k = i.kind === 'gun' ? tint[i.type] : i.kind === 'oil' ? rgb('#7dffb8') : POWER[i.type], end = i.life < 4 && i.life > 0 ? 0.55 + 0.45 * Math.sin(time * 16) : 1
      put('glow', i.x, y, 1.25 + Math.sin(time * 4 + i.id) * 0.1, undefined, 0, ...k, 0.55 * end, 1); if (i.kind !== 'oil') put('beam', i.x, y - 44, 1.6, 1.8, Math.PI / 2, ...k, 0.2 * end, 1)
      if (i.kind === 'gun') { put('halo', i.x, y, 0.95, 0.95, 0, ...k, 0.55 * end, 0.5); put(i.type + '0', i.x - (i.type === 'longneck' ? 12 : 8), y, 0.95, 0.95, -0.22 + Math.sin(time * 2) * 0.05, 1, 1, 1, end) } else put(i.kind === 'oil' ? 'oil' : 'power-' + i.type, i.x, y, 0.95, 0.95, Math.sin(time * 2 + i.id) * 0.08, 1, 1, 1, end)
    }
    for (const s of world.scraps) { put('glow', s.x, s.y, 0.35, 0.35, 0, ...GOLD, 0.35, 1); put('scrap' + (s.id % 3 || 0), s.x, s.y, 0.9 * (s.life < 2 && Math.sin(time * 20) < 0 ? 0.6 : 1), undefined, time * 3 + s.x * 0.05) }

    for (const f of world.fighters) if (f.id !== me) robot(world, f, t, dt)
    const mine = world.fighters.find((f) => f.id === me); if (mine) { aimLine(world, mine, t, opt.aim); robot(world, mine, t, dt); lockMark(world, mine, t, dt) }

    for (const s of world.shots) {
      const w = was.get(s.id), x = w ? lerp(w[0], s.x, t) : s.x, y = w ? lerp(w[1], s.y, t) : s.y, v = Math.hypot(s.vx, s.vy), a = Math.atan2(s.vy, s.vx), k = tint[s.kind === 'drip' ? 'kettle' : s.kind] || CREAM, lv = 1.35 + (s.level || 0) * 0.14, theirs = s.team !== world.fighters.find((f) => f.id === me)?.team
      if (Math.abs(x - cx) > vw / 2 + 60 || Math.abs(y - cy) > vh / 2 + 60) continue
      if (theirs) put('glow', x, y, 0.95, undefined, 0, ...DANGER, 0.85, 1) // a red glow means it can hurt you
      else put('glow', x, y, 0.6, undefined, 0, ...k, 0.6, 1)
      if (s.kind === 'bomb') { const beat = s.life < 0.5 && Math.sin(time * 50) > 0 ? 0.7 : 0; put('bomb', x, y, 1, 1, time * 6, 1, 1, 1, 1, 0, beat); continue }
      const tail = Math.min(v * 0.028, 90) / 44; put('spark', x - Math.cos(a) * tail * 21, y - Math.sin(a) * tail * 21, tail, s.kind === 'longneck' ? 2.2 : 1.7, a, ...(theirs ? DANGER : k), 0.75, 0.8)
      const spin = s.kind === 'kettle' || s.kind === 'magpie'; put(s.kind === 'drip' ? 'shot-bellows' : 'shot-' + s.kind, x, y, lv * (s.kind === 'drip' ? 1.2 : 1), undefined, spin ? time * 16 : a)
    }

    // loose bits
    for (const b of bits) {
      b.age += dt; if (b.age >= b.life) continue
      const d = Math.exp(-b.drag * dt); b.vx *= d; b.vy = b.vy * d + b.fall * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt
      if (b.bounce) { const s = inside(b.x, b.y); if (s) { if (b.y - s.y < 26 && b.vy > 0) { b.y = s.y; b.vy *= -0.42; b.vx *= 0.7; b.spin *= 0.6; if (Math.abs(b.vy) < 40) b.vy = 0 } else { b.x -= b.vx * dt; b.vx *= -0.5 } } }
      const n = b.age / b.life, s = lerp(b.s0, b.s1, 1 - (1 - n) * (1 - n)), a = b.a * (b.fade ? clamp((1 - n) / b.fade, 0, 1) : 1 - n * n)
      put(b.name, b.x, b.y, s * b.sx * (b.flipX || 1), s, b.follow ? Math.atan2(b.vy, b.vx) : b.turn, b.tint[0], b.tint[1], b.tint[2], a, b.light)
    }
    keep(bits, (b) => b.age < b.life)
    for (const p of green) if (p.front) plant(p)
    for (const f of world.fighters) overlay(world, f)
    for (const n of words) { // how much my hits did
      n.age += dt; n.pop *= Math.exp(-dt * 14); const s = (0.72 + Math.min(n.n, 90) / 130) * (1 + n.pop * 0.7), txt = String(Math.max(1, Math.round(n.n))), y = n.y - 34 * (1 - Math.exp(-n.age * 5)), a = clamp((0.75 - n.age) * 4, 0, 1), k = n.n >= 50 ? rgb('#ff6f7a') : n.n >= 24 ? GOLD : WHITE
      for (let i = 0; i < txt.length; i++) put('n' + txt[i], n.x + n.side + (i - (txt.length - 1) / 2) * 12.5 * s, y, s, s, 0, ...k, a)
    }
    keep(words, (n) => n.age < 0.75)
    pointers(world, cx, cy, vw, vh)
    gl.end()
  }

  const lock = { id: null, age: 0 }
  // Four brackets close in on the rival the gun is held on.
  function lockMark(world, f, t, dt) {
    const id = f.dead > 0 ? null : f.mark ?? null, e = id !== null && world.fighters.find((o) => o.id === id)
    if (!e || e.dead > 0) { lock.age = Math.max(0, lock.age - dt * 3); if (!lock.age) lock.id = null; return }
    if (lock.id !== id) { lock.id = id; lock.age = 0 }
    lock.age = Math.min(1, lock.age + dt * 7)
    const p = prev.get(e.id) || e, k = 1 - (1 - lock.age) ** 3, size = 1.7 - 0.72 * k
    put('lock', lerp(p.x, e.x, t), lerp(p.y, e.y, t) - 3, size, size, (1 - k) * 0.8, ...GOLD, 0.95 * k, 0.35)
  }
  function aimLine(world, f, t, aiming) {
    if (f.dead > 0 || !aiming) return
    const p = prev.get(f.id) || f, x = lerp(p.x, f.x, t), y = lerp(p.y, f.y, t) + 4, c = Math.cos(f.aim), s = Math.sin(f.aim), k = tint[f.gun || 'popper'], far = Math.min(GUNS[f.gun || 'popper'].reach, 520)
    let end = far; for (let d = 40; d < far; d += 12) if (inside(x + c * d, y + s * d)) { end = d; break }
    if (f.gun === 'longneck') put('beam', x + c * (end / 2 + 20), y + s * (end / 2 + 20), (end - 40) / 64, 0.3, f.aim, ...k, 0.7, 1)
    else for (let d = 62; d < end; d += 26) put('dot', x + c * d, y + s * d, 0.42, 0.42, 0, 1, 1, 1, 0.55 * (1 - d / far) + 0.08, 0.3)
  }
  function pointers(world, cx, cy, vw, vh) { // who is just outside the picture: a friend, the leader, and the two nearest rivals
    const f = world.fighters.find((p) => p.id === me); if (!f) return
    const out = [], wide = vw > vh, edgeX = vw / 2 - 34, edgeY = vh / 2 - 34, high = wide ? vh * 0.34 : edgeY // sideways, the scores and the pause button sit along the top
    for (const o of world.fighters) {
      if (o.id === me || o.dead > 0 || (Math.abs(o.x - cx) < vw / 2 - 6 && Math.abs(o.y - cy) < vh / 2 - 6)) continue
      out.push([Math.hypot(o.x - f.x, o.y - f.y), o])
    }
    let rivals = 0
    for (const [far, o] of out.sort((a, b) => a[0] - b[0])) {
      const mate = o.id === friend, lead = o.id === world.bounty
      if (!mate && !lead && ++rivals > 2) continue
      const dx = o.x - cx, dy = o.y - cy, k = mate ? rgb('#7dffb8') : lead ? GOLD : color[o.look], s = 1.7 - 0.75 * clamp((far - 250) / 900, 0, 1)
      // Sideways, the thumbs rest in the two lower corners, so an arrow never sits there.
      const x = cx + clamp(dx, -edgeX, edgeX), low = wide && Math.abs(x - cx) > vw * 0.26 ? vh * 0.06 : edgeY, y = cy + clamp(dy, -high, low)
      put('arrow', x, y, s, s, Math.atan2(o.y - y, o.x - x), ...k, 1)
    }
  }
  // Which way a point on the screen lies from a robot, for the mouse.
  const toWorld = (px, py) => [cam.x + (px / canvas.clientWidth - 0.5) * cam.vw, cam.y + (py / canvas.clientHeight - 0.5) * cam.vh]
  const toScreen = (x, y) => [((x - cam.x) / cam.vw + 0.5) * canvas.clientWidth, ((y - cam.y) / cam.vh + 0.5) * canvas.clientHeight]
  return { reset, before, after, draw, resize, toWorld, toScreen, shake, cam, atlas, get stats() { return gl.stats }, soften: (n) => { sharp = n }, calmer: (v) => { calm = v }, get sharp() { return sharp }, count: () => bits.length }
}
