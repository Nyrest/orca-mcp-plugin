import { once } from 'node:events'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHmac } from 'node:crypto'
import { createEvents } from '../src/events'
import { destination, headers, post, publicAddress, type Send } from '../src/events/webhook'
import type { Actor, Context, Signal, Store } from '../src/types'

function memory() {
  const rows = new Map<string, unknown>()
  const store: Store = {
    async get<T>(key: string, fallback: T) {
      return rows.has(key) ? (rows.get(key) as T) : fallback
    },
    async set(key, value) {
      rows.set(key, structuredClone(value))
    },
  }
  return store
}
const a: Actor = {
  id: 'a',
  scopes: ['read'],
  allowed: (h, p) => h === 'local' && (p === undefined || p === 'p'),
}
const b: Actor = { ...a, id: 'b' }
const url = 'https://receiver.example/events/abc'
const first = Buffer.alloc(32, 43)
const second = Buffer.alloc(24, 16)
const secret = (key: Buffer) => 'whsec_' + key.toString('base64')
const params = {
  name: 'agent.completed',
  arguments: { hostId: 'local', projectId: 'p', jobId: 'j1' },
  delivery: { mode: 'webhook', url, secret: secret(first) },
  cursor: null,
}
const unsub = { name: params.name, arguments: params.arguments, delivery: { mode: 'webhook', url } }
const done: Signal = {
  type: params.name,
  owner: a.id,
  hostId: 'local',
  projectId: 'p',
  jobId: 'j1',
  sessionId: 'one',
  dedupKey: 'signal',
  state: 'completed',
  summary: 'private prompt text',
  outcome: 'very private details',
}

function fixture() {
  let now = 10000000
  const grants = new Map([
    [a.id, a],
    [b.id, b],
  ])
  const ctx: Context = {
    actor: (id) => grants.get(id),
    store: memory(),
    secrets: memory(),
    signal: new AbortController().signal,
    orca: null,
    parallelism: () => 1,
    publish: async () => {},
    refresh: () => {},
  }
  const calls: { body: string; signed: ReturnType<typeof headers>; verify: boolean }[] = []
  const statuses: number[] = []
  const send: Send = async (_url, body, signed, signal, verify) => {
    assert.equal(_url, url)
    calls.push({ body, signed, verify })
    signal.throwIfAborted()
    return verify
      ? { status: 200, text: JSON.stringify({ challenge: JSON.parse(body).challenge }) }
      : { status: statuses.shift() ?? 204 }
  }
  return {
    start: (transport = send) => createEvents(ctx, transport, () => now),
    ctx,
    grants,
    calls,
    statuses,
    advance: (ms: number) => {
      now += ms
    },
  }
}

function signature(key: Buffer, call: ReturnType<typeof fixture>['calls'][number]) {
  const msg = [call.signed['webhook-id'], call.signed['webhook-timestamp'], call.body].join('.')
  return 'v1,' + createHmac('sha256', key).update(msg).digest('base64')
}

test('Events catalog, signed verification, deterministic renewal, rotation, restart, retry, unsubscribe', async (t) => {
  const f = fixture()
  let e = await f.start()
  t.after(() => e.close())
  const list = await e.handle('events/list', {}, a)
  assert.equal((list.events as unknown[]).length, 9)
  const sub = await e.handle('events/subscribe', params, a)
  assert.equal(f.calls.length, 1)
  const challenge = f.calls[0]
  assert.equal(JSON.parse(challenge.body).type, 'verification')
  assert.equal(challenge.signed['webhook-signature'], signature(first, challenge))
  assert.equal(challenge.signed['X-MCP-Subscription-Id'], sub.id)
  const reordered = { ...params, arguments: { jobId: 'j1', hostId: 'local', projectId: 'p' } }
  assert.equal((await e.handle('events/subscribe', reordered, a)).id, sub.id)
  assert.equal(f.calls.length, 1)
  const raw = await f.ctx.store.get('events.v1', '')
  assert.ok(raw && !raw.includes(url) && !raw.includes(secret(first)))
  e.pause(true)
  f.statuses.push(503, 200)
  await Promise.all([
    e.publish(done),
    e.publish(done),
    e.publish({ ...done, owner: 'b' }),
    e.publish({ ...done, jobId: 'j2' }),
  ])
  await e.drain()
  assert.equal(f.calls.length, 1)
  e.pause(false)
  await e.drain()
  const sent = f.calls[1]
  assert.equal(sent.signed['webhook-signature'], signature(first, sent))
  assert.equal(sent.signed['webhook-id'], JSON.parse(sent.body).eventId)
  assert.equal(JSON.parse(sent.body).data.jobId, 'j1')
  assert.ok(!sent.body.includes('private'))
  await e.close()
  f.advance(10_000)
  e = await f.start()
  const renewed = await e.handle(
    'events/subscribe',
    { ...params, delivery: { ...params.delivery, secret: secret(second) } },
    a,
  )
  assert.equal(renewed.id, sub.id)
  assert.notEqual(renewed.refreshBefore, sub.refreshBefore)
  await e.drain()
  assert.equal(f.calls.length, 4)
  const retry = f.calls[3]
  assert.equal(retry.body, sent.body)
  assert.equal(
    retry.signed['webhook-signature'],
    [signature(second, retry), signature(first, retry)].join(' '),
  )
  await e.publish(done)
  await e.drain()
  assert.equal(f.calls.length, 4)
  await e.handle('events/unsubscribe', unsub, b)
  f.advance(301000)
  await e.publish({ ...done, dedupKey: 'next' })
  await e.drain()
  assert.equal(f.calls[4].signed['webhook-signature'], signature(second, f.calls[4]))
  await e.publish({ ...done, dedupKey: 'third' })
  await e.handle('events/unsubscribe', unsub, a)
  await e.handle('events/unsubscribe', unsub, a)
  await e.drain()
  assert.equal(f.calls.length, 5)
})

