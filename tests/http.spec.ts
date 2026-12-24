import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import type { IncomingMessage } from 'node:http'
import { z } from 'zod'
import { Auth, random } from '../src/auth'
import { listener } from '../src/server'
import { config, route, type Adapter } from '../src/network'
import { storage } from '../src/storage'

const repo = () => {
  const db = new Map<string, unknown>()
  return storage({
    host: {
      async call(name: string, { key, value }: { key: string; value?: unknown }) {
        if (name === 'storage.get') return { value: db.get(key) ?? null }
        if (name === 'storage.delete') db.delete(key)
        else db.set(key, value)
      },
    },
  })
}
test('chunked store and replacement', async () => {
  const db = repo(),
    value = '𐐀'.repeat(80000)
  await db.set('x', { value })
  assert.deepEqual(await db.get('x', {}), { value })
  await db.set('x', true)
  assert.equal(await db.get('x', false), true)
})
test('network policy checks destination, source prefix, IP version, host and proxy', () => {
  const c = config({}),
    cards: Adapter[] = [
      { addr: '10.0.1.2', prefix: 24, kind: 'lan' },
      { addr: '100.64.0.1', prefix: 24, kind: 'vpn' },
      { addr: 'fd01::1', prefix: 64, kind: 'lan' },
    ]
  const request = (remoteAddress: string, localAddress = '10.0.1.2', headers = {}) =>
    route(
      {
        socket: { remoteAddress, localAddress },
        headers: { host: localAddress + ':17862', ...headers },
      } as IncomingMessage,
      c,
      cards,
    )
  assert.ok(request('::ffff:10.0.1.3'))
  assert.ok(!request('10.0.2.3'))
  assert.ok(!request('10.0.1.3', undefined, { origin: 'https://bad.example' }))
  assert.ok(!request('10.0.1.3', undefined, { host: 'bad.example' }))
  assert.ok(request('fd01::2', 'fd01::1', { host: '[fd01::1]:17862' }))
  assert.ok(!request('100.64.0.2', '100.64.0.1'))
  c.vpn = true
  assert.ok(request('100.64.0.2', '100.64.0.1'))
  const proxy = { host: 'orca.example', 'x-forwarded-for': '1.2.3.4', 'x-forwarded-proto': 'https' }
  assert.ok(!request('10.0.1.3', undefined, proxy))
  Object.assign(c, config({ internet: true, origin: 'https://orca.example' }))
  assert.ok(request('127.0.0.1', '127.0.0.1', proxy))
  assert.ok(request('::1', '::1', proxy))
  assert.ok(!request('10.0.1.3', undefined, proxy))
  assert.throws(() => config({ internet: true, origin: 'https://orca.example', proxy: 'bad' }))
  Object.assign(c, { internet: true, proxy: '10.0.1.3', origin: 'https://orca.example' })
  assert.ok(request('10.0.1.3', undefined, proxy))
  assert.ok(!request('10.0.1.4', undefined, proxy))
  assert.ok(!request('10.0.1.3', undefined, { ...proxy, 'x-forwarded-proto': 'http' }))
  assert.throws(() => config({ port: 1.1 }))
})
test('real SDK streamable HTTP, DCR, redirect, PKCE, scopes, refresh, rotation', async (t) => {
  const db = repo(),
    secrets = repo(),
    c = config({ hosts: 'local', projects: 'p' })
  const auth = new Auth(db, secrets, () => c)
  await auth.init()
  const key = auth.copy()
  const server = listener({
    auth,
    config: () => c,
    adapters: () => [],
    tools: [
      {
        name: 'echo',
        scope: 'read',
        description: 'Test',
        schema: z.strictObject({ x: z.string(), jobId: z.uuid().optional() }),
        run: async (x) => x,
      },
      {
        name: 'write',
        scope: 'dispatch',
        description: 'Test',
        schema: z.strictObject({}),
        run: async () => ({}),
      },
    ],
    events: { handle: async () => ({ events: [] }) },
    audit: () => {},
    signal: new AbortController().signal,
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    server.closeAllConnections()
  })
  c.port = (server.address() as { port: number }).port
  const base = 'http://127.0.0.1:' + c.port
  const post = (path: string, body: string, token = '', type = 'application/json') =>
    fetch(base + path, {
      method: 'POST',
      redirect: 'manual',
      headers: {
        Origin: base,
        Accept: 'application/json, text/event-stream',
        'Content-Type': type,
        Authorization: 'Bearer ' + token,
      },
      body,
    })
  const rpc = (method: string, params: unknown, token = key) =>
    post('/mcp', JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), token)
  assert.equal((await rpc('tools/list', {}, 'wrong')).status, 401)
  assert.equal((await rpc('server/discover', {}, 'wrong')).status, 401)
  const tunnelToken = random()
  auth.tunnel = { token: tunnelToken, owner: random() }
  const discover = (token: string, origin = 'https://chatgpt.com') =>
    fetch(base + '/mcp', {
      method: 'POST',
      headers: {
        Origin: origin,
        'X-Forwarded-Proto': 'https',
        'X-Forwarded-For': '192.0.2.30',
        'Content-Type': 'application/json',
        'Mcp-Protocol-Version': '2026-07-28',
        Authorization: 'Bearer ' + token,
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 'probe', method: 'server/discover', params: {} }),
    })
  assert.equal((await discover(key)).status, 403)
  assert.equal((await discover(random())).status, 403)
  assert.equal((await discover(tunnelToken, 'https://untrusted.invalid')).status, 403)
  const discovered = await (await discover(tunnelToken)).json()
  assert.equal(discovered.id, 'probe')
  assert.equal(discovered.error.code, -32601)
  assert.equal(
    route(
      {
        socket: { remoteAddress: '10.0.0.4', localAddress: '10.0.0.1' },
        headers: { host: '127.0.0.1:' + c.port },
      } as IncomingMessage,
      c,
      [],
      true,
    ),
    undefined,
  )
  auth.tunnel = undefined
  assert.equal((await discover(tunnelToken)).status, 403)
  const init = await (
    await rpc('initialize', {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'test', version: '1' },
    })
  ).json()
  assert.ok(init.result.capabilities.events)
  assert.deepEqual((await (await rpc('events/list', {})).json()).result.events, [])
  assert.equal((await (await rpc('tools/list', {})).json()).result.tools.length, 2)
  const handle = '@dev-' + 'a'.repeat(32)
  const invalid = (
    await (await rpc('tools/call', { name: 'echo', arguments: { x: 'abc', jobId: handle } })).json()
  ).result
  assert.equal(invalid.structuredContent.code, 'INVALID_IDENTIFIER_TYPE')
  assert.match(invalid.structuredContent.recovery, /job_list.*session_list/)
  assert.ok(!JSON.stringify(invalid).includes(handle))
  assert.equal(
    (await (await rpc('tools/call', { name: 'echo', arguments: { x: 'abc' } })).json()).result
      .structuredContent.x,
    'abc',
  )
  assert.equal(
    (await (await rpc('tools/call', { name: 'echo', arguments: { x: 'abc', extra: 1 } })).json()).result
      .isError,
    true,
  )
  const redirect_uri = 'https://chatgpt.com/connector_platform_oauth_redirect'
  const reg = (s: string) => post('/register', JSON.stringify({ redirect_uris: [s] }))
  assert.equal((await reg(redirect_uri + '?evil')).status, 400)
  const { client_id } = await (await reg(redirect_uri)).json()
  const code_verifier = random(),
    code_challenge = createHash('sha256').update(code_verifier).digest('base64url')
  const p = {
    client_id,
    redirect_uri,
    resource: base + '/mcp',
    response_type: 'code',
    code_challenge,
    code_challenge_method: 'S256',
    state: 'test',
    scope: 'read',
  }
  const form = (path: string, params: Record<string, string>) =>
    post(path, new URLSearchParams(params).toString(), '', 'application/x-www-form-urlencoded')
  const login = async () => {
    const html = await (await fetch(base + '/authorize?' + new URLSearchParams(p))).text()
    const nonce = html.match(/name="nonce" value="([^"]+)"/)![1]
    const res = await form('/authorize', { nonce, key })
    const q = new URL(res.headers.get('location')!).searchParams
    assert.equal(q.get('iss'), base)
    return q.get('code')!
  }
  const exchange = (code: string, v = code_verifier) =>
    form('/token', { client_id, redirect_uri, code, code_verifier: v, grant_type: 'authorization_code' })
  assert.equal((await exchange(await login(), random())).status, 400)
  const code = await login(),
    tokens = await (await exchange(code)).json()
  assert.equal((await exchange(code)).status, 400)
  assert.equal((await (await rpc('tools/list', {}, tokens.access_token)).json()).result.tools.length, 1)
  const actor = auth.authenticate('Bearer ' + tokens.access_token, base)!
  assert.ok(actor.allowed('local', 'p') && !actor.allowed('local', 'x') && !actor.allowed('ssh:x'))
  const refresh = () =>
    form('/token', { client_id, grant_type: 'refresh_token', refresh_token: tokens.refresh_token })
  const renewed = await (await refresh()).json()
  assert.equal((await refresh()).status, 400)
  assert.equal(auth.authenticate('Bearer ' + renewed.access_token, base)?.id, actor.id)
  assert.ok(!auth.authenticate('Bearer ' + renewed.access_token, base + 'x'))
  await auth.change(random())
  assert.ok(!auth.actor(actor.id))
  assert.equal((await rpc('tools/list', {})).status, 401)
  await auth.change('')
  const restarted = new Auth(db, secrets, () => c)
  await restarted.init()
  assert.equal(restarted.copy(), '')
})
