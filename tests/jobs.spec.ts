import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { createJobs } from '../src/jobs'
import { Fault, UnconfirmedWrite, type Context, type Actor, type Store, type Signal } from '../src/types'
import type { Backend, Launch } from '../src/jobs/backend'
import { createOrca } from '../src/orca'

const owner: Actor = { id: 'owner', scopes: ['read', 'dispatch', 'approval'], allowed: () => true }
const outsider: Actor = { ...owner, id: 'other' }
const task = {
  provider: 'codex',
  hostId: 'local',
  projectId: 'p',
  workspaceId: 'w',
  prompt: 'sensitive task',
}
const listener = 'workspace.changed'
async function until(check: () => boolean | Promise<boolean>) {
  for (let i = 0; i < 150; i++) {
    if (await check()) return
    await delay(10)
  }
  assert.fail('condition not met')
}
function fixture() {
  const handlers = new Map<string, (value?: unknown) => void>()
  const values = new Map<string, unknown>()
  const store: Store = {
    async get<T>(key: string, fallback: T) {
      return values.has(key) ? (values.get(key) as T) : fallback
    },
    async set(key, value) {
      values.set(key, value)
    },
  }
  const published: Signal[] = []
  const launches: Launch[] = []
  const branch = { id: 'w', projectId: 'p', hostId: 'local', branch: 'main', status: { state: 'inactive' } }
  const ctx: Context = {
    store,
    secrets: store,
    actor: (id) => (id === owner.id ? owner : outsider),
    refresh() {},
    parallelism: () => 2,
    signal: new AbortController().signal,
    orca: {
      host: { has: () => true, call: async () => ({ workspaces: [branch] }) },
      events: {
        on(name: string, handler: () => void) {
          handlers.set(name, handler)
          return {
            dispose() {
              handlers.delete(name)
            },
          }
        },
      },
    },
    async publish(e) {
      published.push(e)
    },
  }
  const backend: Backend = {
    async launch(input) {
      launches.push(input)
      return { sessionId: input.sessionId ?? input.jobId, terminalId: input.jobId }
    },
    async monitor() {
      return { state: 'running' }
    },
    async control() {},
  }
  async function open() {
    const jobs = await createJobs(ctx, backend)
    const call = (name: string, input: unknown, actor = owner) => {
      const tool = jobs.tools.find((t) => t.name === name)!
      return tool.run(tool.schema.parse(input), actor, ctx.signal)
    }
    const status = (jobId: unknown) => call('job_status', { jobId })
    const poll = () => handlers.get(listener)!()
    return { ...jobs, call, poll, status }
  }
  return { ctx, values, handlers, published, backend, launches, branch, open }
}
test('lost dispatch response is reconciled after restart, no duplicate, private state encrypted', async (t) => {
  const f = fixture()
  let workers = 0
  f.backend.launch = async (input, a, save) => {
    await save({ runId: 'run', taskId: 'task' })
    workers++
    throw new Fault('OUTCOME_UNKNOWN', 'lost')
  }
  f.backend.monitor = async (input, r) => {
    assert.equal(r?.taskId, 'task')
    return { state: 'completed', receipt: { dispatchId: 'dispatch' }, result: 'private result' }
  }
  const args = { ...task, idempotencyKey: 'one' }
  const first = await f.open()
  const [x, y] = await Promise.all([first.call('agent_start', args), first.call('agent_start', args)])
  assert.equal(x.jobId, y.jobId)
  await until(async () => (await first.status(x.jobId)).state === 'unknown')
  await first.close()
  assert.equal(f.handlers.size, 0)
  const second = await f.open()
  t.after(second.close)
  const job = await second.call('agent_start', args)
  assert.equal(job.jobId, x.jobId)
  await until(() => f.published.length > 0)
  assert.equal(f.published[0].type, 'agent.completed')
  assert.equal(f.published[0].dispatchId, 'dispatch')
  assert.equal((await second.call('job_result', { jobId: job.jobId })).result, 'private result')
  assert.equal(workers, 1)
  assert.doesNotMatch(JSON.stringify([...f.values, ...f.published]), /sensitive task|private result/)
  await assert.rejects(second.call('job_status', { jobId: x.jobId }, outsider), { code: 'NOT_FOUND' })
  await assert.rejects(second.call('agent_start', { ...args, model: 'other' }), { code: 'CONFLICT' })
})
test('worktree locks, bounded host concurrency, independent hosts and cancellation while queued', async (t) => {
  const f = fixture()
  const j = await f.open()
  t.after(j.close)
  const first = await j.call('agent_start', task)
  const second = await j.call('agent_start', task)
  await j.call('agent_start', { ...task, workspaceId: 'other' })
  const fourth = await j.call('agent_start', { ...task, workspaceId: 'overflow' })
  await j.call('agent_start', { ...task, hostId: 'ssh:remote', model: 'xyz' })
  await until(() => f.launches.length === 3)
  assert.deepEqual(
    f.launches.map((l) => l.workspaceId),
    ['w', 'other', 'w'],
  )
  assert.equal(f.launches[2].hostId, 'ssh:remote')
  assert.equal((await j.call('job_cancel', { jobId: fourth.jobId })).state, 'cancelled')
  f.backend.monitor = async (input) => ({ state: input.jobId === first.jobId ? 'completed' : 'running' })
  j.poll()
  await until(() => f.launches.length === 4)
  assert.equal(f.launches[3].jobId, second.jobId)
  assert.equal(j.counts().active, 3)
})
test('inactive terminals free capacity only after matching reads and keep conflicting work fenced', async (t) => {
  const f = fixture()
  const now = t.mock.method(Date, 'now')
  let clock = Date.now()
  now.mock.mockImplementation(() => clock)
  f.ctx.parallelism = () => 1
  let state = 'done',
    reads = 0
  f.ctx.orca.host.call = async (method: string) => {
    if (method === 'workspace.list') return { workspaces: [f.branch] }
    if (method === 'terminal.list') return { terminals: [] }
    reads++
    const id = f.launches[0].jobId
    return { agents: state === 'absent' ? [] : [{ agent: 'codex', sessionId: id, terminalId: id, state }] }
  }
  f.backend.monitor = (await createOrca(f.ctx, async () => assert.fail())).monitor
  let jobs = await f.open()
  t.after(() => jobs.close())
  const { jobId } = await jobs.call('agent_start', { ...task, mode: 'terminal' })
  await until(async () => (await jobs.status(jobId)).state === 'running')
  const blocked = await jobs.call('agent_start', task)
  const other = await jobs.call('agent_start', { ...task, workspaceId: 'other' })
  async function poll() {
    const prev = reads
    jobs.poll()
    await until(() => reads > prev)
    await delay(15)
  }
  await poll()
  assert.equal((await jobs.status(other.jobId)).state, 'queued')
  state = 'working'
  clock += 6000
  await poll()
  state = 'done'
  await poll()
  assert.equal(f.launches.length, 1)
  clock += 6000
  await poll()
  await until(async () => (await jobs.status(other.jobId)).state === 'running')
  const idle = await jobs.status(jobId)
  assert.equal(idle.state, 'unknown')
  assert.equal(idle.inactiveTerminal, 'done')
  assert.equal(idle.workspaceReserved, true)
  assert.equal(f.published.length, 0)
  assert.equal((await jobs.status(blocked.jobId)).state, 'queued')
  await jobs.close()
  state = 'absent'
  jobs = await f.open()
  await delay(25)
  assert.equal((await jobs.status(jobId)).inactiveTerminal, undefined)
  clock += 6000
  await poll()
  assert.equal((await jobs.status(jobId)).inactiveTerminal, 'absent')
  const args = { jobId, terminalId: jobId, confirmedStopped: true }
  await assert.rejects(jobs.call('job_release', args, outsider), { code: 'NOT_FOUND' })
  await assert.rejects(jobs.call('job_release', { ...args, terminalId: 'other' }), { code: 'CONFLICT' })
  state = 'working'
  await assert.rejects(jobs.call('job_release', args), { code: 'CONFLICT' })
  state = 'absent'
  f.ctx.parallelism = () => 2
  const release = await jobs.call('job_release', args)
  assert.equal(release.state, 'unknown')
  assert.equal(release.workspaceReserved, false)
  await until(async () => (await jobs.status(blocked.jobId)).state === 'running')
  await assert.rejects(jobs.call('job_release', args), { code: 'CONFLICT' })
  assert.equal(f.published.length, 0)
})
test('approval is bound to actor, action, allowed choice, expiry and durable claim', async (t) => {
  const f = fixture()
  const j = await f.open()
  t.after(j.close)
  const { jobId } = await j.call('agent_start', task)
  await until(async () => (await j.status(jobId)).state === 'running')
  const approval = {
    requestId: 'one',
    action: 'protected operation',
    choices: ['approve' as const],
    expiresAt: Date.now() + 30000,
  }
  f.backend.monitor = async () => ({ state: 'approval_required', approval })
  j.poll()
  await until(() => j.counts().pending === 1)
  const { requests } = await j.call('approval_list', {})
  const x = {
    jobId,
    requestId: 'one',
    actionHash: (requests as any[])[0].actionHash,
    choice: 'approve',
    authorized: true,
  }
  await assert.rejects(j.call('approval_decide', x), { code: 'UNSUPPORTED' })
  let decisions = 0
  f.backend.decide = async () => {
    decisions++
  }
  await assert.rejects(j.call('approval_decide', x, outsider), { code: 'NOT_FOUND' })
  await assert.rejects(j.call('approval_decide', { ...x, choice: 'reject' }), { code: 'CONFLICT' })
  await assert.rejects(j.call('approval_decide', { ...x, actionHash: 'old' }), { code: 'CONFLICT' })
  const results = await Promise.allSettled([j.call('approval_decide', x), j.call('approval_decide', x)])
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  assert.equal(decisions, 1)
  f.backend.monitor = async () => ({
    state: 'approval_required',
    approval: { ...approval, requestId: 'expired', expiresAt: 1 },
  })
  j.poll()
  await until(async () => (await j.status(jobId)).requestId === 'expired')
  assert.deepEqual((await j.call('approval_list', {})).requests, [])
  f.backend.monitor = async () => ({ state: 'completed' })
  j.poll()
  await until(() => f.published.some((e) => e.type === 'agent.completed'))
  assert.doesNotMatch(JSON.stringify(f.published), /protected operation/)
})
test('chat auto selection checks workspace, branch, topic and completed state; follow-up waits', async (t) => {
  const f = fixture()
  const j = await f.open()
  t.after(j.close)
  const args = { ...task, mode: 'chat', strategy: 'auto', contextKey: 'topic' }
  const first = await j.call('agent_start', args)
  assert.equal(first.strategy, 'fresh')
  await until(async () => (await j.status(first.jobId)).state === 'running')
  const next = await j.call('agent_followup', { jobId: first.jobId, prompt: 'followup' })
  assert.equal(next.state, 'queued')
  f.backend.monitor = async () => ({ state: 'completed' })
  j.poll()
  await until(async () => (await j.status(next.jobId)).state === 'running')
  assert.equal(f.launches[1].sessionId, first.jobId)
  j.poll()
  await until(async () => (await j.status(next.jobId)).state === 'completed')
  assert.equal((await j.call('agent_start', args)).strategy, 'reuse')
  f.branch.branch = 'other'
  assert.equal((await j.call('agent_start', args)).strategy, 'fresh')
})
test('manual native events never treat unconfirmed done as completion', async (t) => {
  const f = fixture()
  const j = await f.open()
  t.after(j.close)
  const emit = f.handlers.get('agent.status.changed')!
  const e = { workspaceListId: 'w', paneKey: 'pane', receivedAt: Date.now(), state: 'done' }
  emit(e)
  emit({ ...e, state: 'blocked' })
  emit({ ...e, mainAgent: { state: 'done', outcome: 'success', stateStartedAt: 1 } })
  await until(() => f.published.length >= 2)
  assert.deepEqual(
    f.published.map((e) => e.type),
    ['agent.attention_required', 'agent.completed'],
  )
})
test('offline and online signals do not move a running job', async (t) => {
  const f = fixture()
  const j = await f.open()
  t.after(j.close)
  const { jobId } = await j.call('agent_start', { ...task, hostId: 'ssh:one' })
  await until(async () => (await j.status(jobId)).state === 'running')
  f.backend.monitor = async () => {
    throw new Fault('OFFLINE', 'offline')
  }
  j.poll()
  await until(() => f.published.length === 1)
  f.backend.monitor = async () => ({ state: 'running' })
  j.poll()
  await until(() => f.published.length === 2)
  assert.deepEqual(
    f.published.map((e) => e.type),
    ['host.offline', 'host.online'],
  )
  assert.equal(f.launches.length, 1)
  assert.equal(f.launches[0].hostId, 'ssh:one')
})
test('revoking a grant cancels its queued work but allows narrow monitoring to release a lock', async (t) => {
  const f = fixture()
  const j = await f.open()
  t.after(j.close)
  const running = await j.call('agent_start', task)
  const queued = await j.call('agent_start', task)
  await until(async () => (await j.status(running.jobId)).state === 'running')
  f.ctx.actor = (id) => (id === owner.id ? undefined : outsider)
  let observer: Actor | undefined
  f.backend.monitor = async (input, receipt, a) => {
    observer = a
    return { state: 'completed' }
  }
  const next = await j.call('agent_start', task, outsider)
  j.poll()
  await until(async () => (await j.call('job_status', { jobId: next.jobId }, outsider)).state === 'running')
  assert.equal(f.launches.length, 2)
  assert.equal((await j.status(queued.jobId)).state, 'cancelled')
  assert.deepEqual(observer?.scopes, ['read'])
  assert.equal(observer?.allowed('ssh:one'), false)
  assert.equal(observer?.allowed('local', 'foreign'), false)
})
test('a failed intent write never launches a worker', async (t) => {
  const f = fixture()
  const j = await f.open()
  t.after(j.close)
  f.ctx.store.set = async () => {
    throw new Error('store unavailable')
  }
  await assert.rejects(j.call('agent_start', task), /store unavailable/)
  assert.equal(j.counts().active, 0)
  assert.equal(f.launches.length, 0)
})
test('terminal cancellation requires separate authorization and a confirmed close', async (t) => {
  const f = fixture()
  const j = await f.open()
  t.after(j.close)
  const { jobId } = await j.call('agent_start', { ...task, mode: 'terminal' })
  await until(async () => (await j.status(jobId)).state === 'running')
  await assert.rejects(j.call('job_cancel', { jobId }), { code: 'DENIED' })
  await j.call('job_cancel', { jobId }, { ...owner, scopes: ['terminal', 'dispatch'] })
  await until(() => f.published.some((e) => e.type === 'agent.cancelled'))
  assert.equal((await j.status(jobId)).state, 'cancelled')
})
test('pending event survives a crash between publication and acknowledgement', async (t) => {
  const f = fixture()
  let pending: Signal | undefined
  f.ctx.publish = async (e) => {
    pending = e
    throw Error('simulated error')
  }
  const first = await f.open()
  const { jobId } = await first.call('agent_start', task)
  await until(async () => (await first.status(jobId)).state === 'running')
  f.backend.monitor = async () => ({ state: 'completed' })
  first.poll()
  await until(() => !!pending)
  await first.close()
  f.ctx.publish = async (e) => {
    f.published.push(e)
  }
  const second = await f.open()
  t.after(second.close)
  await until(() => f.published.length === 1)
  assert.equal(f.published[0].dedupKey, pending?.dedupKey)
  assert.equal(f.published[0].occurredAt, pending?.occurredAt)
})

