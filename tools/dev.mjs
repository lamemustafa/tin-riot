import { context } from 'esbuild'
import { cpSync, mkdirSync } from 'node:fs'
import { entries, options } from './build.mjs'
mkdirSync('.dev', { recursive: true }); cpSync('public', '.dev', { recursive: true })
const c = await context({ ...options, entryPoints: [...entries, 'tools/pages/gallery.mjs'], outdir: '.dev', minify: false, sourcemap: 'inline' })
await c.watch()
const { port } = await c.serve({ servedir: '.dev', port: Number(process.env.PORT) || 4480, host: '127.0.0.1' })
console.log(`http://127.0.0.1:${port}`)
