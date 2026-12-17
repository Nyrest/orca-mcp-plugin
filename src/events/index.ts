import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { McpError } from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'
import type { Actor, Context, Signal, Tool } from '../types'
import {
  catalog,
  digest,
  eventData,
  identity,
  list,
  parse,
  subscribe,
  unsubscribe,
  type Filters,
  type Payload,
} from './protocol'
import { snapshot } from './state'
import { bounded, headers, post, type Send } from './webhook'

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
  throw new McpError(-32003, 'Event access denied')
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
  const active = new Map<string, { controller: AbortController; data: Payload }>()
  const challenges = new Map<string, AbortController>()
  const stop = new AbortController()
  const closing = AbortSignal.any([stop.signal, ctx.signal])
  let storageError = false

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
    for (const controller of challenges.values()) controller.abort()
  }
  async function verify(sub: Subscription) {
    if (paused) throw new McpError(-32015, 'MCP is off')
    const key = digest(sub.owner, sub.url, sub.secret)
    for (const [k, t] of verified) if (t <= now()) verified.delete(k)
    if (verified.has(key)) return
    if (challenges.size >= 8 || challenges.has(sub.id))
      throw new McpError(-32015, 'CallbackEndpointError', { reason: 'busy' })
    const controller = new AbortController()
    challenges.set(sub.id, controller)
    const deadline = AbortSignal.timeout(10_000)
    const signal = AbortSignal.any([closing, controller.signal, deadline])
    try {
      const challenge = randomBytes(32).toString('base64url')
      const body = JSON.stringify({ type: 'verification', challenge })
      const signed = headers(sub.id, [sub.secret], 'msg_verification_' + randomUUID(), body, now())
      const { status, text } = await bounded(send, sub.url, body, signed, signal, true)
      if (!accepted(status) || !text) throw new Error()
      const echo: unknown = JSON.parse(text).challenge
      if (
        typeof echo !== 'string' ||
        Buffer.byteLength(echo) !== challenge.length ||
        !timingSafeEqual(Buffer.from(echo), Buffer.from(challenge))
      )
        throw new Error()
      if (verified.size >= 256) verified.clear()
      verified.set(key, now() + 300_000)
    } catch {
      throw new McpError(-32015, 'CallbackEndpointError', {
        reason: deadline.aborted ? 'timeout' : 'challenge_failed',
      })
    } finally {
      challenges.delete(sub.id)
    }
  }

  async function handle(method: string, params: unknown, actor: Actor): Promise<Record<string, unknown>> {
    closing.throwIfAborted()
    if (!actor.scopes.includes('read')) deny()
    if (method === 'events/list') {
      parse(list, params ?? {})
      return { events: catalog }
    }
    if (method === 'events/unsubscribe') {
      const id = identity(actor.id, parse(unsubscribe, params))
      challenges.get(id)?.abort()
      active.get(id)?.controller.abort()
      await db.change((state) => remove(state, id))
      return {}
    }
    if (method !== 'events/subscribe') throw new McpError(-32601, 'Unknown events method')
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
      throw new McpError(-32000, 'Subscription capacity reached')
    await verify(sub)
    let truncated = false
    await db.change((state) => {
      closing.throwIfAborted()
      if (!canRead(ctx.actor(actor.id), sub.name, sub.filters)) deny()
      if (!state.subs[id] && Object.keys(state.subs).length >= 128)
        throw new McpError(-32000, 'Subscription capacity reached')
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
    try {
      const signed = headers(id, keys, event.eventId, body, now())
      status = (await bounded(send, sub.url, body, signed, signal, false)).status
    } catch {
      if (closing.aborted || controller.signal.aborted) return
    } finally {
      active.delete(id)
    }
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
      (storageError ? ' (storage failure)' : '')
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
