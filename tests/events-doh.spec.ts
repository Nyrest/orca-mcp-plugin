import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Agent, type RequestOptions } from 'node:https'
import { createDoh } from '../src/events/doh'
import { callbackReason, createPost, headers, type DnsTrace } from '../src/events/webhook'

const host = 'receiver.example'
const record = (data: string, name = host, type = 1, TTL = 600) => ({ name, type, TTL, data })
const signal = () => AbortSignal.timeout(1000)

test('DoH explicitly enforces certificate verification for both IP endpoints without SNI', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('unexpected fetch')
  })
  const dials: RequestOptions[] = []
  t.mock.method(Agent.prototype, 'createConnection', (options: RequestOptions) => {
    dials.push(options)
    throw new Error('mock dial')
  })
  await assert.rejects(createDoh()(host, signal()), (error) => callbackReason(error) === 'dns_unverifiable')
  assert.deepEqual(
    dials.map((o) => o.host),
    ['1.1.1.1', '1.1.1.1', '8.8.8.8', '8.8.8.8'],
  )
  for (const options of dials) {
    assert.equal(options.rejectUnauthorized, true)
    assert.ok(!options.servername)
  }
})

test('DoH tries both families over TLS, falls back to Google and follows only the requested CNAME chain', async () => {
  const calls: { url: URL; init: RequestOptions }[] = []
  let now = 0
  const resolve = createDoh(
    async (url, init) => {
      calls.push({ url, init })
      if (url.hostname === '1.1.1.1') return Response.json({ Status: 2 })
      return Response.json({
        Status: 0,
        Answer: [
          record('8.8.8.8', 'unrelated.example'),
          record('1.1.1.1', 'TARGET.EXAMPLE.'),
          record('target.example', 'alias.example.', 5, 1),
          record('Alias.example.', host, 5),
        ],
      })
    },
    () => now,
  )
  const addresses = await resolve(host, signal())
  assert.deepEqual(
    addresses.map((r) => r.address),
    ['1.1.1.1'],
  )
  assert.deepEqual(
    calls.map(({ url }) => url.origin + url.pathname),
    [
      'https://1.1.1.1/dns-query',
      'https://1.1.1.1/dns-query',
      'https://8.8.8.8/resolve',
      'https://8.8.8.8/resolve',
    ],
  )
  for (const [i, { url, init }] of calls.entries()) {
    assert.deepEqual(Object.fromEntries(url.searchParams), { name: host, type: i % 2 ? 'AAAA' : 'A' })
    assert.equal(init.rejectUnauthorized, true)
    assert.deepEqual(init.headers, { accept: 'application/dns-json' })
    assert.ok(init.signal)
  }
  now = 29_999
  await resolve(host, signal())
  assert.equal(calls.length, 4)
  now++
  await resolve(host, signal())
  assert.equal(calls.length, 8)
})

test('DoH cache is bounded by hostname count and a five-minute maximum lifetime', async () => {
  let now = 0
  let calls = 0
  const resolve = createDoh(
    async (input) => {
      calls++
      const name = new URL(String(input)).searchParams.get('name')!
      return Response.json({ Status: 0, Answer: [record('1.1.1.1', name)] })
    },
    () => now,
  )
  const deadline = signal()
  for (let i = 0; i < 257; i++) await resolve(i + '.example', deadline)
  await resolve('0.example', deadline)
  assert.equal(calls, 516)
  now = 299_999
  await resolve('0.example', deadline)
  assert.equal(calls, 516)
  now++
  await resolve('0.example', deadline)
  assert.equal(calls, 518)
})

test('DoH rejects timeouts, redirects, malformed, oversized, cyclic and unrelated answers without dialing', async () => {
  for (const response of [
    () => {
      throw new DOMException('timeout', 'TimeoutError')
    },
    () => Response.redirect('https://elsewhere.example'),
    () => Response.json({ Status: 0, Answer: [record('8.8.8.8')], padding: 'x'.repeat(65536) }),
    () => Response.json({ Status: 0, Answer: [record('1.1.1.1', 'another.example')] }),
    () => Response.json({ Status: 0, Answer: [record(host, host, 5), record('1.1.1.1')] }),
    () => Response.json({ Status: 0, Answer: [record('127.0.0.1', host, 28)] }),
    () => Response.json({ Status: 3, Answer: [record('1.1.1.1')] }),
    () => Response.json({ Status: 0, Answer: 'bad' }),
    () => new Response('invalid JSON'),
  ]) {
    let calls = 0
    const post = createPost(
      createDoh(async () => {
        calls++
        return response()
      }),
      async () => [{ address: '10.0.0.1', family: 4 }],
    )
    const trace: DnsTrace = {}
    await assert.rejects(
      post('https://' + host, '{}', headers('sub', [], 'test', '{}', 0), signal(), true, trace),
      (error) => callbackReason(error) === 'dns_unverifiable',
    )
    assert.equal(trace.dns, 'doh')
    assert.equal(calls, 4)
  }
})

test('Aborting verification cancels both DNS requests without trying a second provider', async () => {
  const stop = new AbortController()
  let calls = 0
  const resolve = createDoh(async (_, options) => {
    calls++
    const signal = options!.signal!
    return new Promise<Response>((_, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true })
    })
  })
  const pending = resolve(host, stop.signal)
  stop.abort()
  await assert.rejects(pending, { name: 'AbortError' })
  assert.equal(calls, 2)
})
