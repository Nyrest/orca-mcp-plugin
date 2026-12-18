import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { McpError } from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'
import type { Actor, Context, Signal, Tool } from '../types'
import {
  catalog,
  digest,
  eventData,
  EventError,
  identity,
  list,
  parse,
  subscribe,
  unsubscribe,
  type Filters,
  type Payload,
} from './protocol'
import { snapshot } from './state'
import { bounded, callbackReason, headers, post, type DnsTrace, type Send } from './webhook'

interface Subscription {
  id: string
  owner: string
  name: string
  filters: Filters
  url: string
  secret: string
  previous?: { secret: string; until: number }
  expires: number
  lastAck: string
}
interface Occurrence {
  eventId: string
  name: string
  timestamp: string
  data: Payload
}
interface Delivery {
  subscriptionId: string
  event: Occurrence & { cursor: string }
  due: number
  attempts: number
}
interface Failure {
  owner: string
  subscriptionId: string
  eventId: string
  timestamp: string
  status: number
  attempts: number
  hostId: string
  projectId?: string
  name: string
}
interface State {
  subs: Record<string, Subscription>
  queue: Delivery[]
  failed: Failure[]
  base: string
  seed: string
  history: { event: Occurrence; owner?: string }[]
}

const DAY = 86_400_000
function remove(state: State, id: string) {
  delete state.subs[id]
  state.queue = state.queue.filter((item) => item.subscriptionId !== id)
}
function canRead(actor: Actor | undefined, name: string, scope: Filters) {
  if (!actor?.scopes.includes('read')) return false
  if (!scope.hostId) return true
  const project = scope.projectId ?? (name.startsWith('agent.') && 'state' in scope ? '' : undefined)
  return actor.allowed(scope.hostId, project)
}
function matches(filters: Filters, data: Payload) {
  return Object.entries(filters).every(([key, value]) => data[key as keyof Filters] === value)
}
function cursor(state: State, sub: Subscription, eventId: string) {
  return digest(state.seed, sub.id, eventId)
}
function deny(): never {
  throw new EventError(-32003, 'Event access denied', 'access_denied')
}
function callbackError(reason: string) {
  return new EventError(-32015, 'CallbackEndpointError', reason)
}
function callbackHost(url: unknown) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) return '-'
  const host = URL.parse(url)?.hostname
  return host && /^[a-z0-9.:[\]-]{1,253}$/i.test(host) ? host : '-'
}
function accepted(status: number) {
  return status >= 200 && status < 300
}

