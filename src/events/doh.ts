import { get, type RequestOptions } from 'node:https'
import { isIP } from 'node:net'
import { z } from 'zod'

const endpoints = ['https://1.1.1.1/dns-query', 'https://8.8.8.8/resolve']
const answer = z.object({
  Status: z.literal(0),
  TC: z.literal(false).optional(),
  Answer: z
    .array(
      z.object({
        name: z.string().min(1),
        type: z.number().int(),
        TTL: z.number().int().nonnegative(),
        data: z.string(),
      }),
    )
    .default([]),
})
const canonical = (name: string) => name.toLowerCase().replace(/\.$/, '')
type RecordIp = { address: string; family: number; ttl: number }

// An answer can include unrelated addresses. Trust only records reached by
// following aliases from the exact question, regardless of record order.
function addresses(host: string, type: 'A' | 'AAAA', json: unknown): RecordIp[] {
  const { Answer } = answer.parse(json)
  const seen = new Set<string>()
  let name = canonical(host)
  let ttl = 300
  for (let depth = 0; depth < 16 && !seen.has(name); depth++) {
    seen.add(name)
    const records = Answer.filter((r) => canonical(r.name) === name)
    const aliases = records.filter((r) => r.type === 5)
    if (aliases.length) {
      if (aliases.length !== 1 || !aliases[0].data) return []
      name = canonical(aliases[0].data)
      ttl = Math.min(ttl, aliases[0].TTL)
      continue
    }
    const family = type === 'A' ? 4 : 6
    return records
      .filter((r) => r.type === (family === 4 ? 1 : 28) && !r.data.includes('%') && isIP(r.data) === family)
      .map((r) => ({ address: r.data, family, ttl: Math.min(ttl, r.TTL) }))
  }
  return []
}

type DnsRequest = (
  url: URL,
  options: RequestOptions,
) => Promise<{
  status: number
  body: AsyncIterable<Uint8Array> | null
}>

const requestDns: DnsRequest = (url, options) =>
  new Promise((resolve, reject) => {
    get(url, options, (response) => {
      const status = response.statusCode ?? 0
      // https.get never follows redirects. Discard all non-success bodies.
      if (status < 200 || status >= 300) response.destroy()
      resolve({ status, body: response })
    }).on('error', reject)
  })

async function query(
  request: DnsRequest,
  endpoint: string,
  host: string,
  type: 'A' | 'AAAA',
  signal: AbortSignal,
) {
  const url = new URL(endpoint)
  url.search = new URLSearchParams({ name: host, type }).toString()
  const response = await request(url, {
    agent: false,
    rejectUnauthorized: true,
    headers: { accept: 'application/dns-json' },
    signal: AbortSignal.any([signal, AbortSignal.timeout(3000)]),
  })
  if (response.status < 200 || response.status >= 300 || !response.body) return []
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of response.body) {
    size += chunk.byteLength
    if (size > 64 * 1024) return []
    chunks.push(Buffer.from(chunk))
  }
  return addresses(host, type, JSON.parse(Buffer.concat(chunks).toString('utf8')))
}

export class DnsUnverifiable extends Error {}

export function createDoh(request: DnsRequest = requestDns, now = Date.now) {
  const cache = new Map<string, { records: RecordIp[]; until: number }>()
  return async (host: string, signal: AbortSignal) => {
    signal.throwIfAborted()
    const cached = cache.get(host)
    if (cached && cached.until > now()) return cached.records
    cache.delete(host)
    for (const endpoint of endpoints) {
      const records = (
        await Promise.all(
          (['A', 'AAAA'] as const).map((type) =>
            query(request, endpoint, host, type, signal).catch(() => []),
          ),
        )
      ).flat()
      signal.throwIfAborted()
      if (!records.length) continue
      const ttl = Math.max(30, Math.min(300, ...records.map((r) => r.ttl)))
      if (cache.size >= 256) cache.delete(cache.keys().next().value!)
      cache.set(host, { records, until: now() + ttl * 1000 })
      return records
    }
    throw new DnsUnverifiable()
  }
}
