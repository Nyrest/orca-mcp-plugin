import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { Fault, UnconfirmedWrite, type Actor, type Context, type Tool } from '../types'
import type { Backend, Launch } from './backend'
import { createEngine, workspace } from './engine'
import { digest, find, finished, transition, view, visible, type Job, type State } from './ledger'

const id = z
  .string()
  .trim()
  .min(1)
  .max(512)
  .regex(/^[^\x00-\x1f]+$/)
const key = id.optional().describe('Repeat with identical arguments to recover the original job.')
const message = z.string().min(1).max(32768).regex(/\S/)
const start = z
  .strictObject({
    hostId: id,
    projectId: id,
    workspaceId: id,
    provider: id,
    model: id
      .optional()
      .describe('Model offered by the selected provider. Existing sessions keep their model.'),
    effort: id.optional().describe('Reasoning level supported by the selected model. Requires model.'),
    mode: z.enum(['tracked', 'chat', 'terminal']).default('tracked'),
    prompt: message.optional().describe('Required except for terminal resume and existing tasks.'),
    strategy: z
      .enum(['fresh', 'resume', 'reuse', 'auto'])
      .default('fresh')
      .describe(
        'Resume a terminal, reuse an idle chat, or use auto with a chat contextKey. Auto starts fresh without a safe match or with an explicit model.',
      ),
    sessionId: id
      .optional()
      .describe('Deprecated alias for the ID required by resume or reuse. Supply only one identifier.'),
    orcaSessionId: id.optional().describe('Orca chat ID from session_list. Required for chat reuse.'),
    providerSessionId: id
      .optional()
      .describe('Provider session ID from session_history. Required for terminal resume.'),
    contextKey: id.optional().describe('Stable chat topic identifier. Required for auto.'),
    runId: id.optional().describe('Owning run of the existing tracked task. Requires taskId.'),
    taskId: id.optional().describe('Existing tracked task within runId. Omit prompt.'),
    retryOf: id.optional().describe('Failed dispatch ID on this task.'),
    idempotencyKey: key,
  })
  .superRefine((x, ctx) => {
    const issue = (field: keyof typeof x, message: string, wrongType = false) =>
      ctx.addIssue({
        code: 'custom',
        path: [field],
        message,
        ...(wrongType && { params: { code: 'INVALID_IDENTIFIER_TYPE' } }),
      })
    const resume = x.strategy === 'resume'
    const reuse = x.strategy === 'reuse'
    const ids = [x.sessionId, x.orcaSessionId, x.providerSessionId].filter(Boolean)
    if (ids.length > 1) issue('sessionId', 'Supply exactly one session identifier.', true)
    else if (x.orcaSessionId && !reuse) issue('orcaSessionId', 'Only chat reuse accepts orcaSessionId.', true)
    else if (x.providerSessionId && !resume)
      issue('providerSessionId', 'Only terminal resume accepts providerSessionId.', true)
    else if (x.sessionId && !reuse && !resume)
      issue('sessionId', 'Fresh and auto choose their own sessions.', true)
    else if (resume && !ids.length)
      issue('providerSessionId', 'Resume requires a providerSessionId from session_history.')
    else if (reuse && !ids.length)
      issue('orcaSessionId', 'Reuse requires an orcaSessionId from session_list.')
    if (resume && x.mode !== 'terminal') issue('mode', 'Resume requires terminal mode.')
    if ((reuse || x.strategy === 'auto' || x.contextKey) && x.mode !== 'chat')
      issue('mode', 'Reuse, auto and contextKey require chat mode.')
    if (x.strategy === 'auto' && !x.contextKey) issue('contextKey', 'Auto requires a stable chat contextKey.')
    if ((reuse || resume) && (x.effort || x.model))
      issue(x.model ? 'model' : 'effort', 'Existing sessions retain their model and effort.')
    else if (x.effort && !x.model) issue('model', 'Specify a model with effort.')
    if (x.runId || x.taskId || x.retryOf) {
      if (!x.runId || !x.taskId)
        issue(x.runId ? 'taskId' : 'runId', 'Dispatch and retry require both runId and taskId.')
      if (x.mode !== 'tracked' || x.strategy !== 'fresh')
        issue('mode', 'Existing tasks require tracked mode and the fresh strategy.')
      if (x.prompt) issue('prompt', 'Existing tasks already contain their instructions. Omit prompt.')
    } else if (resume) {
      if (x.prompt) issue('prompt', 'Omit prompt when resuming a terminal.')
    } else if (!x.prompt) issue('prompt', 'Provide a prompt for new jobs and chat turns.')
  })
