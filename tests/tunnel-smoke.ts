// Optional offline integration test with a downloaded official runtime release ZIP.
// Run node --import tsx tests/tunnel-smoke.ts <path-to-platform-zip>
import { z } from 'zod'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { readFile, writeFile, rm, mkdtemp } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { setTimeout as pause } from 'node:timers/promises'
import { Auth, random } from '../src/auth'
import { config } from '../src/network'
import { listener } from '../src/server'
import { environment, extract, healthState, TunnelDenied } from '../src/tunnel-runtime'
import { strict as assert } from 'node:assert'
import type { Store } from '../src/types'

async function smoke(deny: boolean, oauth = false) {
  const image = extract(await readFile(process.argv[2]))
  const storage: Store = { get: async (k, d) => d, set: async () => {} }
  const settings = config({})
  const auth = new Auth(storage, storage, () => settings)
  await auth.init()
  auth.tunnel = { owner: random(), token: random() }
  const server = listener({
    auth,
    config: () => settings,
    adapters: () => [],
    tools: [
      {
        name: 'host_list',
        description: 'List hosts',
        scope: 'read',
        schema: z.strictObject({}),
        run: async () => ({ hosts: [] }),
      },
    ],
    signal: new AbortController().signal,
    events: { handle: async () => ({}) },
    audit: () => {},
  })
  const steps = ['server/discover', 'initialize', 'notifications/initialized', 'tools/list']
  let sent = 0
  const replies = new Map<string, any>()
  const cp = createServer(async (req, res) => {
    await pause(100)
    if (!deny && !oauth && req.url?.includes('/poll') && sent === replies.size && sent < steps.length) {
      const i = sent++
      const commands = [steps[i]].map((method) => ({
        request_id: 'req_' + i,
        shard_token: 'opaque-shard-token',
        command_type: 'jsonrpc',
        channel: 'main',
        created_at: new Date().toISOString(),
        response_timeout: '30s',
        headers: {
          Origin: ['https://chatgpt.com'],
          'X-Forwarded-For': ['192.0.2.100'],
          'X-Forwarded-Proto': ['https'],
          'Mcp-Protocol-Version': [i ? '2025-11-25' : '2026-07-28'],
        },
        jsonrpc: {
          jsonrpc: '2.0',
          ...(i === 2 ? {} : { id: i + 1 }),
          method,
          params:
            i === 1
              ? {
                  protocolVersion: '2025-11-25',
                  capabilities: {},
                  clientInfo: { name: 'test', version: '1' },
                }
              : {},
        },
      }))
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ commands }))
      return
    }
    if (req.url?.includes('/response')) {
      const chunks = []
      for await (const p of req) chunks.push(p)
      const reply = JSON.parse(Buffer.concat(chunks).toString())
      replies.set(reply.request_id, reply)
      res.writeHead(200).end('{}')
      return
    }
    res.writeHead(deny ? 401 : 204).end()
  })
  for (const s of [server, cp]) {
    s.listen(0, '127.0.0.1')
    await once(s, 'listening')
  }
  const port = (s: typeof server) => (s.address() as { port: number }).port
  settings.port = port(server)
  const dir = await mkdtemp(join(tmpdir(), 'orca-test-'))
  const path = join(dir, process.platform === 'win32' ? 'runtime.exe' : 'runtime'),
    file = join(dir, 'health')
  await writeFile(path, image, { mode: 0o700 })
  const env = environment(
    {
      id: 'tunnel_' + 'a'.repeat(32),
      runtimeKey: 'sk-' + random(),
      token: auth.tunnel.token,
      oauth,
      port: settings.port,
    },
    file,
  )
  if (oauth) {
    assert.equal(env.MCP_EXTRA_HEADERS, undefined)
    assert.equal(env.ORCA_TUNNEL_AUTH, undefined)
  }
  const child = spawn(path, ['run'], {
    env: { ...env, CONTROL_PLANE_BASE_URL: 'http://127.0.0.1:' + port(cp) },
    cwd: dir,
    stdio: 'ignore',
    windowsHide: true,
  })
  const ended = once(child, 'close')
  try {
    for (let i = 0; i < 50; i++) {
      await pause(200)
      const url = await readFile(file, 'utf8').catch(() => '')
      if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(url.trim())) continue
      const health = await (await fetch(url.trim() + '/health?details=true', { redirect: 'error' })).json()
      try {
        if (healthState(health, oauth)) {
          if (!oauth) {
            if (replies.size < steps.length) continue
            for (const r of replies.values()) console.log(r.request_id, r.resp_code, r.resp_json?.error?.code)
            assert.equal(replies.get('req_0')?.resp_json?.error?.code, -32601)
            assert.equal(replies.get('req_1')?.resp_json?.result?.protocolVersion, '2025-11-25')
            assert.equal(replies.get('req_3')?.resp_json?.result?.tools[0]?.name, 'host_list')
          }
          assert.equal(deny, false)
          return
        }
      } catch (e) {
        if (deny && e instanceof TunnelDenied) return
        throw e
      }
    }
    assert.fail('No expected tunnel health transition')
  } finally {
    child.kill()
    for (const s of [server, cp]) {
      s.closeAllConnections()
      s.close()
    }
    await ended
    await rm(dir, { recursive: true, force: true, maxRetries: 3 })
  }
}
async function main() {
  await smoke(false)
  await smoke(true)
  await smoke(false, true)

  console.log(
    'Official tunnel runtime with local MCP and simulated control plane: shared, OAuth discovery and 401 passed',
  )
}
main().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
