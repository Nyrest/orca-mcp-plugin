import { type Context, type Actor, Fault } from '../types'
import { event, finished, ledger, transition, visible, type Job, type State } from './ledger'
import type { Backend, Observation, Receipt } from './backend'

export async function workspace(ctx: Context, id: string) {
  if (!ctx.orca.host?.has('workspace.list')) return
  const { workspaces } = await ctx.orca.host.call('workspace.list', { includeStatus: true })
  const matches = workspaces.filter((w: { id: string }) => w.id === id)
  if (matches.length === 1)
    return matches[0] as {
      id: string
      branch: string | null
      hostId: string
      projectId: string
      status?: { state: string }
    }
}

export async function createEngine(ctx: Context, backend: Backend) {
  const db = await ledger(ctx)
  // A stopped process cannot still own a send. Keep its durable deduplication key.
  await db.tx((s) => {
    for (const j of s.jobs) {
      if (j.control === 'message') j.control = undefined
      // Never reassign capacity based on an inventory from a previous worker.
      j.inactiveTerminal = undefined
    }
  })
  const sightings = new Map<string, { kind: NonNullable<Observation['inactiveTerminal']>; since: number }>()
  const working = new Set<string>()
  const tasks = new Set<Promise<unknown>>()
  let stopped = false
  const live = () => !stopped && !ctx.signal.aborted
  const track = (promise: Promise<unknown>) => {
    tasks.add(promise)
    void promise.catch(() => {}).finally(() => tasks.delete(promise))
  }
  function current(s: State, id: string) {
    return s.jobs.find((j) => j.input.jobId === id)!
  }
  function health(s: State, hostId: string, ok: boolean) {
    const key = JSON.stringify(hostId)
    if (s.hosts[key] !== ok && (!ok || s.hosts[key] === false)) {
      const state = ok ? 'online' : 'offline'
      event(s, { hostId, type: 'host.' + state, state, summary: 'Host ' + state + '.' })
    }
    s.hosts[key] = ok
  }
  let checking = false
  function checkHosts() {
    if (!backend.hosts || checking || !live()) return
    checking = true
    track(
      backend
        .hosts()
        .then((rows) =>
          db.tx((s) => {
            for (const row of rows) {
              if (['online', 'offline'].includes(row.health)) health(s, row.hostId, row.health === 'online')
            }
          }),
        )
        .finally(() => {
          checking = false
          kick()
        }),
    )
  }
  async function execute(j: Job, a: Actor, launch: boolean) {
    const { input } = j
    const save = (receipt: Receipt) =>
      db.tx((s) => {
        const row = current(s, input.jobId)
        row.receipt = { ...row.receipt, ...receipt }
      })
    try {
      if (launch) {
        // A queued request can outlive both the grant and the checked-out branch.
        if (j.branch && j.contextHash) {
          const w = await workspace(ctx, input.workspaceId)
          if (!w || w.hostId !== input.hostId || w.projectId !== input.projectId || w.branch !== j.branch)
            throw new Fault('CONFLICT', 'Workspace or branch changed before dispatch.')
        }
        const actor = ctx.actor(j.owner)
        if (!actor || !visible(j, actor) || !actor.scopes.includes('dispatch'))
          throw new Fault('DENIED', 'Dispatch access expired.')
        a = actor
      }
      const observed: Observation = launch
        ? { state: 'running', receipt: await backend.launch(input, a, save) }
        : await backend.monitor(input, j.receipt, a)
      await db.tx((s) => {
        const row = current(s, input.jobId)
        if (finished(row)) return
        if (!launch && (row.control === 'message' || row.receipt?.turnId !== j.receipt?.turnId)) return
        health(s, input.hostId, true)
        const kind =
          input.mode === 'terminal' && row.receipt?.terminalId && observed.state === 'unknown'
            ? observed.inactiveTerminal
            : undefined
        if (kind) {
          const previous = sightings.get(input.jobId)
          if (previous?.kind !== kind || row.updated > previous.since)
            sightings.set(input.jobId, { kind, since: Date.now() })
          else if (Date.now() - previous.since >= 5000) {
            if (observed.receipt) row.receipt = { ...row.receipt, ...observed.receipt }
            row.error = 'OUTCOME_UNKNOWN'
            row.errorMessage = 'Terminal inactive. Orca has not confirmed the outcome.'
            row.state = 'unknown'
            row.inactiveTerminal = kind
            return
          }
        } else sightings.delete(input.jobId)
        row.inactiveTerminal = undefined
        if (observed.state === 'unknown' && row.state !== 'launching' && row.state !== 'unknown') {
          if (observed.receipt) row.receipt = { ...row.receipt, ...observed.receipt }
          row.error = 'OUTCOME_UNKNOWN'
          row.errorMessage = undefined
          return
        }
        row.error = observed.state === 'unknown' ? 'OUTCOME_UNKNOWN' : undefined
        row.errorMessage = undefined
        if (!launch && ['completed', 'failed', 'interrupted', 'cancelled'].includes(observed.state)) {
          if (
            observed.state === 'failed' ||
            observed.state === 'interrupted' ||
            observed.state === 'cancelled'
          )
            row.priorFailure ??= observed.state
          const next = row.pendingTurns?.shift()
          if (next) {
            transition(s, row, { state: 'running', receipt: { turnId: next } })
            return
          }
          if (row.priorFailure && observed.state === 'completed')
            return transition(s, row, { state: row.priorFailure })
        }
        if (launch) row.input.prompt = ''
        // A native status update can arrive before the launch receipt.
        if (launch && row.state !== 'launching') row.receipt = { ...row.receipt, ...observed.receipt }
        else transition(s, row, observed)
      })
    } catch (err) {
      sightings.delete(input.jobId)
      await db.tx((s) => {
        const row = current(s, input.jobId)
        if (finished(row)) return
        row.inactiveTerminal = undefined
        const code = err instanceof Fault ? err.code : 'OUTCOME_UNKNOWN'
        if (code === 'OFFLINE') health(s, input.hostId, false)
        row.error = code
        row.errorMessage = err instanceof Fault ? err.message : undefined
        if (!launch && row.state === 'launching') row.state = 'unknown'
        if (launch) {
          // Orca can reject an invalid task even after returning a run ID.
          // Only uncertain writes or a confirmed dispatch need reconciliation.
          const unknown =
            !!row.receipt?.dispatchId || ['TIMEOUT', 'TIMED_OUT', 'OUTCOME_UNKNOWN', 'ABORTED'].includes(code)
          transition(s, row, { state: unknown ? 'unknown' : 'failed' })
        }
      })
    }
  }
  function run(j: Job, a: Actor, launch: boolean) {
    const id = j.input.jobId
    working.add(id)
    track(
      execute(j, a, launch).finally(() => {
        working.delete(id)
        if (finished(current(db.read(), id))) sightings.delete(id)
        kick()
      }),
    )
  }

  // An inactive terminal still fences its workspace, session and task.
  async function schedule() {
    if (!live()) return
    const rows = await db.tx((s) => {
      const active = s.jobs.filter((j) => j.state !== 'queued' && !finished(j))
      const ready: { j: Job; a: Actor }[] = []
      for (const j of s.jobs) {
        if (j.state !== 'queued') continue
        const { hostId, workspaceId } = j.input
        const a = ctx.actor(j.owner)
        if (!a || !visible(j, a) || !a.scopes.includes('dispatch')) {
          j.error = 'DENIED'
          transition(s, j, { state: 'cancelled' })
          continue
        }
        if (j.after) {
          const parent = current(s, j.after)
          if (!finished(parent)) continue
          if (parent.state !== 'completed' || !parent.receipt?.sessionId) {
            j.error = 'DEPENDENCY_FAILED'
            transition(s, j, { state: 'failed' })
            continue
          }
          j.input.sessionId = parent.receipt.sessionId
        }
        const host = active.filter((o) => o.input.hostId === hostId)
        if (
          host.filter((o) => !o.inactiveTerminal).length >= ctx.parallelism() ||
          host.some(
            (o) =>
              o.input.workspaceId === workspaceId ||
              (j.input.sessionId && [o.input.sessionId, o.receipt?.sessionId].includes(j.input.sessionId)) ||
              (j.input.taskId && j.input.taskId === o.input.taskId),
          )
        )
          continue
        j.state = 'launching'
        j.updated = Date.now()
        active.push(j)
        ready.push({ j, a })
      }
      return ready
    })
    for (const { j, a } of rows) if (live()) run(j, a, true)
  }
  let scheduling = false,
    dirty = false
  function kick() {
    if (!live()) return
    dirty = true
    if (scheduling) return
    scheduling = true
    track(
      (async () => {
        try {
          while (dirty && live()) {
            dirty = false
            if (db.read().jobs.some((j) => j.state === 'queued')) await schedule()
            await deliver()
          }
        } finally {
          scheduling = false
        }
      })(),
    )
  }
  async function deliver() {
    while (live() && db.read().events.length) {
      const e = db.read().events[0]
      await ctx.publish(e)
      await db.tx((s) => {
        s.events.shift()
      })
    }
  }
  function poll() {
    if (!live()) return
    for (const j of db.read().jobs) {
      if (j.state === 'queued' || finished(j) || working.has(j.input.jobId)) continue
      // Never re-authorize a revoked grant. Only monitor its own existing
      // receipt, so a finished worker can release a shared worktree lock.
      const observer: Actor = {
        id: j.owner,
        scopes: ['read'],
        allowed: (host, project) =>
          host === j.input.hostId && (project === undefined || project === j.input.projectId),
      }
      run(j, observer, false)
    }
    kick()
  }
  const disposables: { dispose(): void }[] = []
  if (ctx.orca.events?.on) {
    disposables.push(ctx.orca.events.on('workspace.changed', poll))
    disposables.push(
      ctx.orca.events.on('agent.status.changed', (e: NativeStatus) => {
        track(
          native(ctx, db, e).finally(() => {
            for (const job of db.read().jobs) if (finished(job)) sightings.delete(job.input.jobId)
            poll()
          }),
        )
      }),
    )
  }
  poll()
  checkHosts()
  const hostsTimer = setInterval(checkHosts, 30000)
  hostsTimer.unref?.()
  const timer = setInterval(poll, 5000)
  timer.unref?.()
  return {
    ...db,
    forgetTerminal(id: string) {
      sightings.delete(id)
    },
    kick,
    counts() {
      const active = db.read().jobs.filter((j) => !finished(j))
      return {
        active: active.filter((j) => !j.inactiveTerminal).length,
        pending: active.filter(
          (j) =>
            j.state === 'approval_required' &&
            (!j.approval ||
              (j.approval.expiresAt > Date.now() && !j.claimed?.includes(j.approval.requestId))),
        ).length,
      }
    },
    async close() {
      stopped = true
      clearInterval(hostsTimer)
      clearInterval(timer)
      for (const d of disposables) d.dispose()
      await Promise.allSettled([...tasks])
      await db.flush()
    },
  }
}