test('Expired, revoked, restricted, or foreign subscriptions do not receive data', async (t) => {
  const f = fixture()
  const e = await f.start()
  t.after(() => e.close())
  await assert.rejects(e.handle('events/subscribe', { ...params, arguments: { hostId: 'remote' } }, a))
  await assert.rejects(e.handle('events/subscribe', params, { ...a, scopes: [] }))
  await e.handle('events/subscribe', { ...params, ttlMs: 1200, arguments: {} }, a)
  await e.publish({ ...done, projectId: undefined })
  await e.publish({ ...done, jobId: 'two', projectId: 'other' })
  await e.publish({ ...done, jobId: 'three', owner: b.id })
  await e.drain()
  await e.publish(done)
  f.advance(1201)
  await e.drain()
  await e.handle('events/subscribe', params, a)
  await e.publish({ ...done, dedupKey: 'revoke' })
  f.grants.delete(a.id)
  await e.drain()
  assert.equal(f.calls.length, 1)
  assert.match(e.diagnostics(), /^0 subscriptions/)
})

test('Bad callback challenges, redirects, invalid secrets and invalid arguments are rejected', async (t) => {
  const f = fixture()
  const e = await f.start(async () => ({ status: 200, text: '{"challenge":"wrong"}' }))
  t.after(() => e.close())
  await assert.rejects(e.handle('events/subscribe', params, a), {
    code: -32015,
    data: { reason: 'challenge_failed' },
  })
  for (const key of [
    secret(Buffer.alloc(23)),
    secret(Buffer.alloc(65)),
    secret(first) + '?',
    first.toString('base64'),
  ]) {
    await assert.rejects(
      e.handle('events/subscribe', { ...params, delivery: { ...params.delivery, secret: key } }, a),
      { code: -32602 },
    )
  }
  await assert.rejects(e.handle('events/subscribe', { ...params, arguments: { malformed: 'yes' } }, a), {
    code: -32602,
  })
  const redirect = await f.start(async (_, body) => ({ status: 302, text: body }))
  t.after(() => redirect.close())
  await assert.rejects(redirect.handle('events/subscribe', params, a), { code: -32015 })
})

test('Suppress permanent retries and expose redacted failures to the owner only', async (t) => {
  const f = fixture()
  const e = await f.start()
  t.after(() => e.close())
  await e.handle('events/subscribe', params, a)
  for (const status of [413, 307, 410]) {
    f.statuses.push(status)
    await e.publish({ ...done, dedupKey: String(status) })
    await e.drain()
    f.advance(10000)
    await e.drain()
  }
  assert.match(e.diagnostics(), /^0 subscriptions, 0 queued, 3 failed/)
  const failures = async (actor: Actor) =>
    (await e.tools[0].run({ offset: 0 }, actor, f.ctx.signal)).failures as { status: number }[]
  assert.deepEqual(
    (await failures(a)).map((f) => f.status),
    [410, 307, 413],
  )
  assert.deepEqual(await failures(b), [])
  assert.ok(!JSON.stringify(await failures(a)).includes(url))
})

test('Reject callback credentials, HTTP, local, private, metadata and reserved destinations', async () => {
  for (const raw of [
    'http://test.example',
    'https://x:y@test.example',
    'https://test.example/#frag',
    'https://2130706433',
    'https://[::1]',
    'https://[::ffff:10.0.0.1]',
  ])
    assert.throws(() => destination(raw))
  for (const ip of [
    '127.0.0.1',
    '10.0.0.1',
    '100.100.100.200',
    '169.254.169.254',
    '168.63.129.16',
    '192.168.1.1',
    '0.0.0.0',
    '224.0.0.1',
    '192.0.2.4',
    '::',
    '::1',
    'fc00::1',
    'fe80::2',
    '2001:db8::1',
    '64:ff9b::1',
    '3fff::1',
  ])
    assert.equal(publicAddress(ip), false, ip)
  for (const ip of ['1.1.1.1', '2606:4700:4700::1111']) assert.equal(publicAddress(ip), true)
  await assert.rejects(
    post(
      'https://localhost',
      '{}',
      headers('sub', [secret(first)], 'evt', '{}', Date.now()),
      AbortSignal.timeout(1000),
      false,
    ),
    /Non-public/,
  )
})

