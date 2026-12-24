import { createCipheriv, createDecipheriv, randomBytes, randomUUID, createHash } from 'node:crypto'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import { Fault, type Actor, type Context, type Signal } from '../types'
import type { Launch, Receipt, Observation, Approval } from './backend'

export type Job = {
  owner: string
  input: Launch
  key?: string
  fingerprint: string
  after?: string
  contextHash?: string
  branch?: string
  created: number
  updated: number
  receipt?: Receipt
  state: Observation['state'] | 'queued' | 'launching'
  error?: string
  errorMessage?: string
  result?: string
  truncated?: boolean
  approval?: Approval
  claimed?: string[]
  control?: string
  inactiveTerminal?: Observation['inactiveTerminal']
  releasedAt?: number
  messages?: Record<string, { fingerprint: string; submitted: boolean; turnId?: string }>
  pendingTurns?: string[]
  priorFailure?: 'failed' | 'cancelled' | 'interrupted'
}
export type State = { jobs: Job[]; events: Signal[]; hosts: Record<string, boolean> }
export const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
export const finished = (job: Job) =>
  job.releasedAt !== undefined || ['completed', 'failed', 'interrupted', 'cancelled'].includes(job.state)
export const visible = (j: Job, a: Actor) => j.owner === a.id && a.allowed(j.input.hostId, j.input.projectId)
export function find(s: State, id: string, a: Actor) {
  const j = s.jobs.find((j) => j.input.jobId === id && visible(j, a))
  if (!j)
    throw new Fault(
      'NOT_FOUND',
      'No accessible job with that ID.',
      false,
      'Use the original UUID from job_list. For UI chats confirm the exact orcaSessionId via session_list. Never convert external handles.',
    )
  return j
}
export function view(j: Job) {
  const { hostId, projectId, workspaceId, jobId, strategy, provider, model, effort, mode } = j.input
  return {
    hostId,
    projectId,
    workspaceId,
    jobId,
    strategy,
    provider,
    model,
    effort,
    mode,
    ...j.receipt,
    ...(j.pendingTurns?.length && { pendingTurns: j.pendingTurns.length }),
    ...(mode === 'chat' && j.receipt?.sessionId && { orcaSessionId: j.receipt.sessionId }),
    ...(mode === 'terminal' && j.receipt?.sessionId && { providerSessionId: j.receipt.sessionId }),
    state: j.state,
    ...(j.inactiveTerminal && { inactiveTerminal: j.inactiveTerminal, workspaceReserved: true }),
    ...(j.releasedAt && { releasedAt: j.releasedAt, workspaceReserved: false }),
    after: j.after,
    createdAt: j.created,
    updatedAt: j.updated,
    control: j.control,
    ...(j.error && {
      error: {
        code: j.error,
        message: j.errorMessage,
        retryable: false,
        recovery: j.releasedAt
          ? 'Reservation released. Verify the outcome in Orca before repeating work.'
          : j.inactiveTerminal
            ? 'Host capacity is free. Confirm the work stopped in Orca before using job_release to allow queued work in this workspace.'
            : finished(j)
              ? 'Check provider, options and host in Orca before starting another job.'
              : 'Verify the original dispatch in Orca. Reconciliation continues automatically.',
      },
    }),
    ...(['waiting', 'approval_required', 'question'].includes(j.state) && {
      action: 'Review the exact pending action in Orca.',
      requestId: j.approval?.requestId,
    }),
  }
}
export function event(s: State, signal: Signal) {
  const entry = { dedupKey: randomUUID(), occurredAt: Date.now(), ...signal }
  s.events.push(entry)
}
export function transition(s: State, j: Job, next: Observation) {
  if (finished(j)) return
  j.inactiveTerminal = undefined
  const changed = j.state !== next.state || j.approval?.requestId !== next.approval?.requestId
  if (next.receipt) j.receipt = { ...j.receipt, ...next.receipt }
  if (next.result !== undefined) {
    j.result = next.result.slice(0, 32768)
    j.truncated = next.result.length > 32768
  }
  j.state = next.state
  j.approval = next.state === 'approval_required' ? next.approval : undefined
  if (finished(j)) {
    j.input.prompt = ''
    j.control = undefined
    if (j.state !== 'failed' && j.error !== 'DENIED') j.error = undefined
  }
  if (!changed) return
  j.updated = Date.now()
  if (!finished(j) && !['waiting', 'approval_required', 'question'].includes(j.state)) return
  const { hostId, projectId, workspaceId, jobId } = j.input
  event(s, {
    hostId,
    projectId,
    workspaceId,
    jobId,
    sessionId: j.receipt?.sessionId,
    dispatchId: j.receipt?.dispatchId,
    type: 'agent.' + (j.state === 'waiting' ? 'attention_required' : j.state),
    state: j.state,
    owner: j.owner,
    outcome: finished(j) ? j.state : undefined,
    requestId: j.approval?.requestId,
    summary: finished(j) ? 'Agent ' + j.state + '.' : 'Review the pending action in Orca.',
  })
}

// Serialize commits, never runtime calls. A failed durable write leaves the in-memory state unchanged.
export async function ledger(ctx: Context) {
  const data = await ctx.store.get('jobs.v1', '')
  let secret = await ctx.secrets.get('jobs.key', '')
  if (!secret) {
    if (data) throw new Fault('DENIED', 'Restore the Orca job encryption key before dispatch.')
    secret = randomBytes(32).toString('base64')
    await ctx.secrets.set('jobs.key', secret)
  }
  const key = Buffer.from(secret, 'base64')
  let state: State = { jobs: [], events: [], hosts: {} }
  if (data) {
    const bytes = Buffer.from(data, 'base64')
    const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
    decipher.setAuthTag(bytes.subarray(12, 28))
    state = JSON.parse(
      inflateRawSync(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()])).toString(),
    )
  }
  let tail = Promise.resolve()
  function tx<T>(fn: (s: State) => T): Promise<T> {
    const change = tail.then(async () => {
      const draft = structuredClone(state)
      const result = fn(draft)
      if (JSON.stringify(state) === JSON.stringify(draft)) return result
      const iv = randomBytes(12)
      const cipher = createCipheriv('aes-256-gcm', key, iv)
      const bytes = Buffer.concat([cipher.update(deflateRawSync(JSON.stringify(draft))), cipher.final()])
      await ctx.store.set('jobs.v1', Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString('base64'))
      state = draft
      ctx.refresh()
      return result
    })
    tail = change.then(
      () => {},
      () => {},
    )
    return change
  }
  return { tx, read: () => state, flush: () => tail }
}
