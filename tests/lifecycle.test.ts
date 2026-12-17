import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import activate, { deactivate } from '../src/main'
import { config } from '../src/network'
async function reserve() {
  const s = createServer()
  s.listen(0, '::')
  await once(s, 'listening')
  return { port: (s.address() as { port: number }).port, s }
}
test('worker lifecycle, secret persistence, failed port rollback, restart and disable', async (t) => {
  const available = await reserve(),
    conflict = await reserve()
  const settings = config({ port: available.port })
  const db = new Map<string, string>()
  const commands = new Map<string, () => Promise<string>>()
  let handler: (input: unknown, ctx: any) => Promise<import('../src/panel-contract').Reply>
  const send = (input: unknown, id = 'control') =>
    handler(input, { panel: { surface: 'panel', contributionId: id }, signal: new AbortController().signal })
  const logs: string[] = []
  const mock = {
    log: (s: string) => logs.push(s),
    events: { on: () => ({ dispose() {} }) },
    panels: {
      handle: (name: string, fn: typeof handler) => {
        assert.equal(name, 'control')
        handler = fn
      },
    },
    commands: { register: (id: string, fn: () => Promise<string>) => commands.set(id, fn) },
    host: {
      has: () => true,
      call: async (method: string, params: { key: string; value: string }) => {
        if (method === 'settings.get') return { settings }
        const [area, op] = method.split('.')
        if (area === 'storage' || area === 'secrets') {
          const key = area + params.key
          if (op === 'get') return { value: db.get(key) ?? null }
          if (op === 'set') db.set(key, params.value)
          if (op === 'delete') db.delete(key)
        } else logs.push(JSON.stringify(params))
        return { ok: true }
      },
    },
  }
  t.after(async () => {
    conflict.s.close()
    await deactivate()
  })
  available.s.close()
  await activate(mock)

  assert.deepEqual([...commands.keys()], ['mcp.status'])
  const check = async () => (await send({ op: 'test' })).message
  assert.match(await check(), /^Local server healthy/)
  const key = JSON.parse(db.get('secretscredential')!).key
  const { state } = await send({ op: 'get' })
  assert.equal(state.config.port, available.port)
  assert.ok(!JSON.stringify(state).includes(key))
  assert.throws(() => send({ op: 'get' }, 'other'), /Invalid panel/)
  const save = (patch: object) =>
    send({ op: 'save', config: { ...state.config, ...patch }, revision: state.revision })
  assert.equal((await save({ hosts: 'hidden' })).ok, false)
  assert.equal((await save({ port: 1 })).ok, false)
  assert.equal((await save({ internet: true, origin: 'http://example.com' })).ok, false)
  const blocked = await save({ port: conflict.port })
  assert.match(blocked.message, /Port already in use/)
  assert.equal(blocked.state.config.port, available.port)
  assert.match(await check(), /^Local server healthy/)
  const next = await reserve()
  next.s.close()
  assert.equal((await save({ port: next.port, parallelism: 5, policy: 'read' })).ok, true)
  assert.equal((await save({ policy: 'full' })).ok, false)
  assert.match(await check(), /^Local server healthy/)
  await assert.rejects(fetch('http://127.0.0.1:' + available.port + '/mcp'))
  await deactivate()
  await assert.rejects(fetch('http://127.0.0.1:' + next.port + '/mcp'))
  await activate(mock)
  assert.match(await check(), /^Local server healthy/)
  assert.equal(JSON.parse(db.get('secretscredential')!).key, key)
  const restarted = (await send({ op: 'get' })).state
  assert.equal(restarted.config.port, next.port)
  assert.equal(restarted.config.parallelism, 5)
  assert.equal(restarted.config.policy, 'read')
  assert.equal((await send({ op: 'revoke', revision: restarted.revision })).ok, false)
  assert.equal(JSON.parse(db.get('secretscredential')!).key, key)
  const power = (enabled: boolean, revision: string) => send({ op: 'power', enabled, revision })
  const off = await power(false, restarted.revision)
  assert.equal(off.state.enabled, false)
  assert.equal(off.state.online, false)
  assert.equal((await send({ op: 'retry' })).ok, false)
  await assert.rejects(fetch('http://127.0.0.1:' + next.port + '/mcp'))
  await deactivate()
  await activate(mock)
  const paused = (await send({ op: 'get' })).state
  assert.equal(paused.enabled, false)
  assert.equal(paused.online, false)
  const changed = await send({
    op: 'save',
    config: { ...paused.config, parallelism: 6 },
    revision: paused.revision,
  })
  assert.equal(changed.state.enabled, false)
  assert.equal(changed.state.online, false)
  assert.equal((await power(true, paused.revision)).ok, false)
  const resumed = (await power(true, changed.state.revision)).state
  assert.equal(resumed.online, true)
  assert.equal(resumed.config.parallelism, 6)
  assert.match(await check(), /^Local server healthy/)
  assert.equal(JSON.parse(db.get('secretscredential')!).key, key)
  const mistaken = 'sk-proj-' + 'x'.repeat(50)
  const rejected = await send({ op: 'replace', key: mistaken, confirm: true, revision: resumed.revision })
  assert.equal(rejected.ok, false)
  assert.ok(!JSON.stringify(rejected).includes(mistaken))
  assert.equal(JSON.parse(db.get('secretscredential')!).key, key)
  const revoked = await send({ op: 'revoke', confirm: true, revision: resumed.revision })
  assert.equal(revoked.state.keyActive, false)
  assert.equal((await send({ op: 'rotate', confirm: true, revision: resumed.revision })).ok, false)
  const rotated = await send({ op: 'rotate', confirm: true, revision: revoked.state.revision })
  assert.equal(rotated.state.keyActive, true)
  assert.notEqual(JSON.parse(db.get('secretscredential')!).key, key)
  assert.ok(!logs.join('').includes(key))
  assert.ok(![...db.entries()].some(([k, v]) => k.startsWith('storage') && v.includes(key)))
  await deactivate()
})
