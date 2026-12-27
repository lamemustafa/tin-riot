import { FORMS, PARTS, TWIST_IDS } from '../sim/config.mjs'
// What this phone remembers. If storage is blocked the game still plays; it just forgets.
const KEY = 'tin-riot-2'
const fresh = () => ({ name: '', look: 0, paint: 0, mode: 'riot', sound: true, music: true, calm: false, upright: false, buzz: true, reach: 1, size: 1, lefty: false, dash: null, plate: null, heat: 1, bestHeat: 1, matches: 0, wins: 0, streak: 0, bestStreak: 0, kos: 0, found: [], dares: [], done: 0, daily: null, taught: 0, dry: 0, heatCrews: 1, forms: [], badges: Array(10).fill(0), days: 0 })
let data = fresh()
// A save can be damaged or come from another version. Each field is kept only if it makes sense.
const LIMIT = { look: [0, 9], paint: [0, 7], reach: [0, 2], size: [0, 2], heat: [1, 10], bestHeat: [1, 10], heatCrews: [1, 10] }
export function mend(raw) {
  const d = fresh(); if (!raw || typeof raw !== 'object') return d
  for (const k of Object.keys(d)) {
    const v = raw[k], [lo, hi] = LIMIT[k] || [0, 1e9]
    if (typeof d[k] === 'boolean') { if (typeof v === 'boolean') d[k] = v } else if (typeof d[k] === 'number') { if (Number.isInteger(v) && v >= lo && v <= hi) d[k] = v }
  }
  if (typeof raw.name === 'string') d.name = raw.name.slice(0, 10)
  if (['riot', 'crews', 'daily'].includes(raw.mode)) d.mode = raw.mode
  for (const k of ['dash', 'plate']) if (Array.isArray(raw[k]) && raw[k].length === 2 && raw[k].every(Number.isFinite)) d[k] = raw[k]
  for (const k of ['found', 'dares', 'forms']) if (Array.isArray(raw[k])) d[k] = [...new Set(raw[k].filter((x) => typeof x === 'string'))]
  d.found = d.found.filter((p) => Object.hasOwn(PARTS, p)); d.forms = d.forms.filter((p) => Object.hasOwn(FORMS, p))
  if (Array.isArray(raw.badges)) d.badges = d.badges.map((_, i) => (raw.badges[i] | 0) & 7)
  const t = raw.daily; if (t && typeof t.day === 'string' && Number.isInteger(t.place) && Number.isInteger(t.kos)) d.daily = { day: t.day, place: t.place, kos: t.kos, tries: t.tries | 0 }
  return d
}
try {
  data = mend(JSON.parse(localStorage.getItem(KEY) || '{}'))
  if (!localStorage.getItem(KEY)) { // the first version of the game: keep the name and how the hands like it
    const old = JSON.parse(localStorage.getItem('tin-riot-1') || 'null'); if (old) for (const k of ['name', 'sound', 'music', 'calm', 'upright', 'buzz', 'reach', 'size', 'lefty']) if (typeof old[k] === typeof data[k]) data[k] = old[k]
  }
} catch {}
export const saved = data
export const save = (more = {}) => { Object.assign(data, more); try { localStorage.setItem(KEY, JSON.stringify(data)) } catch {} }
export const HEAT = 10
// Colours to paint a robot. Each one asks for a number of finished dares.
export const PAINTS = [{ name: 'Own colour', color: null, at: 0 }, { name: 'Mint', color: '#4fe0b0', at: 2 }, { name: 'Coal', color: '#4a4668', at: 4 }, { name: 'Candy', color: '#ff8ad0', at: 7 }, { name: 'Ice', color: '#a8e4ff', at: 10 }, { name: 'Lime', color: '#b4e63c', at: 14 }, { name: 'Bone', color: '#f3ead2', at: 18 }, { name: 'Gold', color: '#ffc21f', at: 24 }]

