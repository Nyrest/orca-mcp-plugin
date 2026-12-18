import { randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import type { ServerResponse } from 'node:http'
import type { Actor, Scope, Store } from './types'
import { catalogs, format, negotiate } from './i18n'
import type { Config } from './network'
export const random = () => randomBytes(32).toString('base64url')
const hash = (s: string) => createHash('sha256').update(s).digest('base64url')
const equal = (a: string, b: string) => timingSafeEqual(Buffer.from(hash(a)), Buffer.from(hash(b)))
const scopes: Scope[] = ['read', 'dispatch', 'approval', 'terminal', 'destructive']
const permitted = (c: Config) => scopes.slice(0, c.policy === 'full' ? 5 : c.policy === 'dispatch' ? 2 : 1)
const matches = (list: string, id: string) =>
  !list.trim() || list.split(',').some((x) => x.trim() === id && id !== '')
type Grant = {
  id: string
  client: string
  base: string
  scopes: Scope[]
  expiry: number
  access: string
  refresh: string
  until: number
  epoch: string
}
type Request = {
  client: string
  base: string
  scopes: Scope[]
  redirect: string
  challenge: string
  state: string
  expires: number
  epoch: string
}
type Client = { id: string; uris: string[]; base: string }
const escapeHtml = (s: string) =>
  s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
function redirectAllowed(s: string) {
  try {
    const u = new URL(s)
    return (
      !u.hash &&
      !u.username &&
      !u.password &&
      u.href === s &&
      (s === 'https://chatgpt.com/connector_platform_oauth_redirect' ||
        /^https:\/\/chatgpt\.com\/connector\/oauth\/[A-Za-z0-9_-]+$/.test(s) ||
        (u.protocol === 'http:' && ['127.0.0.1', '[::1]', 'localhost'].includes(u.hostname)))
    )
  } catch {
    return false
  }
}
export class Auth {
  private key = ''
  private epoch = ''
  private clients: Client[] = []
  private grants: Grant[] = []
  private forms = new Map<string, Request>()
  private codes = new Map<string, Request>()
  private rates = new Map<string, { until: number; n: number }>()
  private writes = Promise.resolve()
  constructor(
    private store: Store,
    private secrets: Store,
    private config: () => Config,
  ) {}
  async init() {
    const saved = await this.secrets.get<{ key: string; epoch: string } | null>('credential', null)
    if (saved) {
      this.key = saved.key
      this.epoch = saved.epoch
    } else await this.change(random())
    this.clients = await this.store.get('clients', [])
    this.grants = (await this.store.get<Grant[]>('grants', [])).filter(
      (g) => g.epoch === this.epoch && g.until > Date.now(),
    )
  }
  private save() {
    const next = this.writes.then(async () => {
      await this.store.set('grants', this.grants)
    })
    this.writes = next.catch(() => {})
    return next
  }
  async change(key: string) {
    const epoch = random()
    await this.secrets.set('credential', { key, epoch })
    this.key = key
    this.epoch = epoch
    this.tunnel = undefined
    this.grants = []
    this.forms.clear()
    this.codes.clear()
    await this.save()
  }
  tunnel?: { owner: string; token: string }
  generation() {
    return this.epoch
  }
  copy() {
    return this.key
  }
  actor = (id: string): Actor | undefined => {
    const g = this.grants.find((g) => g.id === id && g.until > Date.now() && g.epoch === this.epoch)
    if (!this.key || (!g && id !== this.epoch && id !== this.tunnel?.owner)) return
    return {
      id,
      scopes: permitted(this.config()).filter((s) => !g || g.scopes.includes(s)),
      allowed: (h, p) =>
        matches(this.config().hosts, h) && (p === undefined || matches(this.config().projects, p)),
    }
  }
  authenticate(header: string | undefined, base: string) {
    const bearer = header?.match(/^Bearer ([\w.-]{32,256})$/i)?.[1]
    if (!bearer || !this.key) return
    if (
      this.tunnel?.token &&
      base === 'http://127.0.0.1:' + this.config().port &&
      equal(this.tunnel.token, bearer)
    )
      return this.actor(this.tunnel.owner)
    if (equal(this.key, bearer)) return this.actor(this.epoch)
    const g = this.grants.find((g) => g.expiry > Date.now() && g.base === base && g.access === hash(bearer))
    if (g) return this.actor(g.id)
  }
  limit(source: string) {
    const now = Date.now()
    for (const [k, v] of this.rates) if (v.until < now) this.rates.delete(k)
    if (this.rates.size >= 4096) return false
    const bucket = this.rates.get(source) ?? { n: 0, until: now + 60000 }
    this.rates.set(source, bucket)
    return ++bucket.n <= 40
  }
  async oauth(base: string, url: URL, method: string, body: string, res: ServerResponse) {
    const path = url.pathname,
      resource = base + '/mcp',
      available = permitted(this.config())
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader('X-Content-Type-Options', 'nosniff')
    const json = (status: number, obj: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(obj))
    }
    const fail = (error = 'invalid_request') => json(400, { error })
    if (
      method === 'GET' &&
      ['/.well-known/oauth-protected-resource', '/.well-known/oauth-protected-resource/mcp'].includes(path)
    )
      return json(200, {
        resource,
        authorization_servers: [base],
        scopes_supported: available,
        bearer_methods_supported: ['header'],
      })
    if (method === 'GET' && path === '/.well-known/oauth-authorization-server')
      return json(200, {
        issuer: base,
        authorization_endpoint: base + '/authorize',
        token_endpoint: base + '/token',
        registration_endpoint: base + '/register',
        revocation_endpoint: base + '/revoke',
        authorization_response_iss_parameter_supported: true,
        scopes_supported: available,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        token_endpoint_auth_methods_supported: ['none'],
        code_challenge_methods_supported: ['S256'],
      })
    if (method === 'POST' && path === '/register') {
      const data = JSON.parse(body),
        uris: unknown = data?.redirect_uris
      if (
        !Array.isArray(uris) ||
        !uris.length ||
        uris.length > 8 ||
        !uris.every((x) => typeof x === 'string' && x.length < 512 && redirectAllowed(x))
      )
        return fail('invalid_redirect_uri')
      const found = this.clients.find(
        (c) => c.base === base && JSON.stringify(c.uris) === JSON.stringify(uris),
      )
      const id = found?.id ?? random()
      if (!found) {
        if (this.clients.length >= 128) return fail('registration_limit')
        this.clients.push({ id, base, uris })
        await this.store.set('clients', this.clients)
      }
      return json(201, {
        client_id: id,
        redirect_uris: uris,
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
      })
    }
    const p = method === 'GET' ? url.searchParams : new URLSearchParams(body)
    if (
      [...p.keys()].some((k) => p.getAll(k).length > 1) ||
      (p.has('resource') && p.get('resource') !== resource)
    )
      return fail()
    const client = p.get('client_id') ?? '',
      redirect = p.get('redirect_uri') ?? '',
      now = Date.now()
    for (const map of [this.forms, this.codes]) for (const [k, v] of map) if (v.expires < now) map.delete(k)
    if (method === 'GET' && path === '/authorize') {
      const challenge = p.get('code_challenge') ?? ''
      if (
        !this.clients.some((c) => c.id === client && c.base === base && c.uris.includes(redirect)) ||
        p.get('response_type') !== 'code' ||
        p.get('code_challenge_method') !== 'S256' ||
        !/^[-_a-zA-Z0-9]{43}$/.test(challenge) ||
        this.forms.size >= 256
      )
        return fail()
      const requested = (p.get('scope') || 'read').split(' ') as Scope[]
      if (requested.some((s) => !available.includes(s))) return fail('invalid_scope')
      const nonce = random()
      this.forms.set(nonce, {
        client,
        base,
        scopes: requested,
        redirect,
        challenge,
        state: p.get('state') ?? '',
        expires: now + 300000,
        epoch: this.epoch,
      })
      const locale = negotiate(res.req.headers['accept-language'])
      const t = catalogs[locale].auth
      const returnTo = format(escapeHtml(t.returnTo), {
        client: '<strong>' + escapeHtml(redirect) + '</strong>',
      })
      const allowAccess = format(escapeHtml(t.allowAccess), {
        scopes: '<strong>' + escapeHtml(requested.join(', ')) + '</strong>',
      })
      res.writeHead(200, {
        Vary: 'Accept-Language',
        'Content-Language': locale,
        'Content-Type': 'text/html; charset=utf-8',
        'Content-Security-Policy':
          "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; style-src 'unsafe-inline'",
      })
      res.end(
        `<!doctype html><html lang="${locale}"><meta name="viewport" content="width=device-width"><title>${escapeHtml(t.title)}</title><style>body{font:16px/1.55 system-ui;max-width:28rem;margin:10vh auto;padding:1rem;overflow-wrap:anywhere;color:#192832}input,button{font:inherit;display:block;padding:.6rem;width:100%;box-sizing:border-box;margin:.6rem 0}button{background:#125f58;color:white;border:none;border-radius:.4rem}</style><h1>${escapeHtml(t.heading)}</h1><p>${returnTo}</p><p>${allowAccess}</p><form method="post" action="/authorize"><input type="hidden" name="nonce" value="${nonce}"><label>${escapeHtml(t.keyLabel)}<input type="password" name="key" autocomplete="off" required></label><button>${escapeHtml(t.button)}</button></form></html>`,
      )
      return
    }
    if (method === 'POST' && path === '/authorize') {
      const nonce = p.get('nonce') ?? '',
        r = this.forms.get(nonce)
      this.forms.delete(nonce)
      if (!r || r.base !== base || !this.key || !equal(this.key, p.get('key') ?? ''))
        return fail('access_denied')
      const code = random(),
        target = new URL(r.redirect)
      this.codes.set(code, { ...r, expires: now + 60000 })
      target.searchParams.set('iss', base)
      target.searchParams.set('code', code)
      if (r.state) target.searchParams.set('state', r.state)
      res.writeHead(303, { Location: target.href })
      res.end()
      return
    }
    if (method === 'POST' && path === '/revoke') {
      const digest = hash(p.get('token') ?? '')
      this.grants = this.grants.filter(
        (g) => g.base !== base || (g.refresh !== digest && g.access !== digest),
      )
      await this.save()
      return json(200, {})
    }
    if (method !== 'POST' || path !== '/token') return json(404, { error: 'not_found' })
    const access = random(),
      refresh = random(),
      expiry = now + 3600000
    let grant: Grant
    this.grants = this.grants.filter((g) => g.until > now)
    if (p.get('grant_type') === 'authorization_code') {
      const code = p.get('code') ?? '',
        r = this.codes.get(code),
        verifier = p.get('code_verifier') ?? ''
      this.codes.delete(code)
      if (
        !r ||
        r.base !== base ||
        r.client !== client ||
        r.redirect !== redirect ||
        !/^[-._~\w]{43,128}$/.test(verifier) ||
        hash(verifier) !== r.challenge ||
        this.grants.length >= 128
      )
        return fail('invalid_grant')
      grant = {
        id: random(),
        epoch: r.epoch,
        client,
        base,
        scopes: r.scopes,
        until: now + 30 * 86400000,
        expiry,
        access: hash(access),
        refresh: hash(refresh),
      }
      this.grants.push(grant)
    } else if (p.get('grant_type') === 'refresh_token') {
      const prev = this.grants.find(
        (g) => g.client === client && g.base === base && g.refresh === hash(p.get('refresh_token') ?? ''),
      )
      if (!prev) return fail('invalid_grant')
      grant = prev
      Object.assign(grant, {
        expiry: Math.min(expiry, prev.until),
        access: hash(access),
        refresh: hash(refresh),
      })
    } else return fail('unsupported_grant_type')
    await this.save()
    return json(200, {
      access_token: access,
      refresh_token: refresh,
      token_type: 'Bearer',
      expires_in: Math.floor((grant.expiry - now) / 1000),
      scope: grant.scopes.join(' '),
    })
  }
}