test('Replay after expiration is ordered, scoped, and stops at the last durable receipt', async (t) => {
  const f = fixture()
  let e = await f.start()
  t.after(() => e.close())
  const sub = await e.handle('events/subscribe', { ...params, ttlMs: 10 }, a)
  f.advance(11)
  await e.drain()
  await e.publish(done)
  await e.publish({ ...done, dedupKey: '2', owner: b.id })
  await e.publish({ ...done, dedupKey: '3' })
  await e.close()
  e = await f.start()
  const other = await e.handle('events/subscribe', { ...params, cursor: sub.cursor }, b)
  assert.equal(other.truncated, true)
  const resume = await e.handle('events/subscribe', { ...params, cursor: sub.cursor }, a)
  assert.equal(resume.truncated, false)
  assert.equal(resume.cursor, sub.cursor)
  await e.drain()
  const firstReceipt = JSON.parse(f.calls.at(-1)!.body)
  assert.ok(firstReceipt.cursor && firstReceipt.cursor !== sub.cursor)
  const refresh = await e.handle('events/subscribe', { ...params, cursor: firstReceipt.cursor }, a)
  assert.equal(refresh.cursor, firstReceipt.cursor)
  await e.drain()
  await e.drain()
  const sent = f.calls.filter((c) => !c.verify)
  assert.equal(sent.length, 2)
  assert.notEqual(firstReceipt.cursor, JSON.parse(sent[1].body).cursor)
  assert.ok(sent.every((c) => c.signed['X-MCP-Subscription-Id'] === sub.id))
})

test('Unsubscribe cancels in-flight delivery and removes queued work', async (t) => {
  const f = fixture()
  let started!: () => void
  const pending = new Promise<void>((resolve) => {
    started = resolve
  })
  let signal: AbortSignal | undefined
  const e = await f.start(async (_, body, _headers, s, verify) => {
    if (verify) return { status: 200, text: body }
    signal = s
    started()
    return new Promise(() => {})
  })
  t.after(() => e.close())
  await e.handle('events/subscribe', params, a)
  await e.publish(done)
  const draining = e.drain()
  await pending
  await e.handle('events/unsubscribe', unsub, a)
  await draining
  assert.ok(signal?.aborted)
  assert.match(e.diagnostics(), /^0 subscriptions, 0 queued/)
})

test('Authenticated Streamable HTTP exposes Events and propagates callback error details', async (t) => {
  const { listener } = await import('../src/server')
  const { config } = await import('../src/network')
  const { Auth } = await import('../src/auth')

  const settings = config({})
  const f = fixture()
  const auth = new Auth(f.ctx.store, f.ctx.secrets, () => settings)
  await auth.init()
  const events = await createEvents({ ...f.ctx, actor: auth.actor }, async () => ({ status: 403 }))
  const server = listener({
    auth,
    events,
    tools: events.tools,
    config: () => settings,
    adapters: () => [],
    signal: f.ctx.signal,
    audit: () => {},
  })
  t.after(async () => {
    server.close()
    await events.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  settings.port = address.port
  async function rpc(method: string, params: unknown) {
    const res = await fetch('http://127.0.0.1:' + settings.port + '/mcp', {
      method: 'POST',
      headers: {
        authorization: 'Bearer ' + auth.copy(),
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    })
    assert.equal(res.status, 200)
    return (await res.json()) as {
      result: { capabilities: { events: unknown }; events: unknown[] }
      error: { code: number; data: { reason: string } }
    }
  }
  const init = await rpc('initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'test', version: '1' },
  })
  assert.deepEqual(init.result.capabilities.events, {})
  assert.equal((await rpc('events/list', {})).result.events.length, 9)
  const response = await rpc('events/subscribe', params)
  assert.equal(response.error.code, -32015)
  assert.equal(response.error.data.reason, 'challenge_failed')
})

test('Revocation aborts a pending POST and queued signals keep their occurrence time', async (t) => {
  const f = fixture()
  let begin!: (body: string) => void
  const pending = new Promise<string>((resolve) => {
    begin = resolve
  })
  let signal: AbortSignal | undefined
  const e = await f.start(async (_, body, _headers, s, verify) => {
    if (verify) return { status: 200, text: body }
    signal = s
    begin(body)
    return new Promise(() => {})
  })
  t.after(() => e.close())
  await e.handle('events/subscribe', params, a)
  await e.publish({ ...done, occurredAt: 5_000_000 })
  const draining = e.drain()
  const posted = await pending
  f.grants.delete(a.id)
  await e.drain()
  await draining
  assert.equal(JSON.parse(posted).timestamp, new Date(5_000_000).toISOString())
  assert.ok(signal?.aborted)
  await e.drain()
  assert.match(e.diagnostics(), /^0 subscriptions, 0 queued/)
})
