import test from 'node:test'
import assert from 'node:assert/strict'
import { Fault, type Actor, type Context } from '../src/types'
import { createOrca } from '../src/orca'
import { workerState } from '../src/orca/backend'
import { parse, safe, type Cli } from '../src/orca/cli'
import { Route } from '../src/orca/route'
import { addReferences, resolveTarget } from '../src/workspace-ref'
import type { Launch } from '../src/jobs/backend'

const actor: Actor = {
  id: 'me',
  allowed: () => true,
  scopes: ['read', 'dispatch'],
}
const t: Launch = {
  hostId: 'local',
  projectId: 'repo',
  workspaceId: 'w',
  provider: 'codex',
  jobId: 'job',
  strategy: 'fresh',
  mode: 'tracked',
  prompt: 'test',
}
function context() {
  const map = new Map<string, unknown>()
  return {
    signal: new AbortController().signal,
    orca: { host: { has: () => false } },
    store: {
      get: async (key: string, init: unknown) => map.get(key) ?? init,
      set: async (key: string, value: unknown) => {
        map.set(key, value)
      },
    },
  } as unknown as Context
}
test('CLI errors do not echo private arguments and ambiguous writes never retry', () => {
  assert.throws(() => parse('{"ok":false,"error":{"code":"timeout","message":"private"}}', true), {
    code: 'OUTCOME_UNKNOWN',
  })
  assert.throws(() => safe('--command'), { code: 'INVALID_INPUT' })
  assert.throws(() => parse('{"ok":true,"result":[]}', false))
})
test('lost chat response uses only the original request for reconciliation', async () => {
  const requestId = 'ea12dc5a-e2cc-4db4-9016-37e402d443e5'
  const input: Launch = { ...t, mode: 'chat', strategy: 'reuse', sessionId: 'chat' }
  let sends = 0
  let wait: Record<string, string> = { status: 'timed_out' }
  const adapter = await createOrca(context(), async (args, write) => {
    if (args[0] === 'worktree') return { worktrees: [{ id: 'w', projectId: 'repo', hostId: 'local' }] }
    if (args[1] === 'list')
      return {
        agents: [
          {
            hostId: 'local',
            worktreeId: 'w',
            kind: 'chat',
            agent: 'codex',
            orcaSessionId: 'chat',
            state: 'done',
          },
        ],
      }
    if (write) {
      sends++
      return parse(
        JSON.stringify({ ok: false, error: { code: 'operation_unknown', data: { requestId } } }),
        true,
      )
    }
    assert.deepEqual(args.slice(0, 3), ['agent', 'wait', requestId])
    return wait
  })
  let receipt = {}
  await assert.rejects(
    adapter.launch(input, actor, async (r) => {
      receipt = r
    }),
    { code: 'OUTCOME_UNKNOWN' },
  )
  assert.deepEqual(receipt, { sessionId: 'chat', chatId: 'chat', turnId: requestId })
  for (const [outcome, state] of [
    ['success', 'completed'],
    ['cancellation', 'cancelled'],
    ['failure', 'failed'],
    ['future', 'unknown'],
  ]) {
    wait = { status: 'done', outcome }
    assert.equal((await adapter.monitor(input, receipt, actor)).state, state)
  }
  wait = { status: 'done', outcome: 'success', orcaSessionId: 'different' }
  await assert.rejects(adapter.monitor(input, receipt, actor), { code: 'DENIED' })
  await assert.rejects(adapter.control(input, receipt, 'steer', 'test', actor), { code: 'CONFLICT' })
  assert.equal(sends, 1)
})
test('terminal snapshots require an unambiguous receipt and complete inventories', async () => {
  const ctx = context()
  const agent = { agent: 'codex', terminalId: 'terminal', sessionId: 'session', state: 'done' }
  let agents: object[] = [agent],
    terminals: object[] = [],
    truncated = false
  ctx.orca.host = {
    has: () => true,
    call: async (m: string) => {
      if (m === 'workspace.list') return { workspaces: [{ ...t, id: t.workspaceId }] }
      if (m === 'terminal.list') return { terminals, truncated }
      return { agents }
    },
  }
  const adapter = await createOrca(ctx, async () => assert.fail())
  const monitor = () => adapter.monitor({ ...t, mode: 'terminal' }, agent, actor)
  assert.equal((await monitor()).inactiveTerminal, 'done')
  for (const outcome of ['success', 'failure', 'interruption', 'cancellation']) {
    agents = [{ ...agent, outcome }]
    assert.equal(
      (await monitor()).state,
      (
        {
          success: 'completed',
          failure: 'failed',
          interruption: 'interrupted',
          cancellation: 'cancelled',
        } as Record<string, string>
      )[outcome],
    )
  }
  for (const entries of [
    [agent, agent],
    [{ ...agent, agent: 'other' }],
    [{ ...agent, sessionId: 'other' }],
  ]) {
    agents = entries
    await assert.rejects(monitor(), { code: 'DENIED' })
  }
  agents = []
  terminals = [{ id: 'terminal' }]
  assert.equal((await monitor()).inactiveTerminal, undefined)
  terminals = []
  truncated = true
  assert.equal((await monitor()).inactiveTerminal, undefined)
  truncated = false
  assert.equal((await monitor()).inactiveTerminal, 'absent')
  agents = [{ ...agent, terminalId: 'other' }]
  assert.equal((await monitor()).inactiveTerminal, undefined)
  const residual = { ...agent, terminalId: null, outcome: 'success' }
  agents = [residual]
  assert.deepEqual(await monitor(), { state: 'unknown', inactiveTerminal: 'absent' })
  for (const list of [
    [residual, residual],
    [{ ...residual, sessionId: 'different' }],
    [{ ...residual, agent: 'different' }],
  ]) {
    agents = list
    assert.deepEqual(await monitor(), { state: 'unknown' })
  }
  agents = [{ ...residual, state: 'working' }]
  assert.deepEqual(await monitor(), { state: 'running' })
  agents = [{ ...residual, state: 'blocked' }]
  assert.deepEqual(await monitor(), { state: 'waiting' })
  agents = [residual]
  terminals = [{ id: 'terminal' }]
  assert.deepEqual(await monitor(), { state: 'unknown' })
  agents = [{ ...agent, state: 'waiting' }]
  assert.equal((await monitor()).state, 'waiting')
})
test('offline SSH does not move a request to local', async () => {
  const orca = await createOrca(context(), async (args) => {
    assert.deepEqual(args, ['host', 'list'])
    return { hosts: [{ id: 'id', kind: 'ssh', connected: false }] }
  })
  await assert.rejects(
    orca.launch({ ...t, hostId: 'ssh:id' }, actor, async () => {}),
    { code: 'OFFLINE' },
  )
})
test('paired commands target exact environment and reject missing models before writes', async () => {
  const orca = await createOrca(context(), async (args, write) => {
    if (args[0] === 'host') return { hosts: [{ id: 'uuid', kind: 'environment' }] }
    assert.deepEqual(args.slice(-2), ['--environment', 'uuid'])
    assert.ok(!write)
    return args[0] === 'agent'
      ? { models: [{ id: 'other' }] }
      : { worktrees: [{ id: 'w', projectId: 'repo', hostId: 'local' }] }
  })
  await assert.rejects(
    orca.launch({ ...t, hostId: 'runtime:uuid', model: 'explicit' }, actor, async () => {}),
    { code: 'UNSUPPORTED' },
  )
})
test('no CLI fallback after a denied plugin API call', async () => {
  const ctx = context()
  ctx.orca.host = {
    has: () => true,
    call: async () => {
      throw { code: 'not_permitted' }
    },
  }
  const orca = await createOrca(ctx, async () => assert.fail())
  await assert.rejects(
    orca.launch(t, actor, async () => {}),
    { code: 'DENIED' },
  )
})
test('dispatch recovery uses the original task, with no replay or cross-client reads', async () => {
  const ctx = context()
  let starts = 0
  const dispatch = {
    id: 'd',
    taskId: 'q',
    runId: 'r',
    retryOfDispatchId: null,
  }
  const exec: Cli = async (args) => {
    switch (args[1]) {
      case 'list':
        return { worktrees: [{ id: 'w', projectId: 'repo', hostId: 'local' }] }
      case 'create':
        return { terminal: { handle: 'term' } }
      case 'run-create':
        return { run: { id: 'r' } }
      case 'task-create':
        return { task: { id: 'q' } }
      case 'worker-start':
        starts++
        throw Error('lost')
      case 'dispatch-show':
        return { dispatch: { id: 'd', task_id: 'q' } }
      case 'worker-show':
        return { dispatch, worker: { state: 'ready' } }
      default:
        assert.fail('unexpected invocation')
    }
  }
  const orca = await createOrca(ctx, exec)
  let partial = {}
  await assert.rejects(
    orca.launch(t, actor, async (x) => {
      partial = x
    }),
    /lost/,
  )
  assert.equal((await orca.monitor(t, partial, actor)).receipt?.dispatchId, 'd')
  assert.equal(starts, 1)
  await assert.rejects(new Route(ctx, exec, { ...actor, id: 'other' }, 'local').own(t, 'd', 'dispatch'), {
    code: 'DENIED',
  })
})
test('only authoritative worker outcomes prove completion', () => {
  assert.equal(workerState({ worker: { state: 'ready' } }).state, 'running')
  assert.equal(
    workerState({ observation: { agentWait: { reason: 'permission' } } }).state,
    'approval_required',
  )
  assert.equal(workerState({ projection: { outcome: 'succeeded' } }).state, 'completed')
  assert.equal(workerState({ observation: { agentWait: { reason: 'question' } } }).state, 'question')
})
test('installed Orca CLI read-only discovery', { skip: process.env.ORCA_LIVE !== '1' }, async () => {
  const ctx = context()
  const orca = await createOrca(ctx)
  const call = (name: string, input: object) =>
    orca.tools.find((x) => x.name === name)!.run(input, actor, ctx.signal)
  assert.ok((await orca.hosts()).some((h) => h.hostId === 'local'))
  const projects = (await call('project_list', { hostId: 'local' })).projects as { id: string }[]
  assert.ok(projects.length)
  const projectId = projects[0].id
  const workspaces = (await call('workspace_list', { hostId: 'local', projectId })).workspaces as {
    id: string
  }[]
  assert.ok(workspaces.length)
  const target = {
    hostId: 'local',
    projectId,
    workspaceId: workspaces[0].id,
  }
  const providers = (await call('provider_list', target)).providers as {
    id: string
  }[]
  if (providers.some((x) => x.id === 'codex')) await call('model_list', { ...target, provider: 'codex' })
  for (const name of ['workspace_inspect', 'provider_list', 'session_list', 'terminal_list'])
    await call(name, target)
})
import { transcript } from '../src/orca/transcript'
import { selector } from '../src/orca/route'

