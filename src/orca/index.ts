import { transcript } from './transcript'
import { z } from 'zod'
import { Fault, type Actor, type Context, type Tool } from '../types'
import { cli, safe, type Row } from './cli'
import { Route, type Target, tree, unique, rows, deny, unsupported } from './route'
import { backend, runCreate, taskCreate, orch, inspect } from './backend'

const id = z
  .string()
  .min(1)
  .max(2048)
  .regex(/^[^-\0][^\0]*$/)
const host = { hostId: id },
  project = { ...host, projectId: id },
  workspace = { ...project, workspaceId: id }
const page = {
  offset: z.number().int().min(0).optional(),
  limit: z.number().int().min(1).max(100).optional(),
}
const cursor = z.string().max(4096).optional()
function slice(name: string, data: Row[], { offset = 0, limit = 25 }: Row, truncated = false) {
  const next = offset + limit < data.length ? offset + limit : undefined
  return {
    [name]: data.slice(offset, offset + limit),
    truncated: !!next || truncated,
    nextOffset: next,
  }
}

// Providers accepted by the native Orca 1.x agent.resume method.
const resumable = new Set(
  'claude codebuddy codex qoder qoder-cn qwen-code gemini antigravity opencode opencode2 pi mimo-code droid grok devin omp prime-agent copilot cursor kimi muse zcode dsh jcode kiro hermes'.split(
    ' ',
  ),
)
function resumeAvailable(r: Route, provider: string) {
  return r.has('agent.listSessions') && r.has('agent.resume') && resumable.has(provider)
}

function capabilities(r: Route, agent?: Row, resume = false) {
  const dispatch = r.actor.scopes.includes('dispatch')
  return {
    read: !!agent && r.actor.scopes.includes('read'),
    reuse: dispatch && agent?.kind === 'chat' && agent.state === 'done' && !!agent.agent,
    resume: dispatch && resume,
  }
}

async function historyReferences(r: Route, t: Target, w: Row, data: Row[], history: Row[]) {
  const entries = data.filter(
    ({ agent, sessionId }) =>
      id.safeParse(agent).success && agent.trim() && id.safeParse(sessionId).success && sessionId.trim(),
  )
  let agents: Row[] = []
  if (!r.ssh && entries.length) {
    try {
      agents = (await r.linkedAgents(t)).agents
    } catch (error) {
      // A host lacking the conversation CLI can still supply native provider history.
      if (!(error instanceof Fault && error.code === 'UNSUPPORTED')) throw error
    }
  }
  const results: Row[] = []
  for (const row of entries) {
    const { agent: provider, sessionId: providerSessionId } = row
    if (!(await r.visible(t, providerSessionId))) continue
    const matches = agents.filter((x) => x.agent === provider && x.providerSessionId === providerSessionId)
    const linked = matches.length === 1 ? matches[0] : undefined
    const candidates = history.filter((x) => x.sessionId === providerSessionId)
    const candidate = candidates.length === 1 ? candidates[0] : undefined
    const resume =
      resumeAvailable(r, provider) &&
      !!candidate &&
      candidate.agent === provider &&
      candidate.running === false &&
      (!candidate.branch || candidate.branch === w.branch)
    results.push({
      ...row,
      provider,
      providerSessionId,
      orcaSessionId: linked?.orcaSessionId,
      capabilities: capabilities(r, linked, resume),
    })
  }
  return results
}

