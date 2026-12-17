import { createHmac } from 'node:crypto'
import { lookup } from 'node:dns/promises'
import { request } from 'node:https'
import { isIP } from 'node:net'
import ipaddr from 'ipaddr.js'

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
  if (isIP(host) && !publicAddress(host)) throw new Error('Non-public destination')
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

export type Send = (
  raw: string,
  body: string,
  signed: ReturnType<typeof headers>,
  signal: AbortSignal,
  verify: boolean,
) => Promise<{ status: number; text?: string }>

// A new TLS connection per POST. Node verifies the URL hostname against the
// certificate, while the custom lookup returns only a previously checked IP.
export const post: Send = async (raw, body, signed, signal, verify) => {
  const { url, host } = destination(raw)
  signal.throwIfAborted()
  const answers = await lookup(host, { all: true })
  signal.throwIfAborted()
  if (!answers.length || answers.some((a) => !publicAddress(a.address)))
    throw new Error('Non-public destination')
  const pin = answers[0]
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
