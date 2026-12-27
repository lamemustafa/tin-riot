import { GUN_IDS, PART_IDS } from '../sim/config.mjs'
import { wear } from '../sim/world.mjs'
// The two messages phones trade during a match, packed small so they fit in one or two packets.
//   thumbs    friend -> host, 60 a second: the last few inputs, so a lost packet costs nothing
//   picture   host -> friend, 30 a second: the whole match as it stands, plus events until they are confirmed
export const VERSION = 12
const KINDS = [...GUN_IDS, 'bird'], ITEMS = ['gun', 'part', 'oil'], TYPES = [...GUN_IDS, ...PART_IDS, 'oil'], PHASES = ['count', 'play', 'over'], NONE = 255
const P = 6, V = 8, A = 10000
// What the friend's phone needs exactly, to replay its own moves and land in the same place.
const OWN = ['x', 'y', 'vx', 'vy', 'fuel', 'dash', 'dashWait', 'dx', 'dy', 'stun', 'cool', 'plateWait', 'safe', 'aim', 'hurt', 'early', 'coyote', 'stood', 'wind', 'spin', 'dip']
const FLAGS = ['ground', 'rising', 'upHeld', 'dashHeld', 'plateHeld']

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
export const round = (o) => ({ mx: h(o.mx), my: h(o.my), ax: h(o.ax), ay: h(o.ay), up: !!o.up, fire: !!o.fire, dash: !!o.dash, plate: !!o.plate, take: !!o.take, assist: h(o.assist) })

export function packThumbs(seen, list, n = 0) {
  const w = pen(256); w.u8(THUMBS); w.u8(n); w.u32(seen); w.u32(list.at(-1).seq); w.u8(list.length)
  for (const { input: o } of list) { w.i8(o.mx * 100); w.i8(o.my * 100); w.i8(o.ax * 100); w.i8(o.ay * 100); w.u8(o.fire | o.dash << 1 | o.plate << 2 | o.take << 3 | o.up << 4); w.u8(o.assist * 100) }
  return w.done()
}
export function readThumbs(buffer) {
  const r = eye(buffer); r.u8(); const go = r.u8(), seen = r.u32(), last = r.u32(), n = r.u8(), list = []
  for (let i = 0; i < n; i++) { const o = { mx: r.i8() / 100, my: r.i8() / 100, ax: r.i8() / 100, ay: r.i8() / 100 }, b = r.u8(); list.push({ seq: last - n + 1 + i, input: round({ ...o, fire: b & 1, dash: b & 2, plate: b & 4, take: b & 8, up: b & 16, assist: r.u8() / 100 }) }) }
  return { n: go, seen, list }
}