const handle = z.strictObject({
  jobId: z
    .uuid()
    .describe(
      'MCP job UUID returned by agent_start, agent_followup or job_list. Never convert @dev- handles or session IDs.',
    ),
})
const page = z.strictObject({
  offset: z.int().nonnegative().default(0),
  limit: z.int().min(1).max(50).default(10),
})
function existing(s: State, a: Actor, hash: string | undefined, fingerprint: string) {
  if (!hash) return
  const previous = s.jobs.find((j) => j.owner === a.id && j.key === hash)
  if (!previous) return
  if (!visible(previous, a)) throw new Fault('DENIED', 'Original job is inaccessible.')
  if (previous.fingerprint !== fingerprint)
    throw new Fault('CONFLICT', 'Idempotency key already used with different arguments.')
  return previous
}

function insert(s: State, a: Actor, input: Launch, fingerprint: string, extras: Partial<Job>) {
  if (!a.allowed(input.hostId, input.projectId)) throw new Fault('DENIED', 'No access to host or project.')
  const j: Job = {
    input,
    fingerprint,
    owner: a.id,
    state: 'queued',
    created: Date.now(),
    updated: Date.now(),
    ...extras,
  }
  s.jobs.push(j)
  return view(j)
}
function pending(j: Job) {
  const p = j.approval
  return j.state === 'approval_required' && p && p.expiresAt > Date.now() && !j.claimed?.includes(p.requestId)
    ? p
    : undefined
}