test('agent_start advertises valid strategies and checks session namespaces before dispatch', async (t) => {
  const f = fixture()
  const jobs = await f.open()
  t.after(jobs.close)
  const tool = jobs.tools.find((t) => t.name === 'agent_start')!
  const schema = tool.schema
  const json = schema.toJSONSchema({ io: 'input', target: 'draft-7' })
  assert.deepEqual((json.properties?.strategy as { enum?: string[] }).enum, [
    'fresh',
    'resume',
    'reuse',
    'auto',
  ])
  assert.doesNotMatch(tool.description, /fork/i)
  const chat = { ...task, mode: 'chat', strategy: 'reuse' }
  const terminal = { ...task, mode: 'terminal', strategy: 'resume', prompt: undefined }
  for (const input of [
    { ...task, strategy: 'fork' },
    { ...task, prompt: undefined },
    { ...task, effort: 'high' },
    { ...task, mode: 'chat', strategy: 'auto' },
    { ...task, mode: 'chat', taskId: 'task', runId: 'run' },
    { ...task, retryOf: 'd', prompt: undefined },
    { ...task, runId: 'run', prompt: undefined },
    { ...task, runId: 'run', taskId: 'task' },
    chat,
    terminal,
    { ...chat, orcaSessionId: 'o', model: 'm' },
    { ...terminal, providerSessionId: 'p', prompt: 'more' },
    { ...terminal, providerSessionId: 'p', mode: 'chat' },
  ])
    assert.equal(schema.safeParse(input).success, false, JSON.stringify(input))
  for (const input of [
    { ...chat, providerSessionId: 'p' },
    { ...terminal, orcaSessionId: 'o' },
    { ...task, sessionId: 'legacy' },
    { ...chat, sessionId: 'legacy', orcaSessionId: 'o' },
    { ...terminal, providerSessionId: 'p', orcaSessionId: 'o' },
  ]) {
    const parsed = schema.safeParse(input)
    assert.ok(
      parsed.error?.issues.some((i) => i.code === 'custom' && i.params?.code === 'INVALID_IDENTIFIER_TYPE'),
    )
  }
  assert.ok(schema.safeParse({ ...task, prompt: undefined, runId: 'run', taskId: 't', retryOf: 'd' }).success)
  assert.equal(f.launches.length, 0)
})

