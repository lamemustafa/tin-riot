// Packs the game into one HTML file, for a private preview where only a single page can be shown. Friend play is left out there.
// node tools/onepage.mjs out.html
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { entries, options } from './build.mjs'
const out = process.argv[2] || '.dev/tin-riot.html', js = (await build({ ...options, entryPoints: entries, write: false })).outputFiles[0].text
const b64 = (f, type) => `data:${type};base64,${readFileSync(f).toString('base64')}`
const css = readFileSync('public/style.css', 'utf8').replace('url(lilita-one.woff2)', `url(${b64('public/lilita-one.woff2', 'font/woff2')})`)
const page = readFileSync('public/index.html', 'utf8')
  .replace('<!doctype html>', '<!DOCTYPE html>').replace(/<link rel="(manifest|preload)"[^>]*>\n/g, '').replace('href="icon.svg"', `href="${b64('public/icon.svg', 'image/svg+xml')}"`)
  .replace('<title>Tin Riot</title>', '<title>Tin Riot</title>\n<meta name="claude:search" content="Tin Riot, a side-view shooter for two thumbs. Ten household robots fight on a tower while molten tin rises, and the last one standing wins. You bolt on parts of the robots you beat. Dark purple workshop look, bright cartoon robots.">')
  .replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`)
  .replace('<script type="module" src="main.js"></script>', () => `<script>window.riotAlone = true</script>\n<script type="module">${js.replaceAll('</script', '<\\/script')}</script>`)
writeFileSync(out, page); console.log(out, Math.round(page.length / 1024), 'KB')
