// What this phone remembers. If storage is blocked the game still plays; it just forgets.
const KEY = 'tin-riot-1'
const fresh = () => ({ name: '', look: 0, sound: true, music: true, calm: false, upright: false, buzz: true, minutes: 3, reach: 1, aimReach: 1, help: 2, auto: true, size: 1, lefty: false, dash: null, bomb: null, heat: 1, bestHeat: 1, matches: 0, wins: 0, rivals: {}, taught: false })
let data = fresh()
try { data = { ...data, ...JSON.parse(localStorage.getItem(KEY) || '{}') } } catch {}
export const saved = data
export const save = (more = {}) => { Object.assign(data, more); try { localStorage.setItem(KEY, JSON.stringify(data)) } catch {} }
export const HEAT = 10, LENGTHS = [2, 3, 5]
export const minutes = () => LENGTHS.includes(data.minutes) ? data.minutes : 3
// Writes down a finished match and says what changed.
export function record(d, { place, of, beat = {}, lost = {}, easy = false }) {
  const before = d.heat, won = place === 1
  d.matches++; if (won) d.wins++
  d.heat = won ? Math.min(HEAT, d.heat + (easy ? 2 : 1)) : place > Math.ceil(of / 2) ? Math.max(1, d.heat - 1) : d.heat
  d.bestHeat = Math.max(d.bestHeat, d.heat)
  for (const id of new Set([...Object.keys(beat), ...Object.keys(lost)])) { const r = (d.rivals[id] ||= [0, 0]); r[0] += beat[id] || 0; r[1] += lost[id] || 0 }
  return { won, heat: d.heat, change: d.heat - before }
}