test('cursor returns incremental entries and reports missing or duplicated anchors', () => {
  const input = { ...t, sessionId: 's', limit: 2 }
  const entries = [{ text: 'x' }, { text: 'y' }, { text: 'z' }]
  const first = transcript(input, entries, false)
  assert.ok(first.truncated)
  const more = { ...input, cursor: first.cursor }
  assert.deepEqual(transcript(more, [...entries, { text: 'new' }], false).entries, [{ text: 'new' }])
  assert.ok(transcript(more, [{ text: 'gone' }], true).gap)
  assert.ok(transcript(more, [...entries, ...entries], true).gap)
})
test('manual chat reuse is pinned to one principal, host and workspace', async () => {
  const ctx = context()
  const first = new Route(ctx, async () => ({}), actor, 'local')
  const second = new Route(ctx, async () => ({}), { ...actor, id: 'other' }, 'local')
  await first.session(t, 's', true)
  await assert.rejects(second.session(t, 's', true), { code: 'DENIED' })
  await assert.rejects(first.session({ ...t, workspaceId: 'other' }, 's'), {
    code: 'DENIED',
  })
  await second.session({ ...t, hostId: 'runtime:other' }, 's', true)
  assert.equal(selector('identity:test'), 'identity:test')
  assert.equal(selector('repo::path'), 'id:repo::path')
})
const target = { hostId: 'local', projectId: 'repo', workspaceId: 'w' }
test('canonical CLI projects require a matching native repo, setup and identity for discovery and reuse', async () => {
  const ctx = context()
  const scope = { ...target, workspaceId: 'identity:wt2:local:one' }
  const path = 'F:\\repo'
  const setup = { hostId: 'local', id: 'repo', repoId: 'repo', projectId: 'github:owner/name' }
  const worktree = {
    ...setup,
    id: 'raw',
    path,
    projectHostSetupId: setup.id,
    identity: { key: 'wt2:local:one', executionHostId: 'local' },
  }
  const history = [null, '', 123, 'past', 'private'].map((sessionId) => ({
    ...scope,
    agent: 'claude',
    sessionId,
    running: false,
  }))
  ctx.orca.host = {
    has: (m: string) => ['workspace.list', 'agent.listSessions'].includes(m),
    call: async (m: string) =>
      m === 'workspace.list'
        ? { workspaces: [{ ...scope, id: scope.workspaceId, path }] }
        : { sessions: history },
  }
  const chats = ['idle', 'busy', 'hidden', 'duplicate', 'duplicate', null].map((orcaSessionId) => ({
    hostId: 'local',
    worktreeId: 'raw',
    kind: 'chat',
    agent: 'claude',
    title: 'same',
    orcaSessionId,
    providerSessionId: orcaSessionId === 'hidden' ? 'private' : null,
    state: orcaSessionId === 'busy' ? 'working' : 'done',
  }))
  const writes: string[][] = []
  const exec: Cli = async (args, write) => {
    if (write) writes.push(args)
    switch (args.slice(0, 2).join(' ')) {
      case 'project setups':
        return { setups: [setup] }
      case 'terminal list':
        assert.equal(args[3], scope.workspaceId)
        return {
          terminals: [
            { worktreeId: 'raw', handle: 'good' },
            { worktreeId: 'raw', handle: 'private' },
            { worktreeId: 'raw', handle: 'duplicate' },
            { worktreeId: 'raw', handle: 'duplicate' },
            { worktreeId: 'other', handle: 'other' },
            { worktreeId: 'raw', handle: 'foreign', hostId: 'ssh:other' },
          ],
        }
      case 'terminal read':
        assert.equal(args[3], 'good')
        if (args.includes('--cursor')) assert.equal(args[args.indexOf('--cursor') + 1], '0')
        return { terminal: { handle: 'good', tail: ['demo'], nextCursor: '0', draft: 'not sent' } }
      case 'worktree show':
        return { worktree }
      case 'agent list':
        return { agents: chats }
      case 'search test':
        return { hits: history.map((x) => ({ ...x, cwd: path })) }
      case 'agent send':
        return { status: 'accepted', receipt: { orcaSessionId: args[2], requestId: 'turn' } }
      default:
        return assert.fail(args.join(' '))
    }
  }
  const adapter = await createOrca(ctx, exec)
  await new Route(ctx, exec, { ...actor, id: 'other' }, 'local').session(scope, 'private', true)
  await new Route(ctx, exec, { ...actor, id: 'other' }, 'local').session(scope, 'terminal:private', true)
  const call = async (name: string, input: object = scope) => {
    const tool = adapter.tools.find((x) => x.name === name)!
    return tool.run(tool.schema.parse(await resolveTarget(ctx.store, actor, { ...input })), actor, ctx.signal)
  }
  const listed = await call('workspace_list', { hostId: 'local', projectId: 'repo' })
  await addReferences(ctx.store, actor, listed)
  const ref = { workspaceRef: (listed.workspaces as any[])[0].workspaceRef }
  assert.deepEqual(
    ((await call('terminal_list', ref)).terminals as any[]).map((x) => x.id),
    ['good'],
  )
  const first = (await call('terminal_read', { ...ref, terminalId: 'good' })).terminal as any
  assert.equal(first.draft, undefined)
  for (const cursor of [first.nextCursor, 0])
    assert.ok((await call('terminal_read', { ...ref, terminalId: 'good', cursor })).terminal)
  for (const cursor of ['-1', '0 --screen', '', null, 1.2])
    await assert.rejects(call('terminal_read', { ...ref, terminalId: 'good', cursor }))
  for (const terminalId of ['foreign', 'other', 'duplicate', 'private']) {
    await assert.rejects(call('terminal_read', { ...ref, terminalId }), { code: 'DENIED' })
    await assert.rejects(call('terminal_write', { ...ref, terminalId, text: 'demo' }), { code: 'DENIED' })
  }
  for (const input of [scope, ref]) {
    assert.deepEqual(
      ((await call('session_list', input)).sessions as any[]).map((x) => x.orcaSessionId),
      ['idle', 'busy'],
    )
    for (const tool of ['session_history', 'session_search']) {
      const out = await call(tool, tool === 'session_search' ? { ...input, query: 'test' } : input)
      assert.deepEqual(
        ((out.sessions ?? out.hits) as any[]).map((x) => x.providerSessionId),
        ['past'],
      )
    }
  }
  const launch = (sessionId: string, provider = 'claude', a = actor) =>
    adapter.launch(
      { ...t, ...scope, mode: 'chat', strategy: 'reuse', provider, sessionId },
      a,
      async () => {},
    )
  for (const orcaSessionId of ['same', 'hidden', 'duplicate', '@dev-' + 'a'.repeat(32)]) {
    assert.deepEqual((await call('session_list', { ...scope, orcaSessionId })).sessions, [])
    await assert.rejects(launch(orcaSessionId), { code: 'DENIED' })
  }
  await assert.rejects(launch('busy'), { code: 'BUSY' })
  await assert.rejects(launch('idle', 'codex'), { code: 'INVALID_INPUT' })
  for (const field of ['hostId', 'projectId', 'repoId', 'id'] as const) {
    const original = setup[field]
    setup[field] = 'other'
    await assert.rejects(call('session_list'), { code: 'DENIED' })
    setup[field] = original
  }
  worktree.identity.key = 'other'
  await assert.rejects(call('terminal_list', ref), { code: 'DENIED' })
  await assert.rejects(launch('idle'), { code: 'DENIED' })
  worktree.identity.key = 'wt2:local:one'
  assert.equal((await launch('idle')).turnId, 'turn')
  await assert.rejects(launch('idle', 'claude', { ...actor, id: 'other' }), { code: 'DENIED' })
  assert.deepEqual(writes, [['agent', 'send', 'idle', 'test', '--environment', 'local']])
})
async function discovery() {
  const ctx = context()
  const sessions = [
    { agent: 'codex', sessionId: 'history', running: false },
    { agent: 'codex', sessionId: 'provider', running: true },
  ].map((x) => ({ ...x, ...target, branch: 'main' }))
  ctx.orca.host = {
    has: (method: string) =>
      ['agent.launch', 'agent.resume', 'agent.listSessions', 'agents.list', 'workspace.list'].includes(
        method,
      ),
    call: async (method: string) => {
      if (method === 'workspace.list')
        return { workspaces: [{ ...target, id: 'w', branch: 'main', path: '/repo' }] }
      if (method === 'agent.listSessions') return { sessions }
      if (method === 'agents.list')
        return { agents: [{ terminalId: 'term', agent: 'codex', sessionId: 'provider' }] }
      return assert.fail(method)
    },
  }
  const calls: string[] = []
  const exec: Cli = async (args) => {
    const command = args.slice(0, 2).join(' ')
    calls.push(command)
    switch (command) {
      case 'agent installed':
        return { agents: [{ id: 'codex', default: true }, { id: 'unknown' }] }
      case 'search test':
        return { hits: sessions.map((x) => ({ ...x, cwd: '/repo' })) }
      case 'agent list':
        return {
          agents: [
            {
              agent: 'codex',
              hostId: 'local',
              worktreeId: 'w',
              orcaSessionId: 'conversation',
              paneKey: 'tab:pane',
              kind: 'terminal',
            },
            {
              agent: 'codex',
              hostId: 'local',
              worktreeId: 'w',
              orcaSessionId: 'chat',
              kind: 'chat',
              state: 'done',
            },
          ],
        }
      case 'terminal list':
        return { terminals: [{ handle: 'term', worktreeId: 'w', tabId: 'tab', leafId: 'pane' }] }
      case 'agent read':
        return { orcaSessionId: args[2], entries: [{ role: 'assistant', text: 'answer' }] }
      default:
        return assert.fail(command)
    }
  }
  const tools = (await createOrca(ctx, exec)).tools
  const call = (name: string, params: object = {}, principal = actor) => {
    const tool = tools.find((x) => x.name === name)!
    return tool.run(tool.schema.parse({ ...target, ...params }), principal, ctx.signal)
  }
  return { call, calls, route: new Route(ctx, exec, actor, 'local') }
}
test('provider discovery is per provider and needs no launch probes', async () => {
  const { call, calls } = await discovery()
  const { providers, capabilityNotes } = await call('provider_list')
  const list = providers as any[]
  assert.deepEqual(list[0].capabilities, {
    terminal: 'supported',
    chat: 'unknown',
    tracked: 'unknown',
    resume: 'supported',
    fork: 'unsupported',
  })
  assert.equal(list[1].capabilities.resume, 'unsupported')
  assert.ok(capabilityNotes)
  assert.deepEqual(calls, ['agent installed'])
})
test('history and search link only verified terminal identities, read accepts both Orca ID spellings', async () => {
  const { call } = await discovery()
  for (const tool of ['session_history', 'session_search']) {
    const data = await call(tool, tool === 'session_search' ? { query: 'test' } : {})
    const [past, terminal] = (data.sessions ?? data.hits) as any[]
    assert.equal(past.provider, 'codex')
    assert.equal(past.providerSessionId, past.sessionId)
    assert.equal(past.orcaSessionId, undefined)
    assert.deepEqual(past.capabilities, { read: false, reuse: false, resume: true })
    assert.equal(terminal.orcaSessionId, 'conversation')
    assert.deepEqual(terminal.capabilities, { read: true, reuse: false, resume: false })
    const read = await call('session_read', { orcaSessionId: terminal.orcaSessionId })
    assert.deepEqual(read, await call('session_read', { sessionId: terminal.orcaSessionId }))
  }
  await assert.rejects(call('session_read', { sessionId: 'history' }), { code: 'INVALID_IDENTIFIER_TYPE' })
  await assert.rejects(call('session_read', { orcaSessionId: 'conversation', sessionId: 'history' }), {
    code: 'INVALID_INPUT',
  })
  const result = await call('session_list')
  assert.equal((result.sessions as any[])[1].capabilities.reuse, true)
})
test('caller restrictions cover pinned Orca and provider IDs', async () => {
  const { route, call, calls } = await discovery()
  await route.session(target, 'provider', true)
  await route.session(target, 'chat', true)
  const second = { ...actor, id: 'other' }
  assert.deepEqual((await call('session_list', {}, second)).sessions, [])
  assert.equal(((await call('session_search', { query: 'test' }, second)).hits as any[]).length, 1)
  for (const orcaSessionId of ['conversation', 'chat', 'provider', 'missing']) {
    await assert.rejects(call('session_read', { orcaSessionId }, second), { code: 'DENIED' })
  }
  assert.ok(!calls.includes('agent read'))
})