const small = (k, v) => typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * (Math.abs(v) < 7 ? 100 : 1)) / (Math.abs(v) < 7 ? 100 : 1) : v
export function packPicture(world, who, ack, batches, n = 0) {
  const w = pen(), f = world.fighters, seat = (id) => { const i = f.findIndex((p) => p.id === id); return i < 0 ? NONE : i }
  w.u8(PICTURE); w.u8(n); w.u32(world.tick); w.u32(ack); w.u8(PHASES.indexOf(world.phase)); w.f32(world.clock); w.f32(world.time); w.f32(world.melt); w.u8(world.surge); w.f32(Math.max(0, world.rising)); w.u8(seat(world.crown)); w.u8(f.length)
  for (const p of f) {
    w.i16(p.x * P); w.i16(p.y * P); w.i16(p.vx * V); w.i16(p.vy * V); w.i16(p.aim * A); w.u8(p.ground | p.jet << 1 | (p.dash > 0) << 2 | (p.face > 0) << 3 | p.out << 4 | p.spare << 5 | !!p.earned << 7)
    w.u8(p.fuel * 250); w.u8(Math.ceil(p.hp)); w.u8(p.hurt * 25); w.u8(p.dead * 100); w.u8(p.safe * 100); w.u8(GUN_IDS.indexOf(p.gun)); w.u16(p.ammo === Infinity ? 65535 : p.ammo); w.u8(p.plates); w.u8(p.dashes); w.u8(p.wind * 200); w.u8(p.spin * 250)
    w.u8(p.parts.length); for (const q of p.parts) w.u8(PART_IDS.indexOf(q))
    w.u8(p.kos); w.u8(p.falls); w.u8(p.streak); w.u8(p.place); w.u8(p.dips); w.u16(p.dodges); w.u16(p.dealt); w.u8(seat(p.lastBy)); w.u8(seat(p.nemesis))
  }
  const own = f.find((p) => p.id === who); for (const k of OWN) w.f32(own[k]); w.u8(FLAGS.reduce((b, k, i) => b | !!own[k] << i, 0))
  const shots = world.shots.slice(-250); w.u8(shots.length)
  for (const s of shots) { w.u16(s.id & 65535); w.u8(KINDS.indexOf(s.kind)); w.u8(seat(s.by)); w.i16(s.x * P); w.i16(s.y * P); w.i16(s.vx * V); w.i16(s.vy * V); w.u8(s.age * 100); w.u8(s.radius * 8) }
  w.u8(world.plates.length); for (const p of world.plates) { w.u16(p.id & 65535); w.u8(seat(p.by)); w.i16(p.x * P); w.i16(p.y * P); w.u8(p.h > p.w); w.u8(p.w); w.u8(p.h); w.u8(p.hp); w.u8(p.full); w.u8(p.age * 25) }
  const items = world.items.slice(-120); w.u8(items.length); for (const i of items) { w.u16(i.id & 65535); w.u8(ITEMS.indexOf(i.kind)); w.u8(TYPES.indexOf(i.type)); w.u16(i.ammo); w.i16(i.x * P); w.i16(i.y * P); w.u8(Math.min(25, i.life) * 10); w.u8(!!i.still | !!i.chute << 1) }
  w.u8(world.crates.length); for (const c of world.crates) { w.u16(c.id & 65535); w.i16(c.x * P); w.i16(c.y * P); w.u8(!!c.chute) }
  const offers = world.offers.filter((o) => !o.wait).slice(0, 20); w.u8(offers.length); for (const o of offers) { w.u16(o.id & 65535); w.u8(seat(o.to)); w.u8(PART_IDS.indexOf(o.parts[0])); w.u8(PART_IDS.indexOf(o.parts[1])); w.u8(o.age * 25); w.u8(o.set); w.u8(o.arm * 100); w.i16(o.ax * P); w.i16(o.ay * P); w.i8(o.lx); w.i8(o.rx) }
  // Oldest events first and only as many as fit; the rest go with the next picture.
  const words = []; let size = 0; for (const b of batches) { const s = JSON.stringify(b, small); if (words.length && size + s.length > 7000) break; words.push(s); size += s.length }
  w.text(words.length ? `[${words}]` : '')
  return w.done()
}
export function readPicture(buffer, ids) {
  const r = eye(buffer), id = (i) => ids[i] ?? null, must = (list, i) => { if (list[i] === undefined) throw new RangeError('unknown'); return list[i] }; r.u8()
  const s = { n: r.u8(), tick: r.u32(), ack: r.u32(), phase: must(PHASES, r.u8()), clock: r.f32(), time: r.f32(), melt: r.f32(), surge: r.u8(), rising: r.f32(), crown: id(r.u8()), fighters: [], shots: [], plates: [], items: [], crates: [], offers: [] }
  for (let n = r.u8(), i = 0; i < n; i++) {
    const p = { id: id(i), x: r.i16() / P, y: r.i16() / P, vx: r.i16() / V, vy: r.i16() / V, aim: r.i16() / A }, b = r.u8()
    Object.assign(p, { ground: !!(b & 1), jet: !!(b & 2), dash: b & 4 ? 0.1 : 0, face: b & 8 ? 1 : -1, out: !!(b & 16), spare: b >> 5 & 3, earned: !!(b & 128), fuel: r.u8() / 250, hp: r.u8(), hurt: r.u8() / 25, dead: r.u8() / 100, safe: r.u8() / 100, gun: must(GUN_IDS, r.u8()), ammo: r.u16() })
    if (p.ammo === 65535) p.ammo = Infinity
    Object.assign(p, { plates: r.u8(), dashes: r.u8(), wind: r.u8() / 200, spin: r.u8() / 250, parts: [] })
    for (let k = r.u8(); k > 0; k--) p.parts.push(must(PART_IDS, r.u8())); wear(p)
    Object.assign(p, { kos: r.u8(), falls: r.u8(), streak: r.u8(), place: r.u8(), dips: r.u8(), dodges: r.u16(), dealt: r.u16(), lastBy: id(r.u8()), nemesis: id(r.u8()) })
    s.fighters.push(p)
  }
  s.own = {}; for (const k of OWN) s.own[k] = r.f32(); const b = r.u8(); FLAGS.forEach((k, i) => { s.own[k] = !!(b & 1 << i) })
  for (let n = r.u8(); n > 0; n--) s.shots.push({ id: r.u16(), kind: must(KINDS, r.u8()), by: id(r.u8()), x: r.i16() / P, y: r.i16() / P, vx: r.i16() / V, vy: r.i16() / V, age: r.u8() / 100, radius: r.u8() / 8 })
  for (let n = r.u8(); n > 0; n--) { const q = { id: r.u16(), by: id(r.u8()), x: r.i16() / P, y: r.i16() / P }; r.u8(); Object.assign(q, { w: r.u8(), h: r.u8(), hp: r.u8(), full: r.u8() || 1, age: r.u8() / 25 }); s.plates.push(q) }
  for (let n = r.u8(); n > 0; n--) { const q = { id: r.u16(), kind: must(ITEMS, r.u8()), type: must(TYPES, r.u8()), ammo: r.u16(), x: r.i16() / P, y: r.i16() / P, life: r.u8() / 10 }, f = r.u8(); q.still = !!(f & 1); q.chute = !!(f & 2); s.items.push(q) }
  for (let n = r.u8(); n > 0; n--) s.crates.push({ id: r.u16(), x: r.i16() / P, y: r.i16() / P, chute: !!r.u8(), hp: 1 })
  for (let n = r.u8(); n > 0; n--) s.offers.push({ id: r.u16(), to: id(r.u8()), parts: [must(PART_IDS, r.u8()), must(PART_IDS, r.u8())], age: r.u8() / 25, set: !!r.u8(), arm: r.u8() / 100, ax: r.i16() / P, ay: r.i16() / P, lx: r.i8(), rx: r.i8() })
  const words = r.text(); s.batches = words ? JSON.parse(words) : []
  return s
}
