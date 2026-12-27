// Bundles the game into docs/, which GitHub Pages serves.
import { build } from 'esbuild'
import { cpSync, readFileSync, readdirSync } from 'node:fs'
export const entries = ['src/main.mjs']
export const options = { bundle: true, format: 'esm', splitting: false, target: ['es2022', 'safari16'], minify: true, legalComments: 'eof', outdir: 'docs', entryNames: '[name]' }
if (process.argv[1]?.endsWith('build.mjs')) {
  if (process.argv.includes('--check')) {
    const r = await build({ ...options, entryPoints: entries, write: false })
    for (const f of r.outputFiles) if (readFileSync(f.path, 'utf8') !== f.text) { console.error('docs/ is behind src/. Run npm run build.'); process.exit(1) }
    for (const f of readdirSync('public', { recursive: true, withFileTypes: true })) if (f.isFile() && !readFileSync(`${f.parentPath}/${f.name}`).equals(readFileSync(`${f.parentPath.replace('public', 'docs')}/${f.name}`))) { console.error(`docs/ has an old copy of ${f.name}`); process.exit(1) }
    console.log('docs/ matches src/')
  } else { await build({ ...options, entryPoints: entries }); cpSync('public', 'docs', { recursive: true }); console.log('Built docs/') }
}