test('explicit session IDs and legacy aliases share idempotency keys, with typed job receipts', async (t) => {
  const f = fixture()
  const jobs = await f.open()
  t.after(jobs.close)
  for (const [strategy, mode, key] of [
    ['reuse', 'chat', 'orcaSessionId'],
    ['resume', 'terminal', 'providerSessionId'],
  ] as const) {
    const args = {
      ...task,
      mode,
      strategy,
      prompt: mode === 'chat' ? task.prompt : undefined,
      workspaceId: mode,
      idempotencyKey: mode,
      contextKey: mode === 'chat' ? 'topic' : undefined,
    }
    const original = await jobs.call('agent_start', { ...args, sessionId: mode })
    const retry = await jobs.call('agent_start', { ...args, [key]: mode })
    assert.equal(retry.jobId, original.jobId)
    await until(async () => (await jobs.status(original.jobId)).state === 'running')
    const result = await jobs.call('job_result', { jobId: original.jobId })
    assert.equal(result[key], mode)
    assert.equal(result.sessionId, mode)
    assert.equal(result[mode === 'chat' ? 'providerSessionId' : 'orcaSessionId'], undefined)
    await assert.rejects(jobs.call('job_status', { jobId: original.jobId }, outsider), { code: 'NOT_FOUND' })
  }
  assert.deepEqual(
    f.launches.map((x) => x.sessionId),
    ['chat', 'terminal'],
  )
})

