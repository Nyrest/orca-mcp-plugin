import { createHash } from 'node:crypto'
import { lstatSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { zipSync, unzipSync } from 'fflate'

const manifest = JSON.parse(readFileSync('orca-plugin.json', 'utf8'))
const version = JSON.parse(readFileSync('package.json', 'utf8')).version
if (version !== manifest.version || !/^\d+\.\d+\.\d+$/.test(version))
  throw Error('Release versions must match')
if (/^orca\b|\bofficial\s+orca\b/i.test(manifest.name.trim()))
  throw Error('The Orca community directory reserves this display name.')
if (!manifest.license && !lstatSync('LICENSE', { throwIfNoEntry: false })?.isFile())
  throw Error('The Orca community directory requires a license.')
const checksums = []
function archive(name, root, paths) {
  const files = {}
  function add(path) {
    const source = root + path
    const stat = lstatSync(source)
    if (stat.isDirectory()) {
      for (const child of readdirSync(source).sort()) add(path + '/' + child)
      return
    }
    if (
      !stat.isFile() ||
      (path !== 'LICENSE' &&
        !/\.(?:ts|tsx|mjs|json|md|jpg|txt|gitignore|gitattributes|prettierrc)$/.test(path))
    )
      throw Error('Unexpected release file: ' + path)
    files[name + '/' + path] = readFileSync(source)
  }
  paths.forEach(add)
  const bytes = zipSync(files, { level: 9, mtime: new Date(2000, 0, 1) })
  const extracted = unzipSync(bytes)
  for (const [path, original] of Object.entries(files))
    if (!original.equals(extracted[path])) throw Error('Archive mismatch: ' + path)
  const file = name + '-' + version + '.zip'
  writeFileSync('release/' + file, bytes)
  checksums.push(createHash('sha256').update(bytes).digest('hex') + '  ' + file)
  console.log(file, Object.keys(files).length, 'files')
}
archive('orca-mcp', 'release/orca-mcp/', [
  'orca-plugin.json',
  'main.mjs',
  'panel.mjs',
  'images/cover.jpg',
  'README.md',
  'LICENSE',
  'THIRD_PARTY.txt',
  'worker.test.mjs',
  'panel.check.mjs',
])
archive('orca-mcp-source', '', [
  'src',
  'tests',
  'types',
  'images/cover.jpg',
  'README.md',
  'LICENSE',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'build.mjs',
  'package.mjs',
  '.gitattributes',
  'orca-plugin.json',
  '.gitignore',
  '.prettierrc',
])
writeFileSync('release/SHA256SUMS', checksums.join('\n') + '\n')
