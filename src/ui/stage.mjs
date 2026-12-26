import { createScreen, screenLight } from './screen.mjs'

// Use the glass actually left by browser bars and the keyboard. A phone held
// upright can still play sideways without OS orientation lock.
export function createStage(root, { upright = () => false } = {}) {
  const touch = matchMedia('(pointer: coarse)').matches
  let turned = false, typing = false, w = 0, h = 0, x = 0, y = 0, pending = 0
  function fit() {
    const viewport = window.visualViewport
    const W = Math.round(viewport?.width ?? innerWidth), H = Math.round(viewport?.height ?? innerHeight)
    const X = Math.round(viewport?.offsetLeft || 0), Y = Math.round(viewport?.offsetTop || 0)
    const turn = touch && !typing && !upright() && H > W
    if (!W || !H || (turn === turned && W === w && H === h && X === x && Y === y)) return
    if (w && (turned !== turn || (W > H) !== (w > h))) root.dispatchEvent(new Event('reorient'))
    turned = turn; w = W; h = H; x = X; y = Y
    root.classList.toggle('turned', turn)
    Object.assign(root.style, {
      left: x + 'px', top: y + 'px', width: (turn ? H : W) + 'px', height: (turn ? W : H) + 'px',
      transform: turn ? `translate(${W}px,0) rotate(90deg)` : '',
    })
    if (typing) document.activeElement?.scrollIntoView?.({ block: 'nearest' })
    root.dispatchEvent(new Event('refit'))
  }
  function queue() {
    if (!pending) pending = requestAnimationFrame(() => { pending = 0; fit() })
  }
  for (const event of ['resize', 'scroll']) window.visualViewport?.addEventListener(event, queue)
  window.addEventListener('resize', queue)
  window.addEventListener('orientationchange', () => { queue(); setTimeout(fit, 250) })
  window.addEventListener('pageshow', queue)
  root.addEventListener('focusin', (e) => { if (e.target.matches('.name input')) { typing = true; fit() } })
  root.addEventListener('focusout', () => { typing = false; setTimeout(fit, 60) })
  fit()
  return {
    fit, get turned() { return turned },
    at: (e) => turned ? [e.clientY - y, w - e.clientX + x] : [e.clientX - x, e.clientY - y],
    ...createScreen(fit, upright), light: screenLight(),
  }
}
