// Opens a browser for checks with every route to the speakers closed.
import { createRequire } from 'node:module'
import { readdirSync, existsSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
const require = createRequire(import.meta.url)
function find() {
  try { return require('playwright') } catch {}
  const root = join(homedir(), '.npm', '_npx')
  for (const d of existsSync(root) ? readdirSync(root) : []) { const p = join(root, d, 'node_modules', 'playwright'); if (existsSync(p)) return require(p) }
  throw new Error('These checks need Playwright: npx playwright install chromium webkit')
}
// Playwright asks for one exact browser build. If that one is missing, use the newest build that is here.
function program(kit, engine) {
  const wanted = kit[engine].executablePath()
  if (existsSync(wanted) && engine !== 'chromium') return wanted
  const [, root, rest] = wanted.match(/^(.*\/)\w+-\d+\/(.*)$/)
  const name = engine === 'chromium' ? 'chromium_headless_shell' : engine
  const inside = engine === 'chromium' ? 'chrome-headless-shell-mac-arm64/chrome-headless-shell' : rest
  const here = readdirSync(root).filter((d) => d.startsWith(name + '-') && existsSync(join(root, d, inside))).sort((a, b) => b.split('-').pop() - a.split('-').pop())
  return here.length ? join(root, here[0], inside) : wanted
}
const hush = () => {
  window.keptSilent = 0
  const real = AudioNode.prototype.connect
  AudioNode.prototype.connect = function (to, ...rest) {
    if (to instanceof AudioDestinationNode && !(this.context instanceof OfflineAudioContext)) { window.keptSilent++; return to }
    return real.call(this, to, ...rest)
  }
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () { this.muted = true; return play.call(this) }
}
export async function launch(engine = 'chromium', args = []) {
  const all = find(), kit = all[engine], executablePath = program(all, engine)
  const browser = await kit.launch(engine === 'chromium' ? { executablePath, args: ['--mute-audio', '--enable-unsafe-swiftshader', ...args] } : { executablePath })
  const open = browser.newContext.bind(browser)
  browser.newContext = async (o) => { const c = await open(o); await c.addInitScript(hush); return c }
  return browser
}