export async function createOrca(ctx: Context, exec = cli(ctx.signal)) {
  const tools: Tool[] = []
  const system: Actor = { id: 'system', allowed: () => true, scopes: ['read'] }
  const hosts = () => new Route(ctx, exec, system, 'local').hosts()
  tools.push({
    name: 'host_list',
    scope: 'read',
    description: 'List target IDs, operating systems and known connection states.',
    schema: z.strictObject({}),
    run: async (_, actor) => ({
      hosts: (await hosts()).filter((h) => actor.allowed(h.hostId)),
    }),
  })
  function add<S extends z.ZodRawShape>(
    name: string,
    description: string,
    shape: S,
    fn: (r: Route, t: z.infer<z.ZodObject<S>>, w: Row) => Promise<Row>,
    scope: Tool['scope'] = 'read',
  ) {
    tools.push({
      name,
      scope,
      description,
      schema: z.strictObject(shape),
      async run(t, a, s) {
        const r = new Route(ctx, exec, a, t.hostId, s)
        const w = t.workspaceId ? await r.workspace(t) : await r.check(t.projectId)
        return fn(r, t, w ?? {})
      },
    })
  }
  add('project_list', 'List repositories and folders on one machine.', { ...host, ...page }, async (r, t) => {
    const result = await r.projects()
    return slice('projects', result.projects, t, result.truncated)
  })
  add(
    'workspace_list',
    'List project workspaces with activity status.',
    { ...project, ...page },
    async (r, t) => {
      const result = await r.workspaces(t.projectId)
      return slice('workspaces', result.workspaces, t, result.truncated)
    },
  )
  add('workspace_inspect', 'Inspect branch, path and activity.', workspace, async (_, __, w) => w)
  add(
    'workspace_open',
    'Show a workspace in Orca.',
    workspace,
    async (r, t) => r.native('workspace.open', { workspaceId: t.workspaceId }, true),
    'dispatch',
  )
  add(
    'workspace_rename',
    'Change a workspace display name.',
    { ...workspace, name: z.string().trim().min(1).max(200) },
    async (r, t) => r.native('workspace.rename', { workspaceId: t.workspaceId, name: t.name }, true),
    'dispatch',
  )
  add(
    'workspace_create',
    'Create a worktree in the selected Git project.',
    {
      ...project,
      name: id,
      baseBranch: id.optional(),
      setup: z.enum(['inherit', 'run', 'skip']).optional(),
    },
    async (r, t) => {
      const { projectId, hostId, name, baseBranch, setup } = t
      unique((await r.projects()).projects, projectId)
      if (r.has('workspace.create') && setup !== 'run')
        return r.native(
          'workspace.create',
          {
            projectId,
            hostId,
            name,
            ...(baseBranch ? { baseBranch } : {}),
            ...(setup === 'skip' ? { setup } : {}),
          },
          true,
        )
      return r.cli(
        [
          'worktree',
          'create',
          '--project',
          projectId,
          '--host',
          r.remote ? 'local' : hostId,
          '--name',
          name,
          '--setup',
          setup ?? 'inherit',
          ...(baseBranch ? ['--base-branch', baseBranch] : []),
        ],
        true,
      )
    },
    'dispatch',
  )
  add(
    'workspace_delete',
    'Remove the exact worktree without forcing or deleting its branch.',
    { ...workspace, confirmWorkspaceId: id },
    async (r, t, w) => {
      if (t.confirmWorkspaceId !== t.workspaceId || w.kind !== 'worktree') return deny()
      return r.cli(['worktree', 'rm', ...tree(t)], true)
    },
    'destructive',
  )
  add(
    'provider_list',
    'Detect installed providers and available operations for this workspace.',
    workspace,
    async (r, t) => {
      const result = await r.cli(['agent', 'installed', ...tree(t)])
      return {
        providers: rows(result.agents).map((provider) => ({
          ...provider,
          capabilities: {
            terminal: r.has('agent.launch') ? 'supported' : 'unknown',
            chat: r.ssh ? 'unsupported' : 'unknown',
            tracked: r.ssh ? 'unsupported' : 'unknown',
            resume: resumeAvailable(r, provider.id) ? 'supported' : 'unsupported',
            fork: 'unsupported',
          },
        })),
        capabilityNotes: {
          terminal:
            'Installation confirms provider detection. Without native launch support the CLI launch path is unverified.',
          chat: r.ssh
            ? 'SSH chats are unavailable.'
            : 'Orca checks provider and host chat support at launch.',
          tracked: r.ssh
            ? 'SSH cannot serve as a coordinator.'
            : 'Installation does not confirm worker startup or coordinator availability.',
          resume: 'Requires native session history, resume support and an eligible provider session.',
          fork: 'This adapter cannot fork sessions.',
        },
        native: [
          'agent.launch',
          'agent.resume',
          'agent.listSessions',
          'terminal.list',
          'terminal.read',
          'terminal.sendText',
          'workspace.rename',
          'workspace.open',
        ].filter((m) => r.has(m)),
        chat: r.ssh ? 'unsupported' : 'unknown',
        tracked: r.ssh ? 'unsupported' : 'unknown',
      }
    },
  )
  add(
    'model_list',
    'List model IDs, reasoning efforts and discovery source.',
    { ...workspace, provider: id, ...page },
    async (r, t) => {
      const v = await r.cli(['agent', 'models', '--agent', t.provider, ...tree(t)])
      return {
        provider: t.provider,
        origin: v.origin ?? 'unknown',
        ...slice('models', rows(v.models), t),
      }
    },
  )
  add(
    'agent_list',
    'List runtime statuses. Native sessionId is a nullable providerSessionId. Use session_list to find UI chats even when this ID is null.',
    { ...workspace, ...page },
    async (r, t) => {
      if (!r.has('agents.list')) return slice('agents', (await r.linkedAgents(t)).agents, t)
      const agents = []
      for (const x of rows((await r.native('agents.list', { workspaceId: t.workspaceId })).agents)) {
        if (await r.visible(t, x.sessionId, x.terminalId && 'terminal:' + x.terminalId))
          agents.push({ ...x, provider: x.agent, providerSessionId: x.sessionId })
      }
      return slice('agents', agents, t)
    },
  )
  add(
    'session_list',
    'Find Orca sessions including UI chats, optionally by exact orcaSessionId. Confirm with session_read. Only capabilities.reuse=true allows agent_start with mode=chat and strategy=reuse. Never select by title.',
    {
      ...workspace,
      ...page,
      orcaSessionId: id.optional().describe('Exact ID from Orca, without conversion.'),
    },
    async (r, t) => {
      const { agents, truncated } = await r.linkedAgents(t, t.orcaSessionId)
      return slice(
        'sessions',
        agents.map((x) => ({
          agent: x.agent,
          provider: x.agent,
          kind: x.kind,
          state: x.state,
          orcaSessionId: x.orcaSessionId,
          providerSessionId: x.providerSessionId,
          title: x.title,
          updatedAt: x.updatedAt,
          capabilities: capabilities(r, x),
        })),
        t,
        truncated,
      )
    },
  )
  add(
    'session_history',
    'List local provider session metadata. Use providerSessionId (legacy sessionId) for eligible terminal resume. Only a linked orcaSessionId supports session_read.',
    { ...workspace, ...page },
    async (r, t, w) => {
      const { sessions, truncated } = await r.history(t)
      return slice('sessions', await historyReferences(r, t, w, sessions, sessions), t, truncated)
    },
  )
  add(
    'session_search',
    'Search provider history in this workspace. sessionId aliases providerSessionId. Read only hits with a verified orcaSessionId.',
    { ...workspace, query: id, cursor, limit: page.limit },
    async (r, t, w) => {
      if (r.ssh) return unsupported()
      const v = await r.cli([
        'search',
        t.query,
        '--path',
        safe(w.path),
        '--limit',
        String(t.limit ?? 20),
        ...(t.cursor ? ['--cursor', safe(t.cursor)] : []),
      ])
      const hits = rows(v.hits)
        .filter((x) => x.cwd === w.path)
        .map(({ agent, sessionId, title, updatedAt, evidence }) => ({
          agent,
          sessionId,
          title,
          updatedAt,
          evidence,
        }))
      const history = hits.length && r.has('agent.listSessions') ? await r.sessions(t) : []
      return { hits: await historyReferences(r, t, w, hits, history), page: v.page, truncated: v.truncated }
    },
  )
  add(
    'session_read',
    'Read an Orca conversation using orcaSessionId from session_list or a linked history hit. Pass the returned cursor for updates. A gap resets to recent entries.',
    {
      ...workspace,
      orcaSessionId: id.optional().describe('Orca conversation ID, never a provider session ID.'),
      sessionId: id.optional().describe('Legacy alias of orcaSessionId.'),
      limit: page.limit,
      cursor,
    },
    async (r, t) => {
      if (t.sessionId && t.orcaSessionId && t.orcaSessionId !== t.sessionId)
        throw new Fault('INVALID_INPUT', 'Conflicting orcaSessionId and sessionId.')
      const sessionId = t.orcaSessionId ?? t.sessionId
      if (!sessionId) throw new Fault('INVALID_INPUT', 'Provide orcaSessionId from session_list.')
      const { agents } = await r.linkedAgents(t, sessionId)
      const agent = agents.find((x) => x.orcaSessionId === sessionId)
      if (!agent) {
        if (
          r.has('agent.listSessions') &&
          (await r.sessions(t)).some((x) => x.sessionId === sessionId) &&
          (await r.visible(t, sessionId))
        )
          throw new Fault(
            'INVALID_IDENTIFIER_TYPE',
            'session_read requires an Orca conversation ID.',
            false,
            'Use orcaSessionId from session_list or a linked search result.',
          )
        throw new Fault(
          'DENIED',
          'Orca conversation inaccessible in this workspace.',
          false,
          'Choose an available orcaSessionId from session_list.',
        )
      }
      await r.session(t, sessionId)
      const v = await r.cli(['agent', 'read', sessionId, '--limit', '100'])
      if (v.orcaSessionId !== sessionId || (v.agent && agent.agent && v.agent !== agent.agent)) return deny()
      return {
        orcaSessionId: sessionId,
        provider: agent.agent,
        ...transcript({ ...t, sessionId }, rows(v.entries), !!v.limited),
      }
    },
  )
  add('terminal_list', 'List accessible workspace terminals.', workspace, async (r, t) => {
    const data = await r.terminals(t)
    const terminals = []
    for (const terminal of rows(data.terminals))
      if (terminal.id && (await r.visible(t, 'terminal:' + terminal.id))) terminals.push(terminal)
    return { ...data, terminals }
  })
  add(
    'terminal_read',
    'Read recent lines. Pass terminal.nextCursor unchanged for updates, or request a screen snapshot without a cursor.',
    {
      ...workspace,
      terminalId: id,
      cursor: z.union([z.int().nonnegative(), z.string().regex(/^\d{1,20}$/)]).optional(),
      screen: z.boolean().optional(),
      limit: page.limit,
    },
    async (r, t) => {
      unique(rows((await r.terminals(t)).terminals), t.terminalId)
      await r.session(t, 'terminal:' + t.terminalId)
      if (t.screen && t.cursor !== undefined) return unsupported('A screen snapshot has no cursor.')
      if (!t.screen && t.cursor === undefined && r.has('terminal.read'))
        return r.native('terminal.read', {
          terminalId: t.terminalId,
          maxLines: t.limit ?? 50,
        })
      const result = await r.cli([
        'terminal',
        'read',
        '--terminal',
        t.terminalId,
        '--limit',
        String(t.limit ?? 50),
        ...(t.screen ? ['--screen'] : []),
        ...(t.cursor !== undefined ? ['--cursor', String(t.cursor)] : []),
      ])
      if (result.terminal?.handle !== t.terminalId) return deny()
      // Some CLI versions include unsent composer text alongside the output.
      const { draft, ...terminal } = result.terminal
      return { ...result, terminal }
    },
  )
  add(
    'terminal_write',
    'Type into an exact terminal. Enter can execute commands.',
    {
      ...workspace,
      terminalId: id,
      text: z.string().min(1).max(8000),
      enter: z.boolean().optional(),
    },
    async (r, t) => {
      unique(rows((await r.terminals(t)).terminals), t.terminalId)
      await r.session(t, 'terminal:' + t.terminalId)
      if (r.has('terminal.sendText'))
        return r.native(
          'terminal.sendText',
          { terminalId: t.terminalId, text: t.text, enter: t.enter ?? false },
          true,
        )
      return r.cli(
        [
          'terminal',
          'send',
          '--terminal',
          t.terminalId,
          '--text',
          safe(t.text),
          ...(t.enter ? ['--enter'] : []),
        ],
        true,
      )
    },
    'terminal',
  )
  add(
    'run_create',
    'Create a run and dedicated coordinator terminal.',
    { ...workspace, objective: id },
    async (r, t) => runCreate(r, t, t.objective),
    'dispatch',
  )
  add(
    'task_create',
    'Create a task with optional prerequisite task IDs.',
    {
      ...workspace,
      runId: id,
      spec: z.string().min(1).max(20000),
      deps: z.array(id).max(100).optional(),
    },
    async (r, t) => taskCreate(r, t, t.runId, t.spec, t.deps ?? []),
    'dispatch',
  )
  add(
    'run_inspect',
    'Inspect task progress and results in your run.',
    { ...workspace, runId: id, ...page },
    async (r, t) => {
      const run = await r.own(t, t.runId, 'run')
      const v = await orch(r, ['task-list', '--run', t.runId, '--from', run.coordinator])
      return slice(
        'tasks',
        rows(v.tasks)
          .filter((x) => x.run_id === t.runId)
          .map(({ id, status, deps, result }) => ({
            id,
            status,
            deps,
            result,
          })),
        t,
      )
    },
  )
  add(
    'worker_read',
    'Read bounded worker output and progress by dispatch.',
    { ...workspace, dispatchId: id, cursor, limit: page.limit },
    async (r, t) => {
      const v = await inspect(r, t, t.dispatchId)
      return {
        state: v.worker.state,
        progress: v.dispatch.progressNote,
        output: await orch(r, [
          'worker-read',
          '--dispatch',
          t.dispatchId,
          '--limit',
          String(t.limit ?? 25),
          ...(t.cursor ? ['--cursor', safe(t.cursor)] : []),
        ]),
      }
    },
  )
  add(
    'worker_release',
    'Release a settled worker terminal, preserving history and worktree.',
    { ...workspace, dispatchId: id },
    async (r, t) => {
      await inspect(r, t, t.dispatchId)
      return orch(r, ['worker-release', '--dispatch', t.dispatchId], true)
    },
    'dispatch',
  )
  return { ...backend(ctx, exec), tools, hosts }
}