export async function createJobs(ctx: Context, backend: Backend) {
  const db = await createEngine(ctx, backend)
  async function enqueue(x: z.infer<typeof start>, a: Actor) {
    const {
      contextKey,
      idempotencyKey,
      strategy,
      sessionId: legacy,
      orcaSessionId,
      providerSessionId,
      prompt,
      ...options
    } = x
    const sessionId = orcaSessionId ?? providerSessionId ?? legacy
    const hash = idempotencyKey && digest(idempotencyKey)
    // Keep the original field order so pre-upgrade retries and renamed IDs share a receipt.
    const fingerprint = digest(
      Object.fromEntries(
        Object.entries(x).map(([field, value]) => [
          field === 'orcaSessionId' || field === 'providerSessionId' ? 'sessionId' : field,
          value,
        ]),
      ),
    )
    const previous = existing(db.read(), a, hash, fingerprint)
    if (previous) return view(previous)
    if (!a.allowed(x.hostId, x.projectId)) throw new Fault('DENIED', 'No access to host or project.')
    const contextHash = contextKey && digest(contextKey)
    const w = contextHash ? await workspace(ctx, x.workspaceId) : undefined
    const branch =
      w && w.hostId === x.hostId && w.projectId === x.projectId ? w.branch || undefined : undefined
    const result = await db.tx((s) => {
      const old = existing(s, a, hash, fingerprint)
      if (old) return view(old)
      const candidate =
        strategy === 'auto' &&
        branch &&
        !x.model &&
        !['working', 'permission'].includes(w?.status?.state ?? '')
          ? s.jobs
              .slice()
              .reverse()
              .find(
                (j) =>
                  visible(j, a) &&
                  j.input.hostId === x.hostId &&
                  j.input.projectId === x.projectId &&
                  j.input.workspaceId === x.workspaceId &&
                  j.input.provider === x.provider &&
                  j.input.mode === 'chat' &&
                  j.contextHash === contextHash &&
                  j.branch === branch,
              )
          : undefined
      const reuse = candidate?.state === 'completed' ? candidate.receipt?.sessionId : undefined
      const input: Launch = {
        ...options,
        jobId: randomUUID(),
        prompt: prompt ?? '',
        sessionId: reuse ?? sessionId,
        strategy: strategy === 'auto' ? (reuse ? 'reuse' : 'fresh') : strategy,
      }
      return insert(s, a, input, fingerprint, { contextHash, branch, key: hash })
    })
    db.kick()
    return result
  }
  const tools: Tool[] = [
    {
      name: 'agent_start',
      scope: 'dispatch',
      schema: start,
      description:
        'Queue work and return a jobId. To message a confirmed idle UI chat, pass mode=chat, strategy=reuse, exact orcaSessionId and provider from session_list, prompt and a stable idempotencyKey. Omit model and effort. Fresh and auto can open chats. Use providerSessionId for terminal resume or runId and taskId for tracked work. Check job_status.',
      run: enqueue,
    },
    {
      name: 'agent_followup',
      scope: 'dispatch',
      schema: handle.extend({ prompt: message, idempotencyKey: key }),
      description:
        'Queue a new turn on a chat job after success. The dependent job fails if its parent does not complete.',
      async run(x, a) {
        const hash = x.idempotencyKey && digest(x.idempotencyKey)
        const fingerprint = digest(x)
        const result = await db.tx((s) => {
          const old = existing(s, a, hash, fingerprint)
          if (old) return view(old)
          const parent = find(s, x.jobId, a)
          const { hostId, projectId, workspaceId, provider, mode } = parent.input
          if (mode !== 'chat')
            throw new Fault('UNSUPPORTED', 'Use agent_message to contact a tracked worker.')
          return insert(
            s,
            a,
            {
              hostId,
              projectId,
              workspaceId,
              provider,
              mode,
              jobId: randomUUID(),
              prompt: x.prompt,
              strategy: 'reuse',
            },
            fingerprint,
            { after: x.jobId, key: hash, contextHash: parent.contextHash, branch: parent.branch },
          )
        })
        db.kick()
        return result
      },
    },
    {
      name: 'job_status',
      scope: 'read',
      description:
        'Get state, strategy and runtime IDs for your MCP job UUID. For UI chats or external handles use session_list to confirm the Orca session first.',
      schema: handle,
      async run(x, a) {
        return view(find(db.read(), x.jobId, a))
      },
    },
    {
      name: 'job_release',
      scope: 'dispatch',
      description:
        'After verifying an inactive terminal job has stopped, release its workspace reservation. This may start queued work. Does not close any terminal or infer success.',
      schema: handle.extend({ terminalId: id, confirmedStopped: z.literal(true) }),
      async run(x, a) {
        const eligible = (s: State) => {
          const j = find(s, x.jobId, a)
          if (
            j.input.mode !== 'terminal' ||
            !j.inactiveTerminal ||
            j.state !== 'unknown' ||
            j.receipt?.terminalId !== x.terminalId ||
            finished(j)
          )
            throw new Fault('CONFLICT', 'Check job_status for an inactive terminal and its exact terminalId.')
          return j
        }
        const original = eligible(db.read())
        const latest = await backend.monitor(original.input, original.receipt, a)
        const result = await db.tx((s) => {
          const j = eligible(s)
          if (
            latest.state !== 'unknown' ||
            latest.inactiveTerminal !== j.inactiveTerminal ||
            j.inactiveTerminal !== original.inactiveTerminal ||
            original.receipt?.sessionId !== j.receipt?.sessionId
          )
            throw new Fault('CONFLICT', 'Terminal activity changed. Check job_status again.')
          j.updated = j.releasedAt = Date.now()
          j.control = undefined
          j.inactiveTerminal = undefined
          j.input.prompt = ''
          return view(j)
        })
        db.forgetTerminal(x.jobId)
        db.kick()
        return result
      },
    },
    {
      name: 'job_list',
      scope: 'read',
      description:
        'List your MCP jobs, newest first. UI-created sessions appear in session_list even if job_list is empty.',
      schema: page,
      async run(x, a) {
        const rows = db
          .read()
          .jobs.filter((j) => visible(j, a))
          .reverse()
        return {
          jobs: rows.slice(x.offset, x.offset + x.limit).map(view),
          truncated: x.offset + x.limit < rows.length,
        }
      },
    },
    {
      name: 'job_result',
      scope: 'read',
      description:
        'Read a bounded result excerpt. For an accessible Orca chat transcript, call session_read with orcaSessionId and the same workspace.',
      schema: handle.extend({
        offset: z.int().nonnegative().default(0),
        limit: z.int().min(1).max(8192).default(2000),
      }),
      async run(x, a) {
        const j = find(db.read(), x.jobId, a)
        const end = x.offset + x.limit
        const more = (j.result?.length ?? 0) > end
        return {
          ...view(j),
          result: j.result?.slice(x.offset, end) ?? null,
          ...(j.state === 'completed' &&
            j.receipt?.chatId &&
            !j.result && {
              resultHint:
                'Orca confirmed completion without a turn-specific excerpt. Use session_read with this workspace and orcaSessionId. The newest reply may belong to another turn.',
            }),
          truncated: more || !!j.truncated,
          nextOffset: more ? end : undefined,
        }
      },
    },
    {
      name: 'approval_list',
      scope: 'approval',
      description: 'List pending decisions, permitted choices and requests needing manual review in Orca.',
      schema: page,
      async run(x, a) {
        const rows = db
          .read()
          .jobs.filter(
            (j) =>
              visible(j, a) &&
              (pending(j) || j.state === 'waiting' || (j.state === 'approval_required' && !j.approval)),
          )
        return {
          requests: rows.slice(x.offset, x.offset + x.limit).map((j) => {
            const p = pending(j)
            return { ...view(j), ...p, actionHash: p ? digest(p) : undefined, manual: !p || !backend.decide }
          }),
          truncated: x.offset + x.limit < rows.length,
        }
      },
    },
    {
      name: 'approval_decide',
      scope: 'approval',
      description:
        'After explicit human authorization, settle one exact pending action if supported. Otherwise review directly in Orca.',
      schema: handle.extend({
        requestId: id,
        actionHash: id,
        choice: z.enum(['approve', 'reject']),
        authorized: z.literal(true),
      }),
      async run(x, a) {
        const decide = backend.decide?.bind(backend)
        const { j, p } = await db.tx((s) => {
          const j = find(s, x.jobId, a)
          const p = pending(j)
          if (
            !p ||
            p.requestId !== x.requestId ||
            digest(p) !== x.actionHash ||
            !p.choices.includes(x.choice)
          )
            throw new Fault('CONFLICT', 'Action expired, settled or mismatched.')
          if (!decide || !j.receipt)
            throw new Fault('UNSUPPORTED', 'Review this action in Orca. No decision was sent.')
          ;(j.claimed ??= []).push(p.requestId)
          return { j, p }
        })
        if (p.expiresAt <= Date.now()) throw new Fault('CONFLICT', 'Request expired.')
        await decide!(j.input, j.receipt!, p, x.choice, a)
        return { jobId: x.jobId, requestId: x.requestId, submitted: true }
      },
    },
  ]
  for (const action of ['cancel', 'interrupt', 'message'] as const) {
    const isMessage = action === 'message'
    tools.push({
      name: isMessage ? 'agent_message' : 'job_' + action,
      scope: 'dispatch',
      description: isMessage
        ? 'Send or steer a running MCP job by jobId. Use the same idempotencyKey on retries. Submitted means accepted, not completed. For an idle UI chat use agent_start with mode=chat, strategy=reuse and its exact orcaSessionId. Never writes terminal input.'
        : action === 'interrupt'
          ? 'Send an interrupt to a running terminal agent without closing its terminal. Check job_status for an interrupted outcome. Resume depends on provider history.'
          : 'Cancel a queued job, stop a tracked worker or close its agent terminal. Check job_status for confirmation. Cancellation does not undo edits.',
      schema: isMessage
        ? handle.extend({
            prompt: message,
            mode: z.enum(['send', 'steer']).default('send'),
            idempotencyKey: key,
          })
        : handle,
      async run(x, a) {
        const messageKey = isMessage && x.idempotencyKey ? digest(x.idempotencyKey) : undefined
        const fingerprint = messageKey ? digest([x.mode, x.prompt]) : ''
        const reservation = await db.tx((s) => {
          const job = find(s, x.jobId, a)
          const previous = messageKey && job.messages?.[messageKey]
          if (previous) {
            if (previous.fingerprint !== fingerprint)
              throw new Fault('CONFLICT', 'Message key already used with different arguments.')
            if (!previous.submitted)
              throw new Fault(
                'OUTCOME_UNKNOWN',
                'The original send is pending or unconfirmed. No duplicate sent.',
                false,
                'Inspect the chat or worker before sending anything else.',
              )
            return { job, replay: previous }
          }
          if (finished(job) || job.control)
            throw new Fault('CONFLICT', 'Job ended or already has a pending control.')
          if (action === 'cancel' && job.state === 'queued') {
            transition(s, job, { state: 'cancelled' })
            return { job }
          }
          if (!isMessage && job.input.mode === 'terminal' && !a.scopes.includes('terminal'))
            throw new Fault('DENIED', 'Terminal control requires terminal permission.')
          if (!job.receipt || ['launching', 'unknown'].includes(job.state) || (isMessage && job.error))
            throw new Fault('OUTCOME_UNKNOWN', 'Wait for a confirmed receipt before controlling the agent.')
          job.control = action
          if (messageKey) (job.messages ??= {})[messageKey] = { fingerprint, submitted: false }
          return { job }
        })
        const { job: j, replay } = reservation
        if (replay) return { jobId: x.jobId, submitted: true, turnId: replay.turnId }
        db.kick()
        if (finished(j)) return view(j)
        const settleMessage = async (submitted: boolean, turnId?: string, rejected = false) => {
          await db.tx((s) => {
            const job = find(s, x.jobId, a)
            job.control = undefined
            if (messageKey) {
              if (rejected) delete job.messages![messageKey]
              else job.messages![messageKey] = { fingerprint, submitted, turnId }
            }
            if (turnId && job.receipt?.chatId) {
              if (!job.receipt.turnId) job.receipt.turnId = turnId
              else if (job.receipt.turnId !== turnId && !job.pendingTurns?.includes(turnId))
                (job.pendingTurns ??= []).push(turnId)
            }
          })
        }
        try {
          const receipt = await backend.control(j.input, j.receipt!, isMessage ? x.mode : action, x.prompt, a)
          if (isMessage) {
            try {
              await settleMessage(true, receipt?.turnId)
            } catch {
              if (receipt?.turnId) throw new UnconfirmedWrite(receipt.turnId)
              throw new Fault(
                'OUTCOME_UNKNOWN',
                'Message may have been accepted. Inspect the original conversation before retrying.',
              )
            }
            return { jobId: x.jobId, submitted: true, turnId: receipt?.turnId }
          }
          if (action === 'cancel' && j.input.mode === 'terminal' && j.receipt?.terminalId) {
            // A successful terminal.close confirms the agent was stopped.
            await db.tx((s) => transition(s, find(s, x.jobId, a), { state: 'cancelled' }))
            db.kick()
          }
        } catch (err) {
          if (isMessage) {
            // CLI write failures are normalized to OUTCOME_UNKNOWN unless explicitly rejected.
            await settleMessage(
              false,
              err instanceof UnconfirmedWrite ? err.requestId : undefined,
              err instanceof Fault && err.code !== 'OUTCOME_UNKNOWN',
            )
          }
          if (!isMessage && err instanceof Fault && ['DENIED', 'UNSUPPORTED'].includes(err.code)) {
            await db.tx((s) => {
              find(s, x.jobId, a).control = undefined
            })
          }
          throw err
        }
        return { jobId: x.jobId, submitted: true }
      },
    })
  }
  return { tools, counts: db.counts, close: db.close }
}
