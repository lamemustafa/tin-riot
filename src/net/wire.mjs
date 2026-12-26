import { GUN_IDS, POWER_IDS } from '../sim/config.mjs'
import { MAPS } from '../sim/map.mjs'
// The two messages phones trade during a match, packed small so they fit in one or two packets.
//   thumbs    friend -> host, 60 a second: the last few inputs, so a lost packet costs nothing
//   picture   host -> friend, 30 a second: the whole match as it stands, plus events until they are confirmed
export const VERSION = 3
const KINDS = [...GUN_IDS, 'bomb', 'drip'], ITEMS = ['gun', 'power', 'oil'], TYPES = [...GUN_IDS, ...POWER_IDS, 'oil'], PHASES = ['count', 'play', 'over'], NONE = 255
const P = 8, V = 8, A = 10000
// What the friend's phone needs exactly, to replay its own moves and land in the same place.
const OWN = ['x', 'y', 'vx', 'vy', 'fuel', 'rest', 'dash', 'dashWait', 'dx', 'dy', 'stun', 'cool', 'bombWait', 'overclock', 'feather', 'mirror', 'safe', 'aim', 'hurt']

function pen(size = 4096) {
  let view = new DataView(new ArrayBuffer(size)), at = 0
  const room = (n) => { if (at + n > view.byteLength) { const more = new Uint8Array(view.byteLength * 2 + n); more.set(new Uint8Array(view.buffer)); view = new DataView(more.buffer) } at += n; return at - n }
  const fit = (v, a, b) => Math.max(a, Math.min(b, Math.round(v || 0)))
  return {
    u8(v) { view.setUint8(room(1), fit(v, 0, 255)) }, i8(v) { view.setInt8(room(1), fit(v, -127, 127)) }, u16(v) { view.setUint16(room(2), fit(v, 0, 65535)) }, i16(v) { view.setInt16(room(2), fit(v, -32767, 32767)) },
    u32(v) { view.setUint32(room(4), v >>> 0) }, f32(v) { view.setFloat32(room(4), v) }, text(s) { const b = new TextEncoder().encode(s); this.u16(b.length); const p = room(b.length); new Uint8Array(view.buffer).set(b, p) },
    done: () => view.buffer.slice(0, at),
  }
}
function eye(buffer) {
  const view = new DataView(buffer); let at = 0
  return {
    u8: () => view.getUint8(at++), i8: () => view.getInt8(at++), u16: () => view.getUint16((at += 2) - 2), i16: () => view.getInt16((at += 2) - 2), u32: () => view.getUint32((at += 4) - 4), f32: () => view.getFloat32((at += 4) - 4),
    text() { const n = this.u16(); if (at + n > view.byteLength) throw new RangeError('short'); at += n; return new TextDecoder().decode(new Uint8Array(buffer, at - n, n)) },
  }
}
export const kindOf = (buffer) => buffer?.byteLength ? new Uint8Array(buffer, 0, 1)[0] : 0
export const THUMBS = 1, PICTURE = 2

// Both phones must move by exactly the same numbers, so thumbs are rounded before anyone uses them.
const h = (v) => Math.max(-1, Math.min(1, Math.round((v || 0) * 100) / 100)) || 0
export const round = (o) => ({ mx: h(o.mx), my: h(o.my), ax: h(o.ax), ay: h(o.ay), fire: !!o.fire, dash: !!o.dash, bomb: !!o.bomb, take: !!o.take, auto: !!o.auto, assist: h(o.assist) })

export function packThumbs(seen, list) {
  const w = pen(256); w.u8(THUMBS); w.u32(seen); w.u32(list.at(-1).seq); w.u8(list.length)
  for (const { input: o } of list) { w.i8(o.mx * 100); w.i8(o.my * 100); w.i8(o.ax * 100); w.i8(o.ay * 100); w.u8(o.fire | o.dash << 1 | o.bomb << 2 | o.take << 3 | o.auto << 4); w.u8(o.assist * 100) }
  return w.done()
}
export function readThumbs(buffer) {
  const r = eye(buffer); r.u8(); const seen = r.u32(), last = r.u32(), n = r.u8(), list = []
  for (let i = 0; i < n; i++) { const o = { mx: r.i8() / 100, my: r.i8() / 100, ax: r.i8() / 100, ay: r.i8() / 100 }, b = r.u8(); list.push({ seq: last - n + 1 + i, input: round({ ...o, fire: b & 1, dash: b & 2, bomb: b & 4, take: b & 8, auto: b & 16, assist: r.u8() / 100 }) }) }
  return { seen, list }
}

