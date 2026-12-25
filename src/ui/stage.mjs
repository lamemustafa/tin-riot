// The game is played sideways. On a phone held upright the whole stage is turned a quarter, so the picture says "turn me".
// Where the phone lets us, begin() also asks it to stay sideways; the stage then stands straight by itself.
export function createStage(root, { upright = () => false } = {}) {
  const touch = matchMedia('(pointer: coarse)').matches; let turned = false, typing = false, w = 0, h = 0
  function fit() {
    const W = innerWidth, H = innerHeight, turn = touch && !typing && !upright() && H > W
    if (turn === turned && W === w && H === h) return
    turned = turn; w = W; h = H; root.classList.toggle('turned', turn)
    root.style.cssText = turn ? `width:${H}px;height:${W}px;transform:translate(${W}px,0) rotate(90deg)` : ''
  }
  for (const [on, k] of [[window, 'resize'], [window, 'orientationchange'], [document, 'fullscreenchange']]) on.addEventListener(k, () => { fit(); setTimeout(fit, 250) })
  // The keyboard always comes up the way the phone is held, so the page stands up while a name is typed.
  root.addEventListener('focusin', (e) => { if (e.target.matches('.name input')) { typing = true; fit() } })
  root.addEventListener('focusout', () => { typing = false; setTimeout(fit, 60) })
  fit()
  return {
    fit, get turned() { return turned },
    // A place on the glass, as a place on the stage
    at: (e) => turned ? [e.clientY, w - e.clientX] : [e.clientX, e.clientY],
    // Asks for the whole screen, sideways. Phones that refuse keep the turned stage.
    async fill() {
      if (!touch) return
      try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }) } catch {}
      try { if (upright()) screen.orientation?.unlock?.(); else if (document.fullscreenElement) await screen.orientation?.lock?.('landscape') } catch {}
      fit()
    },
  }
}
