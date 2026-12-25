import { createScene } from '../../src/render/scene.mjs'
import { createWorld, step } from '../../src/sim/world.mjs'
import { createMinds, think, RIVALS } from '../../src/sim/bots.mjs'
// A test page: run a match to a chosen moment and hold that picture.
document.body.style.cssText = 'margin:0;background:#1a2c3a;overflow:hidden'
const c = document.body.appendChild(document.createElement('canvas')); c.style.cssText = 'width:100vw;height:100vh;display:block'
const t0 = performance.now(), scene = createScene(c); window.paintMs = performance.now() - t0
const ids = Object.keys(RIVALS)
window.play = (seconds, seed = 3, watch = 'a', aim = false) => {
  const players = ids.map((id, i) => ({ id: 'abcdef'[i], name: RIVALS[id].name || id, team: i, bot: id, look: i }))
  const w = createWorld({ map: 'glasshouse', seed, players }), minds = createMinds(w, 'fair', seed)
  scene.reset(w, watch)
  for (let i = 0; i < seconds * 60; i++) { scene.before(w); step(w, think(w, minds, 1 / 60)); scene.after(w); if (i > seconds * 60 - 90) scene.draw(w, 1, 1 / 60, { aim }) }
  window.world = w; window.goOn = (n) => { for (let i = 0; i < n; i++) { scene.before(w); step(w, think(w, minds, 1 / 60)); scene.after(w); scene.draw(w, 1, 1 / 60, { aim }) } return true }
  return { left: w.left, used: scene.atlas.used(), stats: scene.stats }
}
window.scene = scene
