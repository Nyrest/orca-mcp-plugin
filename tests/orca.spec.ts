import test from 'node:test'
import assert from 'node:assert/strict'
import { Fault, type Actor, type Context } from '../src/types'
import { createOrca } from '../src/orca'
import { workerState } from '../src/orca/backend'
import { parse, safe, type Cli } from '../src/orca/cli'
import { Route } from '../src/orca/route'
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