const small = (k, v) => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * (Math.abs(v) < 7 ? 100 : 1)) / (Math.abs(v) < 7 ? 100 : 1) : v
export function packPicture(world, who, ack, batches) {
  const w = pen(), f = world.fighters, seat = (id) => { const i = f.findIndex((p) => p.id === id); return i < 0 ? NONE : i }
  w.u8(PICTURE); w.u32(world.tick); w.u32(ack); w.u8(PHASES.indexOf(world.phase)); w.f32(world.clock); w.f32(world.left); w.u8(seat(world.bounty)); w.u8(f.length)
  for (const p of f) {
    w.i16(p.x * P); w.i16(p.y * P); w.i16(p.vx * V); w.i16(p.vy * V); w.i16(p.aim * A); w.u8(p.ground | p.jet << 1 | (p.dash > 0) << 2 | (p.face > 0) << 3)
    w.u8(p.fuel * 250); w.u8(Math.ceil(p.hp)); w.u8(p.hurt * 25); w.u8(p.dead * 100); w.u8(p.safe * 100); w.u8(GUN_IDS.indexOf(p.gun)); w.u8(p.ammo === Infinity ? NONE : p.ammo); w.u8(p.bombs)
    w.u8(p.overclock * 20); w.u8(p.feather * 20); w.u8(p.mirror * 20); w.u8(p.shell); w.u8(p.burn * 100); w.u8(p.stun * 200); w.u8(p.dashWait * 100); w.u8(p.scrap); w.i16(p.points); w.u8(p.kills); w.u8(p.deaths); w.u8(p.streak); w.u8(p.best)
    w.u16(p.dealt); w.u16(p.fired); w.u16(p.landed); w.u8(seat(p.nemesis))
  }
  const own = f.find((p) => p.id === who); for (const k of OWN) w.f32(own[k]); w.u8(own.ground | own.dashHeld << 1 | own.bombHeld << 2)
  const shots = world.shots.slice(-250); w.u8(shots.length)
  for (const s of shots) { w.u16(s.id & 65535); w.u8(KINDS.indexOf(s.kind)); w.u8(seat(s.by)); w.u8(s.level); w.i16(s.x * P); w.i16(s.y * P); w.i16(s.vx * V); w.i16(s.vy * V); w.u8(s.life * 50) }
  w.u8(world.items.length); for (const i of world.items) { w.u16(i.id & 65535); w.u8(ITEMS.indexOf(i.kind)); w.u8(TYPES.indexOf(i.type)); w.u8(i.ammo === Infinity ? NONE : i.ammo); w.i16(i.x * P); w.i16(i.y * P); w.u8(i.life * 10); w.u8(i.spot < 0 ? NONE : i.spot) }
  const scraps = world.scraps.slice(-120); w.u8(scraps.length); for (const s of scraps) { w.u16(s.id & 65535); w.i16(s.x * P); w.i16(s.y * P); w.u8(s.life * 20) }
  w.text(batches.length ? JSON.stringify(batches, small) : '')
  return w.done()
}
export function readPicture(buffer, ids) {
  const r = eye(buffer), id = (i) => ids[i] ?? null; r.u8()
  const s = { tick: r.u32(), ack: r.u32(), phase: PHASES[r.u8()], clock: r.f32(), left: r.f32(), bounty: id(r.u8()), fighters: [], shots: [], items: [], scraps: [] }
  for (let n = r.u8(), i = 0; i < n; i++) {
    const p = { id: id(i), x: r.i16() / P, y: r.i16() / P, vx: r.i16() / V, vy: r.i16() / V, aim: r.i16() / A }, b = r.u8()
    Object.assign(p, { ground: !!(b & 1), jet: !!(b & 2), dash: b & 4 ? .1 : 0, face: b & 8 ? 1 : -1, fuel: r.u8() / 250, hp: r.u8(), hurt: r.u8() / 25, dead: r.u8() / 100, safe: r.u8() / 100, gun: GUN_IDS[r.u8()] })
    p.ammo = r.u8(); if (p.ammo === NONE) p.ammo = Infinity
    Object.assign(p, { bombs: r.u8(), overclock: r.u8() / 20, feather: r.u8() / 20, mirror: r.u8() / 20, shell: r.u8(), burn: r.u8() / 100, stun: r.u8() / 200, dashWait: r.u8() / 100, scrap: r.u8(), points: r.i16(), kills: r.u8(), deaths: r.u8(), streak: r.u8(), best: r.u8(), dealt: r.u16(), fired: r.u16(), landed: r.u16(), nemesis: id(r.u8()) })
    s.fighters.push(p)
  }
  s.own = {}; for (const k of OWN) s.own[k] = r.f32(); const b = r.u8(); s.own.ground = !!(b & 1); s.own.dashHeld = !!(b & 2); s.own.bombHeld = !!(b & 4)
  for (let n = r.u8(); n > 0; n--) { const q = { id: r.u16(), kind: KINDS[r.u8()], by: id(r.u8()), level: r.u8(), x: r.i16() / P, y: r.i16() / P, vx: r.i16() / V, vy: r.i16() / V, life: r.u8() / 50 }; s.shots.push(q) }
  for (let n = r.u8(); n > 0; n--) { const q = { id: r.u16(), kind: ITEMS[r.u8()], type: TYPES[r.u8()], ammo: r.u8(), x: r.i16() / P, y: r.i16() / P, life: r.u8() / 10, spot: r.u8(), vy: 0 }; if (q.spot === NONE) q.spot = -1; s.items.push(q) }
  for (let n = r.u8(); n > 0; n--) s.scraps.push({ id: r.u16(), x: r.i16() / P, y: r.i16() / P, life: r.u8() / 20 })
  const words = r.text(); s.batches = words ? JSON.parse(words) : []
  return s
}
