import fs from 'node:fs'
import { build } from 'esbuild'
const dir = 'release/orca-mcp'
fs.mkdirSync(dir, { recursive: true })
const { metafile } = await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  banner: {
    js: "import { createRequire as orcaCreateRequire } from 'node:module'; const require = orcaCreateRequire(import.meta.url);",
  },
  outfile: dir + '/main.mjs',
  metafile: true,
})
for (const name of ['orca-plugin.json', 'README.md', 'LICENSE'])
  if (fs.existsSync(name)) fs.copyFileSync(name, dir + '/' + name)
fs.mkdirSync(dir + '/images', { recursive: true })
fs.copyFileSync('images/cover.jpg', dir + '/images/cover.jpg')
let notices = ''
for (const path of new Set(
  Object.keys(metafile.inputs)
    .map((s) => s.match(/^.*node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0])
    .filter(Boolean),
)) {
  const { name, license, version } = JSON.parse(fs.readFileSync(path + '/package.json'))
  notices += name + ' ' + version + ' ' + license + '\n'
  for (const file of fs.readdirSync(path).filter((n) => /^(licen[sc]e|notice)(\.|$)/i.test(n)))
    notices += fs.readFileSync(path + '/' + file, 'utf8') + '\n'
}
fs.writeFileSync(dir + '/THIRD_PARTY.txt', notices.trimEnd() + '\n')
fs.copyFileSync('tests/worker.mjs', dir + '/worker.test.mjs')
await build({
  entryPoints: ['src/panel.tsx'],
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
  jsx: 'automatic',
  jsxImportSource: 'orca',
  external: ['orca', 'orca/*'],
  outfile: dir + '/panel.mjs',
})
fs.copyFileSync('tests/panel.check.mjs', dir + '/panel.check.mjs')

// Orca installs Git repositories as-is and reads the manifest at the root.
for (const file of ['main.mjs', 'panel.mjs', 'THIRD_PARTY.txt', 'panel.check.mjs', 'worker.test.mjs'])
  fs.copyFileSync(dir + '/' + file, file)