interface NativeStatus {
  workspaceListId?: string
  terminalId?: string
  paneKey: string
  receivedAt: number
  sessionId?: string
  state: string
  mainAgent?: { state: string; outcome?: string; stateStartedAt: number }
}
async function native(ctx: Context, db: Awaited<ReturnType<typeof ledger>>, e: NativeStatus) {
  if (!e.workspaceListId) return
  const w = await workspace(ctx, e.workspaceListId)
  if (!w?.hostId || !w.projectId) return
  const status = e.mainAgent?.state ?? e.state
  const outcomes: Record<string, Observation['state']> = {
    success: 'completed',
    failure: 'failed',
    interruption: 'interrupted',
    cancellation: 'cancelled',
  }
  const state =
    status === 'done'
      ? outcomes[e.mainAgent?.outcome ?? '']
      : ['waiting', 'blocked'].includes(status)
        ? 'waiting'
        : undefined
  if (!state) return
  await db.tx((s) => {
    const jobs = s.jobs.filter(
      (j) => j.input.workspaceId === w.id && j.input.hostId === w.hostId && j.input.projectId === w.projectId,
    )
    const match = jobs
      .slice()
      .reverse()
      .find(
        (j) =>
          (e.terminalId && e.terminalId === j.receipt?.terminalId) ||
          (e.sessionId && e.sessionId === j.receipt?.sessionId),
      )
    if (match) {
      if (
        e.terminalId &&
        e.receivedAt >= match.updated &&
        e.terminalId === match.receipt?.terminalId &&
        (!e.sessionId || !match.receipt.sessionId || e.sessionId === match.receipt.sessionId) &&
        (match.input.mode === 'terminal' || (state === 'waiting' && match.state === 'running'))
      ) {
        transition(s, match, { state, receipt: e.sessionId ? { sessionId: e.sessionId } : {} })
      }
      return
    }
    // Do not broadcast private jobs whose launch receipt has not arrived.
    if (jobs.some((j) => !finished(j) && j.state !== 'queued')) return
    event(s, {
      type: state === 'waiting' ? 'agent.attention_required' : 'agent.' + state,
      hostId: w.hostId,
      projectId: w.projectId,
      workspaceId: w.id,
      sessionId: e.sessionId,
      state,
      outcome: state === 'waiting' ? undefined : state,
      summary: state === 'waiting' ? 'Review the pending action in Orca.' : 'Agent ' + state + '.',
      dedupKey: JSON.stringify([w.id, e.paneKey, state, e.mainAgent?.stateStartedAt ?? e.receivedAt]),
    })
  })
}