// Small things to try. `count(m)` is how far one match got; m comes from the tally.
export const DARES = {
  three: { text: 'Beat 3 robots in one match', goal: 3, count: (m) => m.kos },
  six: { text: 'Beat 6 robots in one match', goal: 6, count: (m) => m.kos },
  roof: { text: 'Stand on the last roof', goal: 1, count: (m) => m.roof },
  win: { text: 'Win a match', goal: 1, count: (m) => +m.won },
  top3: { text: 'Beat 2 robots and finish in the first three', goal: 1, count: (m) => +(m.place <= 3 && m.kos >= 2) },
  crown: { text: 'Take the crown', goal: 1, count: (m) => m.crowns },
  form: { text: 'Stack one part until it changes', goal: 1, count: (m) => m.forms.length },
  air: { text: 'Beat 2 robots while you fly', goal: 2, count: (m) => m.air },
  bath: { text: 'Knock a robot into the melt', goal: 1, count: (m) => m.bath },
  dodge: { text: 'Dash through 5 shots', goal: 5, count: (m) => m.dodges },
  parts: { text: 'Bolt on 6 parts in one match', goal: 6, count: (m) => m.bolts },
  twice: { text: 'Beat 2 robots within 6 seconds', goal: 1, count: (m) => m.twice },
  dry: { text: 'Beat 3 robots and never touch the melt', goal: 1, count: (m) => +(m.kos >= 3 && !m.dips) },
  block: { text: 'Stop 3 shots with your plates', goal: 3, count: (m) => m.blocks },
  splitter: { text: 'Beat 2 robots with a Splitter', goal: 2, count: (m) => m.guns.splitter || 0 },
  needle: { text: 'Beat 2 robots with a Needle', goal: 2, count: (m) => m.guns.needle || 0 },
  thumper: { text: 'Beat 2 robots with a Thumper', goal: 2, count: (m) => m.guns.thumper || 0 },
  ripper: { text: 'Beat 2 robots with a Ripper', goal: 2, count: (m) => m.guns.ripper || 0 },
  stitcher: { text: 'Beat 2 robots with a Stitcher', goal: 2, count: (m) => m.guns.stitcher || 0 },
  drumroll: { text: 'Beat 2 robots with a Drumroll', goal: 2, count: (m) => m.guns.drumroll || 0 },
  touch: { text: 'Beat a robot without firing: saws, ram, springs or vent', goal: 1, count: (m) => (m.guns.saws || 0) + (m.guns.ram || 0) + (m.guns.stamp || 0) + (m.guns.vent || 0) + (m.guns.fuse || 0) },
  payback: { text: 'Beat the robot that beat you', goal: 1, count: (m) => m.payback },
}
const EASY = ['three', 'parts', 'top3', 'roof']
export function deal(d, dice = Math.random) {
  d.dares = (Array.isArray(d.dares) ? d.dares : []).filter((k) => DARES[k])
  while (d.dares.length < 3) { const pool = (d.done < 3 ? EASY : Object.keys(DARES)).filter((k) => !d.dares.includes(k)); d.dares.push(pool[Math.floor(dice() * pool.length)]) }
  return d.dares
}
// Three badges for every robot: win with it, win with 6 beaten, win at level 8 or higher.
export const BADGES = ['Win a match', 'Win with 6 beaten', 'Win at level 8 or higher']
export const twistOf = (day) => TWIST_IDS[daySeed(day + 'twist') % TWIST_IDS.length]
export const before = (day) => { const [y, m, d] = day.split('-').map(Number); return today(new Date(y, m - 1, d - 1)) }
// Writes down a finished match and says what changed.
export function record(d, m, { daily = null } = {}) {
  const level = m.of < 4 ? 'heatCrews' : 'heat', was = d[level], done = d.done, forms = m.forms.filter((p) => !d.forms.includes(p)), earned = (m.won ? 1 : 0) | (m.won && m.kos >= 6 ? 2 : 0) | (m.won && was >= 8 && !daily ? 4 : 0), badges = BADGES.filter((_, i) => earned & ~(d.badges[m.look] || 0) & 1 << i), news = m.found.filter((p) => !d.found.includes(p))
  d.matches++; d.kos += m.kos; d.found.push(...news); d.forms.push(...forms); d.badges[m.look] = (d.badges[m.look] || 0) | earned
  if (m.won) { d.wins++; d.streak++; d.bestStreak = Math.max(d.bestStreak, d.streak) } else d.streak = 0
  if (!daily) { // up after a win, down after a bad end or four matches without a win
    d.dry = m.won ? 0 : d.dry + 1; const ease = m.of < 4 ? m.place === m.of && m.kos < 2 : m.place > Math.ceil(m.of * 0.7)
    if (m.won) d[level] = Math.min(HEAT, was + 1); else if (ease || d.dry >= 4) { d[level] = Math.max(1, was - 1); d.dry = 0 }
    d.bestHeat = Math.max(d.bestHeat, d[level])
  }
  else if (d.daily?.day !== daily) { d.days = d.daily?.day === before(daily) ? d.days + 1 : 1; d.daily = { day: daily, place: m.place, kos: m.kos, tries: 1 } } // the first try counts, the rest are practice
  else d.daily.tries++
  const dares = deal(d).map((k) => { const n = Math.min(DARES[k].goal, DARES[k].count(m)); return { id: k, text: DARES[k].text, n, goal: DARES[k].goal, ok: n >= DARES[k].goal } })
  d.done += dares.filter((x) => x.ok).length; d.dares = d.dares.filter((k) => !dares.find((x) => x.id === k)?.ok); deal(d)
  return { change: d[level] - was, level: d[level], news, forms, badges, dares, paint: PAINTS.find((p) => p.at > done && p.at <= d.done) || null }
}
export const today = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
export const daySeed = (day) => [...day].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 1
