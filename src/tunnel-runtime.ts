import { spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { unzipSync } from 'fflate'
import hashes from './tunnel-hashes.json'
import type { TunnelStatus } from './panel-contract'

const version = 'v0.0.23'
const target =
  (process.platform === 'win32' ? 'windows' : process.platform) +
  '-' +
  (process.arch === 'x64' ? 'amd64' : process.arch)
const exe = 'tunnel-client-runtime' + (process.platform === 'win32' ? '.exe' : '')
const digest = hashes[target as keyof typeof hashes]
const verified = (data: Uint8Array) => createHash('sha256').update(data).digest('hex') === digest
export function extract(data: Uint8Array) {
  if (!verified(data)) throw Error('Invalid release digest')
  const output = unzipSync(data, { filter: (f) => f.name === exe })[exe]
  if (!output) throw Error('Missing runtime')
  return output
}
async function binary(signal: AbortSignal) {
  if (!digest) throw Error('Unsupported platform')
  const dir = join(homedir(), '.cache', 'orca-mcp')
  const file = 'tunnel-client-runtime-' + version + '-' + target + '.zip'
  const cache = join(dir, file)
  const cached = await readFile(cache).catch(() => undefined)
  if (cached && verified(cached)) return extract(cached)
  const r = await fetch('https://github.com/openai/tunnel-client/releases/download/' + version + '/' + file, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(120000)]),
  })
  if (!r.ok || !r.body) throw Error('Download failed')
  const chunks: Uint8Array[] = []
  let n = 0
  for await (const part of r.body) {
    n += part.length
    if (n > 64 * 1024 * 1024) throw Error('Unexpected archive')
    chunks.push(part)
  }
  const data = Buffer.concat(chunks)
  const result = extract(data)
  await mkdir(dir, { recursive: true, mode: 0o700 })
  const temp = cache + '.' + randomUUID()
  await writeFile(temp, data, { flag: 'wx', mode: 0o600 })
  await rename(temp, cache)
  return result
}

export type Launch = { oauth?: boolean; id: string; runtimeKey: string; token: string; port: number }
export function environment(
  { id, runtimeKey, token, port, oauth }: Launch,
  health: string,
): NodeJS.ProcessEnv {
  return {
    SystemRoot: process.env.SystemRoot,
    TEMP: tmpdir(),
    TMP: tmpdir(),
    CONTROL_PLANE_API_KEY: runtimeKey,
    CONTROL_PLANE_TUNNEL_ID: id,
    MCP_SERVER_URL: 'http://127.0.0.1:' + port + '/mcp',
    ...(oauth
      ? {
          MCP_OAUTH_DISCOVERY: 'auto',
          // The OAuth shim needs access to Orca's loopback HTTP registration and token endpoints.
          HARPOON_ALLOW_PLAINTEXT_HTTP: 'true',
        }
      : {
          MCP_OAUTH_DISCOVERY: 'disabled',
          MCP_EXTRA_HEADERS: 'Authorization: env:ORCA_TUNNEL_AUTH',
          ORCA_TUNNEL_AUTH: 'Bearer ' + token,
        }),
    HEALTH_LISTEN_ADDR: '127.0.0.1:0',
    HEALTH_URL_FILE: health,
    ADMIN_UI_ENABLED: 'false',
  }
}
export class TunnelDenied extends Error {}
export function healthState(value: unknown, oauth = false) {
  const data = value as {
    ready?: boolean
    components?: Record<
      string,
      {
        status?: string
        details?: {
          discovery_complete?: boolean
          target_count?: number
          http_status?: number
          last_success?: string
          startup_probe?: { state: string }
        }
      }
    >
  }
  const remote = data?.components?.['control-plane']
  if ([401, 403, 404].includes(remote?.details?.http_status ?? 0)) throw new TunnelDenied()
  return !!(
    data?.ready &&
    remote?.status === 'ok' &&
    remote.details?.last_success &&
    (oauth
      ? data.components?.oauth?.details?.discovery_complete &&
        (data.components.harpoon?.details?.target_count ?? 0) > 0 &&
        data.components?.mcp?.details?.startup_probe?.state === 'auth_required'
      : data.components?.mcp?.details?.startup_probe?.state === 'succeeded')
  )
}
export async function runRuntime(
  input: Launch,
  signal: AbortSignal,
  status: (s: TunnelStatus['status']) => void,
) {
  const data = await binary(signal)
  signal.throwIfAborted()
  const dir = await mkdtemp(join(tmpdir(), 'orca-mcp-'))
  try {
    const path = join(dir, exe),
      health = join(dir, 'health')
    await writeFile(path, data, { mode: 0o700, flag: 'wx' })
    signal.throwIfAborted()
    status('starting')
    const child = spawn(path, ['run'], {
      env: environment(input, health),
      cwd: dir,
      windowsHide: true,
      stdio: 'ignore',
    })
    const ended = new AbortController()
    const closed = new Promise<void>((resolve) =>
      child.once('close', () => {
        ended.abort()
        resolve()
      }),
    )
    child.on('error', () => ended.abort())
    const stop = AbortSignal.any([signal, ended.signal])
    try {
      let last = Date.now()
      while (!stop.aborted) {
        const url = await readFile(health, 'utf8')
          .then((v) => v.trim())
          .catch(() => '')
        const ready =
          /^http:\/\/127\.0\.0\.1:\d{1,5}$/.test(url) &&
          healthState(
            await fetch(url + '/health?details=true', {
              signal: AbortSignal.any([stop, AbortSignal.timeout(1500)]),
              redirect: 'error',
            })
              .then((r) => r.json())
              .catch(() => null),
            input.oauth,
          )
        if (ready) last = Date.now()
        if (Date.now() - last > 90000) throw Error('Not ready')
        status(ready ? 'ready' : 'starting')
        await delay(ready ? 5000 : 1000, undefined, { signal: stop })
      }
      throw Error('Runtime ended')
    } finally {
      if (!ended.signal.aborted) child.kill()
      const kill = setTimeout(() => child.kill('SIGKILL'), 2000)
      await closed
      clearTimeout(kill)
    }
  } finally {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 })
  }
}