test('message intent survives concurrent retries, an ambiguous response and a restart', async (t) => {
  const f = fixture()
  const j = await f.open()
  const { jobId } = await j.call('agent_start', { ...task, mode: 'chat' })
  await until(async () => (await j.status(jobId)).state === 'running')
  const input = { jobId, prompt: 'demo', idempotencyKey: 'send-once' }
  let count = 0
  f.backend.control = async () => {
    count++
    await delay(15)
    if (count === 2) throw new Fault('OUTCOME_UNKNOWN', 'lost')
    return { turnId: 'one' }
  }
  const [first, second] = await Promise.allSettled([
    j.call('agent_message', input),
    j.call('agent_message', input),
  ])
  assert.equal(first.status, 'fulfilled')
  assert.equal(second.status, 'rejected')
  assert.equal(count, 1)
  const uncertain = { ...input, idempotencyKey: 'uncertain' }
  await assert.rejects(j.call('agent_message', uncertain), { code: 'OUTCOME_UNKNOWN' })
  await j.close()
  const reopened = await f.open()
  t.after(reopened.close)
  assert.equal((await reopened.call('agent_message', input)).turnId, 'one')
  await assert.rejects(reopened.call('agent_message', uncertain), { code: 'OUTCOME_UNKNOWN' })
  await assert.rejects(reopened.call('agent_message', { ...input, prompt: 'changed' }), { code: 'CONFLICT' })
  await assert.rejects(reopened.call('agent_message', input, outsider), { code: 'NOT_FOUND' })
  assert.equal(count, 2)
})
test('hold the workspace through all chat receipts and recover a pending message after restart', async (t) => {
  const f = fixture()
  f.backend.launch = async () => ({ sessionId: 'chat', chatId: 'chat', turnId: 'first' })
  let n = 0
  f.backend.control = async () => {
    if (++n === 1) throw new Fault('OFFLINE', 'read failed before send')
    if (n === 2) return { turnId: 'second' }
    throw new UnconfirmedWrite('third')
  }
  const j = await f.open()
  const { jobId } = await j.call('agent_start', { ...task, mode: 'chat' })
  await until(async () => (await j.status(jobId)).state === 'running')
  const msg = { jobId, prompt: 'more', idempotencyKey: 'a' }
  await assert.rejects(j.call('agent_message', msg), { code: 'OFFLINE' })
  assert.equal((await j.call('agent_message', msg)).turnId, 'second')
  await assert.rejects(j.call('agent_message', { ...msg, idempotencyKey: 'b' }), { code: 'OUTCOME_UNKNOWN' })
  const next = await j.call('agent_start', task)
  await j.close()
  f.backend.monitor = async () => ({ state: 'completed' })
  const restored = await f.open()
  t.after(restored.close)
  for (const turn of ['second', 'third']) {
    await until(async () => (await restored.status(jobId)).turnId === turn)
    assert.equal((await restored.status(next.jobId)).state, 'queued')
    restored.poll()
  }
  await until(async () => (await restored.status(next.jobId)).state === 'running')
  assert.equal((await restored.status(jobId)).state, 'completed')
  assert.equal(n, 3)
})
test('job_status exposes a precise adapter rejection only to the caller', async (t) => {
  const f = fixture()
  f.backend.launch = async () => {
    throw new Fault('UNSUPPORTED', 'Model or effort unavailable for this provider.')
  }
  const jobs = await f.open()
  t.after(jobs.close)
  const { jobId } = await jobs.call('agent_start', { ...task, model: 'missing' })
  await until(async () => (await jobs.status(jobId)).state === 'failed')
  assert.match(((await jobs.status(jobId)).error as { message: string }).message, /Model or effort/)
  assert.doesNotMatch(JSON.stringify(f.published), /Model or effort/)
})
