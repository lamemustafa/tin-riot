// Draws moments of a bot match into PNG files, without a browser. The page's own menus and buttons are not in them.
// Needs one extra package that the game itself does not use: npm i --no-save @napi-rs/canvas
// node tools/pictures.mjs seed=5 heat=5 size=844x390 dots=2 at=6,22,40 [strip=0.2x8] [crews] [who=a] [parts=twin,saws] [gun=needle] [out=shots]
import { createRequire } from 'node:module'
import { mkdirSync, writeFileSync } from 'node:fs'
const arg = Object.fromEntries(process.argv.slice(2).map((a) => { const [k, v] = a.split('='); return [k, v ?? true] }))
const from = createRequire(arg.lib ? `${arg.lib}/` : import.meta.url), { createCanvas, GlobalFonts } = from('@napi-rs/canvas')
GlobalFonts.registerFromPath('public/lilita-one.woff2', 'Lilita')
const art = await import('../src/render/art.mjs'); art.setCanvas(createCanvas)
const { createScene } = await import('../src/render/scene.mjs'), S = await import('../src/sim/world.mjs'), B = await import('../src/sim/bots.mjs'), { lineup } = await import('../src/game/lineup.mjs')
const seed = +(arg.seed || 5), dots = +(arg.dots || 2), [W, H] = (arg.size || '844x390').split('x').map((v) => v * dots), crews = !!arg.crews, out = arg.out || 'shots'; mkdirSync(out, { recursive: true })
const w = S.createWorld({ seed, crews, players: lineup([], { crews }) }), minds = B.createMinds(w, +(arg.heat || 5), seed), who = arg.who || 'a'
if (arg.parts || arg.gun) for (const f of w.fighters) { if (arg.parts && f.id === who) { f.parts = arg.parts.split(','); S.wear(f) } if (arg.gun && f.id === who) { f.gun = arg.gun; f.ammo = 999 } }
const view = createCanvas(W, H), scene = createScene(view); scene.reset(w, who)
const want = String(arg.at || '6,22,40').split(',').map(Number), [gap, many] = arg.strip ? arg.strip.split('x').map(Number) : [0, 1]
let sheet = null, taken = 0, next = 0, ms = 0, n = 0
const name = (t) => `${out}/${arg.name || 's' + seed}-${t}.png`
while (want.length && w.phase !== 'over') {
  scene.before(w); S.step(w, B.think(w, minds, 1 / 60)); scene.after(w, w.events)
  const f = S.fighter(w, who), watch = f.out ? w.fighters.find(S.up)?.id : who
  if (w.tick % 2 === 0) { const a = performance.now(); scene.draw(w, 1, 1 / 30, { aim: true, watch }); ms += performance.now() - a; n++ }
  if (w.phase !== 'play' || w.time < want[0] + next) continue
  if (!arg.strip) { writeFileSync(name(want.shift()), view.toBuffer('image/png')); continue }
  if (!sheet) { sheet = createCanvas(W, H / 2 * Math.ceil(many / 2)); taken = 0 }
  sheet.getContext('2d').drawImage(view, taken % 2 * W / 2, Math.floor(taken / 2) * H / 2, W / 2, H / 2); taken++; next += gap
  if (taken === many) { writeFileSync(name(want.shift()), sheet.toBuffer('image/png')); sheet = null; next = 0 }
}
console.log(`${out}/  ${(ms / n).toFixed(1)} ms a picture here, without a graphics chip`, scene.counts)