test('native identity selectors resolve the exact CLI worktree despite repo-prefixed project IDs', async () => {
  const ctx = context()
  const target = { hostId: 'local', projectId: 'uuid', workspaceId: 'identity:wt2:local:instance' }
  const path = 'F:\\repo'
  ctx.orca.host = {
    has: (m: string) => m === 'workspace.list',
    call: async () => ({ workspaces: [{ ...target, id: target.workspaceId, path }] }),
  }
  const worktree = { hostId: 'local', id: 'raw', repoId: 'uuid', projectId: 'repo:uuid', path }
  const exec: Cli = async (args) => {
    if (args[0] === 'search') return { hits: [{ agent: 'codex', sessionId: 'past', cwd: path }] }
    assert.deepEqual(args.slice(2), ['--worktree', target.workspaceId, '--environment', 'local'])
    if (args[0] === 'worktree' && args[1] === 'show') return { worktree }
    return {
      agents: ['raw', 'other'].map((worktreeId) => ({
        worktreeId,
        hostId: 'local',
        kind: 'chat',
        orcaSessionId: worktreeId,
      })),
    }
  }
  const tools = (await createOrca(ctx, exec)).tools
  const list = () => tools.find((t) => t.name === 'session_list')!.run(target, actor, ctx.signal)
  const result = await list()
  assert.deepEqual(
    (result.sessions as { orcaSessionId: string }[]).map((x) => x.orcaSessionId),
    ['raw'],
  )
  const search = await tools
    .find((t) => t.name === 'session_search')!
    .run({ ...target, query: 'term' }, actor, ctx.signal)
  assert.equal((search.hits as unknown[]).length, 1)
  for (const [key, value] of Object.entries({
    projectId: 'repo:other',
    repoId: 'other',
    path: 'F:\\other',
    hostId: 'ssh:other',
  })) {
    const original = worktree[key as keyof typeof worktree]
    worktree[key as keyof typeof worktree] = value
    await assert.rejects(list(), { code: 'DENIED' })
    worktree[key as keyof typeof worktree] = original
  }
})
test('paired worktrees without a stored project resolve through their host setup', async () => {
  const ctx = context()
  const worktrees = [
    { id: 'a::/a', repoId: 'a', hostId: 'local', projectId: null, path: '/a' },
    { id: 'b::/b', repoId: 'b', hostId: 'local', projectId: null, path: '/b' },
    { id: 's::/s', repoId: 's', hostId: 'local', projectId: 'git:s', path: '/s' },
    { id: 'c::/c', repoId: 'c', hostId: 'local', projectId: null, path: '/c' },
    { id: 'e::/e', repoId: 'e', hostId: 'local', projectId: null, path: '/e' },
    { id: 'n::/n', hostId: 'local', projectId: null, path: '/n' },
  ]
  const setups = [
    { hostId: 'local', projectId: 'git:shared', repoId: 'a' },
    { hostId: 'local', projectId: 'git:shared', repoId: 'b' },
    { hostId: 'local', projectId: 'git:s', repoId: 's' },
    { hostId: 'ssh:other', projectId: 'git:c', repoId: 'c' },
    { hostId: 'local', projectId: 'git:e1', repoId: 'e' },
    { hostId: 'local', projectId: 'git:e2', repoId: 'e' },
    { hostId: 'local', projectId: 'git:n' },
  ]
  let available = true
  const exec: Cli = async (args) => {
    if (args[0] === 'host') return { hosts: [{ id: 'uuid', kind: 'environment', connected: true }] }
    assert.deepEqual(args.slice(-2), ['--environment', 'uuid'])
    const command = args.slice(0, 2).join(' ')
    switch (command) {
      case 'worktree list':
        return { worktrees }
      case 'project setups':
        if (!available) throw new Fault('TIMED_OUT', 'Orca timed out.', true)
        return { setups }
      case 'terminal list':
        return { terminals: [{ handle: 'term', title: 'claude', worktreeId: args[3].slice(3) }] }
      default:
        return assert.fail(command)
    }
  }
  const tools = (await createOrca(ctx, exec)).tools
  const call = (name: string, params: object) =>
    tools.find((x) => x.name === name)!.run({ hostId: 'runtime:uuid', ...params }, actor, ctx.signal)
  const ids = async (projectId: string) =>
    ((await call('workspace_list', { projectId })).workspaces as { id: string }[]).map((x) => x.id)
  assert.deepEqual(await ids('git:shared'), ['a::/a', 'b::/b'])
  assert.deepEqual(await ids('git:s'), ['s::/s'])
  for (const projectId of ['git:c', 'git:e1', 'git:e2', 'git:n']) assert.deepEqual(await ids(projectId), [])
  const { terminals } = await call('terminal_list', { projectId: 'git:shared', workspaceId: 'b::/b' })
  assert.deepEqual(terminals, [{ id: 'term', title: 'claude' }])
  available = false
  const stored = await call('terminal_list', { projectId: 'git:s', workspaceId: 's::/s' })
  assert.deepEqual(stored.terminals, [{ id: 'term', title: 'claude' }])
  await assert.rejects(call('workspace_list', { projectId: 'git:s' }), { code: 'TIMED_OUT' })
})
test('identity selectors resolve legacy worktrees only through one matching host setup', async () => {
  const workspaceId = 'identity:wt2:local:one'
  const path = '/a'
  const legacy = { id: 'raw', repoId: 'a', hostId: 'local', projectId: null, path }
  const setup = { hostId: 'local', projectId: 'git:a', repoId: 'a' }
  for (const [hostId, projectId] of [
    ['local', 'a'],
    ['runtime:uuid', 'git:a'],
  ]) {
    const ctx = context()
    ctx.orca.host = {
      has: (m: string) => m === 'workspace.list',
      call: async () => ({ workspaces: [{ id: workspaceId, projectId: 'a', hostId: 'local', path }] }),
    }
    let setups: object[] = [setup]
    let shown: object = legacy
    const exec: Cli = async (args) => {
      const command = args.slice(0, 2).join(' ')
      switch (command) {
        case 'host list':
          return { hosts: [{ id: 'uuid', kind: 'environment', connected: true }] }
        case 'worktree list':
          return { worktrees: [{ ...legacy, id: workspaceId }] }
        case 'worktree show':
          return { worktree: shown }
        case 'project setups':
          return { setups }
        case 'terminal list':
          return { terminals: [{ handle: 'term', title: 'claude', worktreeId: 'raw' }] }
        default:
          return assert.fail(command)
      }
    }
    const tool = (await createOrca(ctx, exec)).tools.find((x) => x.name === 'terminal_list')!
    const list = () => tool.run({ hostId, projectId, workspaceId }, actor, ctx.signal)
    assert.deepEqual((await list()).terminals, [{ id: 'term', title: 'claude' }])
    for (const invalid of [
      [],
      [setup, { ...setup, projectId: 'git:b' }],
      [{ ...setup, hostId: 'ssh:other' }],
      [{ ...setup, repoId: 'b' }],
    ]) {
      setups = invalid
      await assert.rejects(list(), { code: 'DENIED' })
    }
    setups = [setup, { ...setup, repoId: 'b', projectId: 'git:b' }]
    shown = { ...legacy, repoId: 'b' }
    await assert.rejects(list(), { code: 'DENIED' })
  }
})
