import { GUNS, PARTS } from '../sim/config.mjs'
import { fighter, foes } from '../sim/world.mjs'
export const RANK = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th')
const HOW = { melt: 'the melt', saws: 'a saw belt', ram: 'a ram plate', stamp: 'bed springs', vent: 'a hot vent', fuse: 'a short fuse', plate: 'a plate', wire: 'a loose wire', bird: 'a tin bird' }
export const withWhat = (gun) => HOW[gun] || (GUNS[gun] ? `the ${GUNS[gun].name}` : 'a hard knock')

// Keeps count of what one player did, from the events alone.
export function createTally(me) {
  const m = { kos: 0, air: 0, bath: 0, dodges: 0, bolts: 0, twice: 0, dips: 0, blocks: 0, payback: 0, roof: 0, crowns: 0, best: null, guns: {}, found: [], forms: [], end: null }
  let last = -99, blow = { n: 0, at: -9 }
  return {
    m,
    events(w, list) {
      const f = fighter(w, me); if (!f) return
      if (f.y < -8 * 232 && !f.out && w.phase === 'play') m.roof = 1
      for (const e of list) {
        if (e.k === 'beat' && e.by === me && e.id !== me) { m.kos++; m.guns[e.gun] = (m.guns[e.gun] || 0) + 1; if (!f.ground) m.air++; if (e.gun === 'melt') m.bath++; if (e.revenge) m.payback++; if (w.time - last < 6) m.twice = 1; last = w.time }
        if (e.k === 'beat' && e.id === me) m.end = { by: e.by, gun: e.gun }
        if (e.k === 'bolt' && e.id === me) { m.bolts++; if (!m.found.includes(e.part)) m.found.push(e.part); if (e.form && !m.forms.includes(e.part)) m.forms.push(e.part) }
        if (e.k === 'hit' && e.by === me && e.id !== me) { blow = blow.id === e.id && blow.gun === e.gun && w.time - blow.at < 0.1 ? { ...blow, n: blow.n + e.n } : { id: e.id, gun: e.gun, n: e.n, at: w.time }; if (blow.n > (m.best?.n || 0)) m.best = { n: blow.n, text: `Best hit: ${Math.round(blow.n)} on ${fighter(w, e.id).name} with ${withWhat(e.gun)}` } }
        if (e.k === 'crown' && e.id === me) m.crowns++
        if (e.k === 'dip' && e.id === me) m.dips++
        if (e.k === 'dodge' && e.id === me) m.dodges = f.dodges
        if (e.k === 'clang' && w.plates.some((p) => p.by === me && Math.abs(p.x + p.w / 2 - e.x) < p.w / 2 + 14 && Math.abs(p.y + p.h / 2 - e.y) < p.h / 2 + 14)) m.blocks++
      }
    },
    result(w) {
      const f = fighter(w, me), crews = w.crews, over = w.phase === 'over', winners = w.fighters.filter((q) => !q.out), won = over && winners.some((q) => q.team === f.team)
      const place = won ? 1 : crews ? 1 + new Set(w.fighters.filter((q) => foes(q, f) && !q.out).map((q) => q.team)).size : Math.max(f.place || 2, 2), of = crews ? 3 : w.fighters.length
      const by = m.end?.by && fighter(w, m.end.by)
      return { ...m, won, place, of, crews, parts: [...f.parts], look: f.look, gun: f.gun, color: f.color, end: won ? '' : by ? `${by.name} got you with ${withWhat(m.end.gun)}` : m.end ? 'The melt got you' : '', names: Object.keys(PARTS).length }
    },
  }
}