export async function createEvents(ctx: Context, send: Send = post, now: () => number = Date.now) {
  const db = await snapshot<State>(ctx, {
    subs: {},
    queue: [],
    failed: [],
    base: randomUUID(),
    seed: randomUUID(),
    history: [],
  })
  const verified = new Map<string, number>()
  type Challenge = { controller: AbortController; pending: Promise<void>; trace: DnsTrace }
  const verifying = new Map<string, Challenge>()
  const active = new Map<string, { controller: AbortController; data: Payload }>()
  // Each register call owns a distinct sub object, even when the ID is reused.
  const challenges = new Map<Subscription, Challenge>()
  const registrations = new Set<Subscription>()
  const stop = new AbortController()
  const closing = AbortSignal.any([stop.signal, ctx.signal])
  let storageError = false
  let lastSubscribeError = ''
  let lastCallback = ''

  function audit(message: string, url: unknown, trace: DnsTrace) {
    const line = message + ' host=' + callbackHost(url) + (trace.dns ? ' dns: ' + trace.dns : '')
    try {
      ctx.orca?.log?.(line)
    } catch {
      // Keep the diagnostics panel available even if the host logger fails.
    }
    return line
  }

  function enqueue(state: State, sub: Subscription, event: Occurrence, owner?: string) {
    if (sub.expires <= now() || sub.name !== event.name || (owner !== undefined && owner !== sub.owner))
      return
    if (!matches(sub.filters, event.data) || !canRead(ctx.actor(sub.owner), event.name, event.data)) return
    state.queue.push({
      subscriptionId: sub.id,
      attempts: 0,
      due: now(),
      event: { ...event, cursor: cursor(state, sub, event.eventId) },
    })
  }

  let paused = false
  function pause(value: boolean) {
    paused = value
    if (!value) return
    for (const { controller } of active.values()) controller.abort()
    for (const { controller } of challenges.values()) controller.abort()
  }
  async function verify(sub: Subscription, trace: DnsTrace) {
    if (paused) throw callbackError('paused')
    // Verification establishes receiver consent for this principal and URL.
    // Different events and replacement signing keys share that consent.
    const key = digest(sub.owner, sub.url)
    for (const [k, t] of verified) if (t <= now()) verified.delete(k)
    if (verified.has(key)) return
    if (challenges.size >= 8 || [...challenges.keys()].some((other) => other.id === sub.id))
      throw callbackError('busy')
    let check = verifying.get(key)
    if (!check || check.controller.signal.aborted) {
      const controller = new AbortController()
      const pending = challengeEndpoint(sub, controller, key, trace).finally(() => {
        if (verifying.get(key)?.controller === controller) verifying.delete(key)
      })
      check = { controller, pending, trace }
      verifying.set(key, check)
    }
    challenges.set(sub, check)
    try {
      await check.pending
      if (challenges.get(sub) !== check || check.controller.signal.aborted || closing.aborted)
        throw callbackError('cancelled')
    } finally {
      trace.dns = check.trace.dns
      if (challenges.get(sub) === check) challenges.delete(sub)
    }
  }

  async function challengeEndpoint(
    sub: Subscription,
    controller: AbortController,
    key: string,
    trace: DnsTrace,
  ) {
    const deadline = AbortSignal.timeout(10_000)
    const signal = AbortSignal.any([closing, controller.signal, deadline])
    try {
      const challenge = randomBytes(32).toString('base64url')
      const body = JSON.stringify({ type: 'verification', challenge })
      const signed = headers(sub.id, [sub.secret], 'msg_verification_' + randomUUID(), body, now())
      const { status, text } = await bounded(send, sub.url, body, signed, signal, true, trace)
      if (status >= 300 && status < 400) throw callbackError('redirect_blocked')
      if (status >= 400 && status < 500) throw callbackError('http_4xx')
      if (status >= 500) throw callbackError('http_5xx')
      if (!accepted(status) || !text) throw new Error()
      const echo: unknown = JSON.parse(text).challenge
      if (
        typeof echo !== 'string' ||
        Buffer.byteLength(echo) !== challenge.length ||
        !timingSafeEqual(Buffer.from(echo), Buffer.from(challenge))
      )
        throw new Error()
      if (verifying.get(key)?.controller === controller && !signal.aborted) {
        if (verified.size >= 256) verified.clear()
        verified.set(key, now() + 300_000)
      }
      lastCallback = audit('verification ok', sub.url, trace)
    } catch (error) {
      if (error instanceof EventError) throw error
      throw callbackError(deadline.aborted ? 'timeout' : signal.aborted ? 'cancelled' : callbackReason(error))
    }
  }

  async function handle(method: string, params: unknown, actor: Actor): Promise<Record<string, unknown>> {
    if (method === 'events/subscribe') {
      const trace: DnsTrace = {}
      try {
        return await register(params, actor, trace)
      } catch (error) {
        const failure =
          error instanceof EventError
            ? error
            : new EventError(-32603, 'Subscription failed', closing.aborted ? 'closing' : 'internal_error')
        const url = (params as { delivery?: { url?: unknown } } | null)?.delivery?.url
        lastSubscribeError = audit(`events/subscribe ${failure.code} ${failure.reason}`, url, trace)
        throw failure
      }
    }
    closing.throwIfAborted()
    if (!actor.scopes.includes('read')) deny()
    if (method === 'events/list') {
      parse(list, params ?? {})
      return { events: catalog }
    }
    if (method === 'events/unsubscribe') {
      const input = parse(unsubscribe, params)
      const id = identity(actor.id, input)
      const key = digest(actor.id, input.delivery.url)
      // Invalidate every earlier attempt, including renewals that skipped the challenge.
      if (db.read().subs[id]) verified.delete(key)
      for (const sub of registrations) {
        if (sub.id !== id) continue
        registrations.delete(sub)
        verified.delete(key)
        const check = challenges.get(sub)
        if (!check) continue
        challenges.delete(sub)
        // Other subscriptions can finish this check, but new calls must start fresh.
        if (verifying.get(key) === check) verifying.delete(key)
        if (![...challenges.values()].includes(check)) check.controller.abort()
      }
      active.get(id)?.controller.abort()
      await db.change((state) => remove(state, id))
      // A drain could have started against the old snapshot during the storage write.
      active.get(id)?.controller.abort()
      return {}
    }
    throw new McpError(-32601, 'Unknown events method')
  }

  async function register(params: unknown, actor: Actor, trace: DnsTrace) {
    closing.throwIfAborted()
    if (!actor.scopes.includes('read')) deny()
    const input = parse(subscribe, params)
    const id = identity(actor.id, input)
    const sub: Subscription = {
      id,
      owner: actor.id,
      name: input.name,
      filters: input.arguments,
      url: input.delivery.url,
      secret: input.delivery.secret,
      expires: 0,
      lastAck: '',
    }
    if (!canRead(actor, sub.name, sub.filters)) deny()
    if (!db.read().subs[id] && Object.keys(db.read().subs).length >= 128)
      throw new EventError(-32000, 'Subscription capacity reached', 'capacity_reached')
    registrations.add(sub)
    try {
      await verify(sub, trace)
      return await commit(sub, input)
    } finally {
      registrations.delete(sub)
    }
  }

  async function commit(sub: Subscription, input: z.infer<typeof subscribe>) {
    const { id } = sub
    let truncated = false
    await db
      .change((state) => {
        closing.throwIfAborted()
        if (!registrations.has(sub)) throw callbackError('cancelled')
        if (!canRead(ctx.actor(sub.owner), sub.name, sub.filters)) deny()
        if (!state.subs[id] && Object.keys(state.subs).length >= 128)
          throw new EventError(-32000, 'Subscription capacity reached', 'capacity_reached')
        const old = state.subs[id]
        sub.expires = now() + Math.min(input.ttlMs ?? DAY, 7 * DAY)
        if (old && old.expires > now()) {
          sub.previous =
            old.secret === sub.secret ? old.previous : { secret: old.secret, until: now() + 300_000 }
          sub.lastAck = old.lastAck
        } else {
          if (old) remove(state, id)
          sub.lastAck = cursor(state, sub, state.history.at(-1)?.event.eventId ?? state.base)
          if (input.cursor) {
            // A cursor is bound to one principal, destination and exact filter set.
            // Resume only a known cursor. Never leak history for a guessed value.
            const positions = [state.base, ...state.history.map((record) => record.event.eventId)]
            const from = positions.findIndex((pos) => cursor(state, sub, pos) === input.cursor)
            if (from < 0) truncated = true
            else {
              sub.lastAck = input.cursor
              for (const { event, owner } of state.history.slice(from)) {
                if (state.failed.some((f) => f.subscriptionId === id && f.eventId === event.eventId)) continue
                enqueue(state, sub, event, owner)
              }
            }
          }
        }
        state.subs[id] = sub
      })
      .catch((error) => {
        if (error instanceof EventError || closing.aborted) throw error
        throw new EventError(-32603, 'Subscription storage failed', 'storage_failed')
      })
    return { id, refreshBefore: new Date(sub.expires).toISOString(), cursor: sub.lastAck, truncated }
  }

  async function publish(signal: Signal) {
    const { name, data } = eventData(signal)
    const eventId =
      'evt_' +
      digest(
        name,
        signal.owner,
        signal.hostId,
        signal.projectId,
        signal.jobId,
        signal.sessionId,
        signal.dedupKey ?? randomUUID(),
      )
    const at = signal.occurredAt ?? now()
    const event = { eventId, name, data, timestamp: new Date(at).toISOString() }
    await db.change((state) => {
      if (
        state.history.some((record) => record.event.eventId === eventId) ||
        state.queue.some((item) => item.event.eventId === eventId)
      )
        return
      state.history.push({ event, owner: signal.owner })
      if (state.history.length > 256) state.base = state.history.shift()!.event.eventId
      for (const sub of Object.values(state.subs)) enqueue(state, sub, event, signal.owner)
    })
  }

  async function deliver(item: Delivery) {
    const { subscriptionId: id, event } = item
    const sub = db.read().subs[id]
    if (paused || !sub || sub.expires <= now() || closing.aborted) return
    if (!canRead(ctx.actor(sub.owner), sub.name, event.data)) {
      await db.change((state) => {
        state.queue = state.queue.filter((x) => x.subscriptionId !== id || x.event.eventId !== event.eventId)
      })
      return
    }
    const controller = new AbortController()
    active.set(id, { controller, data: event.data })
    const deadline = AbortSignal.timeout(Math.max(1, Math.min(10_000, sub.expires - now())))
    const signal = AbortSignal.any([closing, controller.signal, deadline])
    const keys = [sub.secret]
    if (sub.previous && sub.previous.until > now()) keys.push(sub.previous.secret)
    const body = JSON.stringify(event)
    let status = 0
    const trace: DnsTrace = {}
    let outcome: string
    try {
      const signed = headers(id, keys, event.eventId, body, now())
      status = (await bounded(send, sub.url, body, signed, signal, false, trace)).status
      outcome = accepted(status) ? 'ok' : 'http_' + status
    } catch (error) {
      if (closing.aborted || controller.signal.aborted) return
      outcome = deadline.aborted ? 'timeout' : callbackReason(error)
    } finally {
      active.delete(id)
    }
    lastCallback = audit('delivery ' + outcome, sub.url, trace)
    await db.change((state) => {
      const current = state.subs[id]
      const index = state.queue.findIndex((x) => x.subscriptionId === id && x.event.eventId === event.eventId)
      if (!current || index < 0) return
      const entry = state.queue[index]
      entry.attempts++
      if (accepted(status)) current.lastAck = event.cursor
      else if ((!status || status >= 500 || [408, 425, 429].includes(status)) && entry.attempts < 9) {
        entry.due = now() + 2000 * 2 ** (entry.attempts - 1)
        return
      } else {
        state.failed.unshift({
          subscriptionId: id,
          eventId: event.eventId,
          owner: sub.owner,
          timestamp: event.timestamp,
          status,
          attempts: entry.attempts,
          hostId: event.data.hostId,
          projectId: event.data.projectId,
          name: event.name,
        })
        state.failed = state.failed.slice(0, 128)
        if (status === 410) remove(state, id)
      }
      if (state.subs[id]) state.queue.splice(index, 1)
    })
  }

  function stale(sub: Subscription) {
    return sub.expires <= now() || !canRead(ctx.actor(sub.owner), sub.name, sub.filters)
  }
  async function pump() {
    if (paused || closing.aborted) return
    if (
      Object.values(db.read().subs).some((sub) => stale(sub) || (sub.previous && sub.previous.until <= now()))
    ) {
      await db.change((state) => {
        for (const sub of Object.values(state.subs)) {
          if (stale(sub)) remove(state, sub.id)
          else if (sub.previous && sub.previous.until <= now()) delete sub.previous
        }
      })
    }
    const visited = new Set<string>()
    const batch: Promise<void>[] = []
    for (const item of db.read().queue) {
      if (visited.has(item.subscriptionId)) continue
      visited.add(item.subscriptionId)
      if (item.due <= now()) batch.push(deliver(item))
      if (batch.length === 6) break
    }
    const results = await Promise.allSettled(batch)
    storageError = results.some((r) => r.status === 'rejected')
  }
  let running: Promise<void> | undefined
  function drain() {
    // A previous batch may still be waiting on DNS or TLS during revocation.
    for (const [id, { controller, data }] of active) {
      const sub = db.read().subs[id]
      if (!sub || sub.expires <= now() || !canRead(ctx.actor(sub.owner), sub.name, data)) controller.abort()
    }
    return (running ??= pump().finally(() => {
      running = undefined
    }))
  }
  const timer = setInterval(() => {
    void drain().catch(() => {
      storageError = true
    })
  }, 1000)
  timer.unref?.()
  closing.addEventListener('abort', () => clearInterval(timer), { once: true })
  async function close() {
    stop.abort()
    clearInterval(timer)
    await running
    await db.flush()
  }
  function diagnostics() {
    const s = db.read()
    return (
      Object.keys(s.subs).length +
      ' subscriptions, ' +
      s.queue.length +
      ' queued, ' +
      s.failed.length +
      ' failed deliveries' +
      (storageError ? ' (storage failure)' : '') +
      (lastCallback ? '\nLast callback: ' + lastCallback : '') +
      (lastSubscribeError ? '\nLast failure: ' + lastSubscribeError : '')
    )
  }
  const tools: Tool[] = [
    {
      name: 'event_failures',
      scope: 'read',
      idempotent: true,
      description: 'Inspect recent failed webhook deliveries. Status zero means no HTTP response.',
      schema: z.strictObject({ offset: z.number().int().nonnegative().default(0) }),
      async run({ offset }, actor) {
        const rows = db
          .read()
          .failed.filter(
            (f) =>
              f.owner === actor.id &&
              actor.allowed(f.hostId, f.projectId ?? (f.name.startsWith('agent.') ? '' : undefined)),
          )
        return {
          failures: rows.slice(offset, offset + 20).map(({ owner, ...rest }) => rest),
          nextOffset: rows.length > offset + 20 ? offset + 20 : null,
        }
      },
    },
  ]
  return { handle, publish, close, diagnostics, tools, drain, pause }
}
