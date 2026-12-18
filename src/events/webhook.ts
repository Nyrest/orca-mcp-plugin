import { createHmac } from 'node:crypto'
import { lookup } from 'node:dns/promises'
import { request } from 'node:https'
import { isIP } from 'node:net'
import ipaddr from 'ipaddr.js'
import { createDoh, DnsUnverifiable } from './doh'

class NonPublicDestination extends Error {}

export function callbackReason(error: unknown) {
  if (error instanceof NonPublicDestination) return 'non_public_destination'
  if (error instanceof DnsUnverifiable) return 'dns_unverifiable'
  const code = (error as NodeJS.ErrnoException | null)?.code
  if (code === 'ETIMEDOUT') return 'timeout'
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') return 'dns_failed'
  if (code === 'ECONNREFUSED') return 'connection_refused'
  if (code === 'ENETUNREACH' || code === 'EHOSTUNREACH' || code === 'ECONNRESET') return 'connection_failed'
  if (typeof code === 'string' && /TLS|CERT|SSL|SELF_SIGNED|UNABLE_TO_VERIFY/.test(code)) return 'tls_error'
  return 'challenge_failed'
}

export function publicAddress(address: string) {
  const ip = ipaddr.parse(address)
  if (ip.range() !== 'unicast') return false
  if (ip instanceof ipaddr.IPv4) {
    return !['192.88.99.0/24', '192.0.0.0/24', '168.63.129.16/32'].some((range) =>
      ip.match(ipaddr.IPv4.parseCIDR(range)),
    )
  }
  return (
    ip.match(ipaddr.IPv6.parseCIDR('2000::/3')) &&
    !['2001::/23', '2002::/16', '3fff::/20'].some((range) => ip.match(ipaddr.IPv6.parseCIDR(range)))
  )
}

export function destination(raw: string) {
  const url = new URL(raw)
  if (url.protocol !== 'https:' || url.username || url.password || raw.includes('#') || url.port === '0')
    throw new Error('Invalid webhook URL')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (isIP(host) && !publicAddress(host)) throw new NonPublicDestination('Non-public destination')
  return { url, host }
}

export function headers(subscriptionId: string, secrets: string[], id: string, body: string, now: number) {
  const timestamp = String(Math.floor(now / 1000))
  const signatures = secrets.map(
    (secret) =>
      'v1,' +
      createHmac('sha256', Buffer.from(secret.slice(6), 'base64'))
        .update([id, timestamp, body].join('.'))
        .digest('base64'),
  )
  return {
    'Content-Type': 'application/json',
    'webhook-id': id,
    'webhook-timestamp': timestamp,
    'webhook-signature': signatures.join(' '),
    'X-MCP-Subscription-Id': subscriptionId,
  }
}

export type DnsTrace = { dns?: 'system' | 'doh' }
export type Send = (
  raw: string,
  body: string,
  signed: ReturnType<typeof headers>,
  signal: AbortSignal,
  verify: boolean,
  trace?: DnsTrace,
) => Promise<{ status: number; text?: string }>

type Address = { address: string; family: number }
// No range-specific exceptions: a fake-IP proxy using non-public space is handled by the
// DoH fallback; one that fakes public space is indistinguishable from a real answer.
function permittedAnswer({ address }: Address) {
  return publicAddress(address)
}

export function createPost(
  doh: (host: string, signal: AbortSignal) => Promise<Address[]> = createDoh(),
  system = (host: string) => lookup(host, { all: true }),
): Send {
  return async (raw, body, signed, signal, verify, trace = {}) => {
    const { url, host } = destination(raw)
    signal.throwIfAborted()
    const family = isIP(host)
    if (family) return dial(url, { address: host, family }, body, signed, signal, verify)
    trace.dns = 'system'
    const answers = await system(host)
    signal.throwIfAborted()
    let pin = answers.find(permittedAnswer)
    if (!pin && answers.length) {
      trace.dns = 'doh'
      const verified = await doh(host, signal)
      signal.throwIfAborted()
      pin = verified.find(permittedAnswer)
    }
    if (!pin) throw new NonPublicDestination('Non-public destination')
    return dial(url, pin, body, signed, signal, verify)
  }
}

export const post = createPost()

// A new TLS connection per POST. Node verifies the URL hostname against the
// certificate, while the custom lookup returns only a previously checked IP.
function dial(
  url: URL,
  pin: Address,
  body: string,
  signed: ReturnType<typeof headers>,
  signal: AbortSignal,
  verify: boolean,
): ReturnType<Send> {
  return new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        method: 'POST',
        signal,
        headers: signed,
        agent: false,
        rejectUnauthorized: true,
        family: pin.family,
        lookup: (_name, _options, cb) => cb(null, pin.address, pin.family),
      },
      (response) => {
        const status = response.statusCode ?? 0
        if (!verify || status < 200 || status >= 300) {
          resolve({ status })
          response.destroy()
          return
        }
        let text = ''
        response.setEncoding('utf8')
        response.on('error', reject)
        response.on('data', (chunk) => {
          text += chunk
          if (text.length > 4096) response.destroy(new Error('Oversized challenge response'))
        })
        response.on('end', () => resolve({ status, text }))
      },
    )
    req.on('error', reject)
    req.end(body)
  })
}

// Cover both DNS resolution and connection time. Late DNS results cannot dial
// because post checks the signal again after resolving.
export function bounded(send: Send, ...args: Parameters<Send>): ReturnType<Send> {
  const signal = args[3]
  signal.throwIfAborted()
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason)
    signal.addEventListener('abort', abort, { once: true })
    send(...args)
      .then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', abort))
  })
}
