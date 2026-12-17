import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { setImmediate as tick } from 'node:timers/promises'
import { Auth, random } from '../src/auth'
import { config } from '../src/network'
import { Tunnel, tunnelId, runtimeKey } from '../src/tunnel'
import { environment, extract, healthState, TunnelDenied, type Launch } from '../src/tunnel-runtime'
import type { Store } from '../src/types'

test('runtime uses isolated credentials and requires a successful poll and local startup', () => {
  assert.throws(() => extract(Buffer.from('fake')))
  assert.ok(!runtimeKey.safeParse('sk-admin-' + random()).success)
  assert.ok(tunnelId.safeParse('tunnel_ab12_' + '0'.repeat(32)).success)
  assert.ok(!tunnelId.safeParse('tunnel_123').success)
  const launch = {
    id: 'tunnel_' + '1'.repeat(32),
    runtimeKey: 'sk-' + random(),
    token: random(),
    port: 17862,
  }
  const env = environment(launch, 'health')
  assert.equal(env.MCP_SERVER_URL, 'http://127.0.0.1:17862/mcp')
  assert.equal(env.CONTROL_PLANE_API_KEY, launch.runtimeKey)
  assert.equal(env.ORCA_TUNNEL_AUTH, 'Bearer ' + launch.token)
  assert.equal(env.MCP_OAUTH_DISCOVERY, 'disabled')
  assert.equal(env.OPENAI_API_KEY, undefined)
  assert.equal(env.HEALTH_LISTEN_ADDR, '127.0.0.1:0')
  const remote = { status: 'ok', details: { last_success: 'now' } }
  const mcp = { details: { startup_probe: { state: 'succeeded' } } }
  assert.equal(healthState({ ready: true }), false)
  assert.equal(healthState({ ready: true, components: { 'control-plane': remote } }), false)
  assert.equal(healthState({ ready: true, components: { 'control-plane': remote, mcp } }), true)
  assert.throws(
    () => healthState({ ready: true, components: { 'control-plane': { details: { http_status: 401 } } } }),
    TunnelDenied,
  )
})
test('tunnel restart changes bearer, preserves isolated identity, disconnect erases secret', async () => {
  const data = new Map<string, unknown>()
  const secrets: Store = {
    async get(k, d) {
      return (data.get(k) ?? d) as typeof d
    },
    async set(k, v) {
      data.set(k, v)
    },
  }
  const auth = new Auth(secrets, secrets, () => config({}))
  await auth.init()
  const calls: Launch[] = []
  let count = 0
  const make = () =>
    new Tunnel(secrets, auth, async (input, signal, status) => {
      calls.push(input)
      assert.equal(++count, 1)
      status('ready')
      await once(signal, 'abort')
      count--
    })
  const id = 'tunnel_' + 'a'.repeat(32),
    key = 'sk-' + random()
  const t = make()
  await t.start(id, key, 17862)
  await tick()
  const base = 'http://127.0.0.1:17862'
  const bearer = () => 'Bearer ' + calls.at(-1)!.token
  const before = bearer()
  const owner = auth.authenticate(before, base)!.id
  assert.notEqual(owner, auth.generation())
  assert.equal(auth.authenticate(before, 'http://192.168.1.1:17862'), undefined)
  assert.ok(!JSON.stringify(t.snapshot()).includes(key))
  assert.equal(t.snapshot().status, 'ready')
  await t.suspend()
  assert.equal(count, 0)
  assert.equal(t.snapshot().enabled, true)
  assert.equal(auth.authenticate(before, base), undefined)
  assert.equal(auth.actor(owner)?.id, owner)
  t.restart(17863)
  await tick()
  assert.equal(calls.at(-1)?.port, 17863)
  assert.equal(auth.authenticate(before, base), undefined)
  await t.close()
  assert.equal(count, 0)
  const next = make()
  await next.restore()
  next.restart(17862)
  await tick()
  assert.equal(auth.authenticate(bearer(), base)?.id, owner)
  assert.equal(calls.at(-1)?.runtimeKey, key)
  await next.forget()
  assert.equal(count, 0)
  assert.equal(data.get('tunnel'), null)
  assert.equal(auth.actor(owner), undefined)
  assert.equal(auth.authenticate(bearer(), base), undefined)
})

test('unexpected exit retries, off survives reload, resume reuses stored credentials and OAuth has no shared bearer', async () => {
  const data = new Map<string, unknown>()
  const secrets: Store = {
    async get(k, d) {
      return (data.get(k) ?? d) as typeof d
    },
    async set(k, v) {
      data.set(k, v)
    },
  }
  const auth = new Auth(secrets, secrets, () => config({}))
  await auth.init()
  const id = 'tunnel_' + 'a'.repeat(32),
    key = 'sk-' + random()
  const calls: Launch[] = []
  const make = () =>
    new Tunnel(
      secrets,
      auth,
      async (input, signal, status) => {
        calls.push(input)
        if (calls.length === 1) throw Error('lost')
        status('ready')
        await once(signal, 'abort')
      },
      5,
    )
  const first = make()
  await first.start(id, key, 17862)
  for (let n = 0; n < 100 && calls.length < 2; n++) await new Promise((r) => setTimeout(r, 5))
  assert.equal(calls.length, 2)
  assert.notEqual(calls[0].token, calls[1].token)
  assert.equal(first.snapshot().status, 'ready')
  await first.pause()
  assert.equal(auth.tunnel, undefined)
  await first.close()
  const next = make()
  await next.restore()
  next.restart(17862)
  await tick()
  assert.equal(next.snapshot().enabled, false)
  assert.equal(calls.length, 2)
  await next.start(id, undefined, 17862, true)
  await tick()
  assert.equal(calls.at(-1)?.runtimeKey, key)
  assert.equal(calls.at(-1)?.oauth, true)
  assert.equal(auth.tunnel, undefined)
  assert.equal(auth.authenticate('Bearer ' + calls.at(-1)?.token, 'http://127.0.0.1:17862'), undefined)
  await next.close()
  const again = make()
  await again.restore()
  again.restart(17862)
  await tick()
  assert.equal(again.snapshot().enabled, true)
  assert.equal(again.snapshot().oauth, true)
  assert.equal(calls.length, 4)
  await again.close()
})
