import { networkInterfaces } from 'node:os'
import { isIP } from 'node:net'
import { existsSync } from 'node:fs'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import type { IncomingMessage } from 'node:http'
import ip from 'ipaddr.js'
import { z } from 'zod'
import defaults from './defaults.json'

export const settings = z.object({
  port: z.number().int().min(1024).max(65535),
  vpn: z.boolean(),
  internet: z.boolean(),
  origin: z.string().trim().max(512),
  proxy: z.string().trim().max(64),
  hosts: z.string().default(''),
  projects: z.string().default(''),
  policy: z.enum(['read', 'dispatch', 'full']),
  parallelism: z.number().int().min(1).max(12),
})
export type Config = z.infer<typeof settings>
export function config(input: unknown) {
  const c = settings.parse({
    ...defaults,
    ...(input as object),
  })
  if (c.internet) {
    const url = new URL(c.origin)
    if (url.protocol !== 'https:' || url.origin !== c.origin || (c.proxy && !isIP(c.proxy)))
      throw Error('Invalid proxy settings')
  }
  return c
}
export interface Adapter {
  addr: string
  prefix: number
  kind: 'lan' | 'vpn' | 'unknown'
  tailscale?: boolean
}
const normalize = (s: string) => ip.process(s.split('%')[0]).toString()
export async function adapters(): Promise<Adapter[]> {
  let physical: string[] = []
  if (process.platform === 'win32') {
    try {
      physical = (
        await promisify(execFile)(
          'powershell.exe',
          [
            '-NoProfile',
            '-NonInteractive',
            '-Command',
            'Get-NetAdapter -Physical | Select-Object -ExpandProperty Name',
          ],
          { timeout: 8000, windowsHide: true },
        )
      ).stdout
        .trim()
        .split(/\r?\n/)
    } catch {}
  }
  return Object.entries(networkInterfaces()).flatMap(([name, rows]) =>
    (rows ?? [])
      .filter((r) => !r.internal && r.cidr)
      .map((r): Adapter => ({
        tailscale: /^tailscale/i.test(name),
        addr: normalize(r.address),
        prefix: Number(r.cidr!.split('/')[1]),
        kind: /wireguard|tailscale|zerotier|openvpn|^(?:utun|tun|tap|wg|zt|ppp)\d*|vpn|warp/i.test(name)
          ? 'vpn'
          : physical.includes(name) ||
              existsSync('/sys/class/net/' + name + '/device') ||
              (process.platform === 'darwin' && /^en\d+$/.test(name))
            ? 'lan'
            : 'unknown',
      })),
  )
}
export function route(req: IncomingMessage, c: Config, interfaces: Adapter[], viaTunnel = false) {
  const peer = normalize(req.socket.remoteAddress!),
    dest = normalize(req.socket.localAddress!)
  const host = req.headers.host
  const local = ip.parse(peer).range() === 'loopback' && ip.parse(dest).range() === 'loopback'
  if (viaTunnel) {
    if (!local || peer !== '127.0.0.1' || dest !== '127.0.0.1' || host !== '127.0.0.1:' + c.port) return
    const base = 'http://' + host
    if (
      req.headers.origin !== undefined &&
      ![base, 'https://chatgpt.com', 'https://api.openai.com'].includes(req.headers.origin)
    )
      return
    // The peer is the tunnel runtime, never a public reverse proxy. Ignore its
    // forwarded metadata entirely and keep the fixed local resource origin.
    return { base, source: peer, secure: true }
  }
  const forwarded = Object.keys(req.headers).some((k) => k === 'forwarded' || k.startsWith('x-forwarded-'))
  let base: string,
    source = peer
  if (forwarded) {
    const f = req.headers['x-forwarded-for']
    if (
      !c.internet ||
      (c.proxy ? peer !== normalize(c.proxy) : !local) ||
      host !== new URL(c.origin).host ||
      req.headers['x-forwarded-proto'] !== 'https' ||
      typeof f !== 'string' ||
      !isIP(f) ||
      req.headers.forwarded ||
      (req.headers['x-forwarded-host'] && req.headers['x-forwarded-host'] !== host)
    )
      return
    base = c.origin
    source = normalize(f)
  } else {
    const literal = (isIP(dest) === 6 ? '[' + dest + ']' : dest) + ':' + c.port
    if (host !== literal && !(local && host === 'localhost:' + c.port)) return
    if (!local) {
      const a = interfaces.find((i) => i.addr === dest)
      if (!a || a.kind === 'unknown' || (a.kind === 'vpn' && !c.vpn)) return
      const from = ip.parse(peer),
        to = ip.parse(dest)
      if (from.kind() !== to.kind() || !a.prefix) return
      // Point-to-point Tailscale adapters advertise /32 and /128 on the host.
      const tail =
        a.kind === 'vpn' &&
        a.tailscale &&
        [from, to].every((x) =>
          x instanceof ip.IPv4
            ? x.match(ip.IPv4.parseCIDR('100.64.0.0/10'))
            : x.match(ip.IPv6.parseCIDR('fd7a:115c:a1e0::/48')),
        )
      if (!tail && !from.match(to, a.prefix)) return
    }
    base = 'http://' + host
  }
  if (req.headers.origin !== undefined && req.headers.origin !== base) return
  return { base, source, secure: local || forwarded }
}
