import { createHash } from 'node:crypto'
import { Fault, type Actor, type Context } from '../types'
import { type Cli, type Row, safe, unknown } from './cli'

export type Target = { hostId: string; projectId: string; workspaceId: string }
export const deny = (): never => {
  throw new Fault('DENIED', 'Handle does not belong to this caller or target.')
}
export const unsupported = (reason = 'Operation unavailable on this Orca host.'): never => {
  throw new Fault('UNSUPPORTED', reason)
}
export function rows(value: unknown): Row[] {
  if (!Array.isArray(value) || value.some((x) => !x || typeof x !== 'object'))
    throw new Fault('BAD_RESPONSE', 'Orca returned an unexpected list.')
  return value
}
export function unique(items: Row[], id: string, field = 'id'): Row {
  const matches = items.filter((x) => x[field] === id)
  if (matches.length !== 1) return deny()
  return matches[0]
}
export const selector = (id: string) => (/^(identity|folder):/.test(id) ? id : 'id:' + id)
export const tree = (t: Target) => ['--worktree', selector(t.workspaceId)]
export const tracked = (id: string) =>
  typeof id === 'string' && id.length && !id.startsWith('-')
    ? id
    : (() => {
        throw unknown()
      })()

const claims = new Map<string, Promise<void>>()
export class Route {
  constructor(
    readonly ctx: Context,
    readonly exec: Cli,
    readonly actor: Actor,
    readonly hostId: string,
    readonly signal?: AbortSignal,
  ) {
    if (!actor.allowed(hostId)) deny()
  }
  get remote() {
    return this.hostId.startsWith('runtime:')
  }
  get ssh() {
    return this.hostId.startsWith('ssh:')
  }
  has(method: string) {
    return !this.remote && Boolean(this.ctx.orca.host?.has(method))
  }
  async native(method: string, params: Row = {}, write = false): Promise<Row> {
    if (!this.has(method)) return unsupported()
    try {
      return await this.ctx.orca.host.call(method, params)
    } catch (e) {
      const code = (e as Row)?.code
      if (/denied|not_permitted|forbidden|permission/.test(code)) return deny()
      if (code === 'invalid_params') throw new Fault('INVALID_INPUT', 'Orca rejected the parameters.')
      if (write) throw unknown()
      throw new Fault('ORCA_ERROR', 'Orca could not read ' + method, true)
    }
  }
  async hosts() {
    return rows((await this.exec(['host', 'list'], false, this.signal)).hosts)
      .filter((h) => ['local', 'ssh', 'environment'].includes(h.kind) && typeof h.id === 'string')
      .map((h) => ({
        hostId: h.kind === 'local' ? 'local' : (h.kind === 'ssh' ? 'ssh:' : 'runtime:') + h.id,
        name: h.name,
        os: h.platform ?? 'unknown',
        kind: h.kind,
        health: h.kind === 'local' || h.connected ? 'online' : h.connected === false ? 'offline' : 'unknown',
      }))
  }
  async check(project?: string) {
    if (!this.actor.allowed(this.hostId, project)) deny()
    if (this.hostId === 'local') return
    const match = (await this.hosts()).filter((h) => h.hostId === this.hostId)
    if (match.length !== 1 || match[0].health === 'offline')
      throw new Fault('OFFLINE', 'Host unavailable. Reconnect it in Orca.', true)
    if (this.remote && this.hostId.slice(8) === 'local') deny()
  }
  cli(args: string[], write = false) {
    return this.exec(
      [...args, '--environment', this.remote ? safe(this.hostId.slice(8)) : 'local'],
      write,
      this.signal,
    )
  }
  async projects() {
    const native = this.has('project.list')
    const r = native ? await this.native('project.list') : await this.cli(['project', 'setups'])
    return {
      projects: rows(native ? r.projects : r.setups)
        .filter((x) => x.hostId === (this.remote ? 'local' : this.hostId))
        .map((x) => ({
          id: native ? x.id : x.projectId,
          name: x.name ?? x.displayName,
          path: x.path,
          kind: x.kind,
          hostId: this.hostId,
        }))
        .filter((x) => x.id && this.actor.allowed(this.hostId, x.id)),
      truncated: !!r.truncated,
    }
  }
  async workspaces(projectId: string, workspaceId?: string) {
    const native = this.has('workspace.list')
    const r = native
      ? await this.native('workspace.list', { includeStatus: true })
      : await this.cli(['worktree', 'list'])
    const host = this.remote ? 'local' : this.hostId
    const candidates = rows(native ? r.workspaces : r.worktrees).filter(
      (x) => x.hostId === host && (workspaceId === undefined || x.id === workspaceId),
    )
    const project = native ? (x: Row) => x.projectId : await this.projectOf(candidates, host)
    return {
      workspaces: candidates
        .filter((x) => project(x) === projectId)
        .map((x) => ({
          id: x.id,
          projectId,
          hostId: this.hostId,
          name: x.name ?? x.displayName,
          path: x.path,
          kind: x.kind ?? 'worktree',
          branch: x.branch,
          status: x.status ?? x.workspaceStatus,
        })),
      truncated: !!r.truncated,
    }
  }
  private async projectOf(worktrees: Row[], host: string) {
    if (worktrees.every((x) => x.projectId)) return (x: Row) => x.projectId
    const setups = rows((await this.cli(['project', 'setups'])).setups).filter((s) => s.hostId === host)
    return (x: Row) => {
      if (x.projectId) return x.projectId
      const matches = setups.filter((s) => typeof x.repoId === 'string' && s.repoId === x.repoId)
      return matches.length === 1 ? matches[0].projectId : undefined
    }
  }
  async workspace(t: Target) {
    await this.check(t.projectId)
    return unique((await this.workspaces(t.projectId, t.workspaceId)).workspaces, t.workspaceId)
  }
  async sessions(t: Target) {
    return (await this.history(t)).sessions
  }
  async history(t: Target) {
    const list = await this.native('agent.listSessions', {
      workspaceId: t.workspaceId,
      limit: 200,
    })
    return {
      sessions: rows(list.sessions).filter(
        (x) => x.workspaceId === t.workspaceId && x.hostId === this.hostId,
      ),
      truncated: !!list.truncated,
    }
  }
  async conversations(t: Target) {
    if (this.ssh) return unsupported('Native chats cannot be addressed via an SSH environment.')
    const rawId = await this.rawWorktree(t)
    // Read activity last, immediately before a possible send.
    const r = await this.cli(['agent', 'list', ...tree(t)])
    // Orca list rows use raw worktree IDs even for an identity selector.
    const authorized = rows(r.agents).filter(
      (x) => x.hostId === 'local' && typeof x.orcaSessionId === 'string' && x.orcaSessionId.trim(),
    )
    return {
      agents: authorized.filter((x) => x.worktreeId === rawId),
      truncated: !!r.truncated,
    }
  }
  async terminals(t: Target): Promise<Row> {
    if (this.has('terminal.list')) return this.native('terminal.list', { workspaceId: t.workspaceId })
    const rawId = await this.rawWorktree(t)
    const data = await this.cli(['terminal', 'list', ...tree(t)])
    const host = this.remote ? 'local' : this.hostId
    const list = rows(data.terminals)
    const counts = new Map<string, number>()
    for (const { handle } of list) counts.set(handle, (counts.get(handle) ?? 0) + 1)
    return {
      terminals: list
        .filter(
          (x) =>
            x.worktreeId === rawId &&
            (x.hostId == null || x.hostId === host) &&
            typeof x.handle === 'string' &&
            x.handle.trim() &&
            counts.get(x.handle) === 1,
        )
        .map((x) => ({ id: x.handle, title: x.title })),
      truncated: !!data.truncated,
    }
  }
  private async rawWorktree(t: Target): Promise<string> {
    if (!t.workspaceId.startsWith('identity:')) return t.workspaceId
    const host = this.remote ? 'local' : this.hostId
    const w = await this.workspace(t)
    // Native workspace.list uses repoId. The CLI can use a canonical project
    // shared by several checkouts, so verify the exact setup before joining.
    const { worktree } = await this.cli(['worktree', 'show', ...tree(t)])
    if (
      worktree?.hostId !== host ||
      !w.path ||
      worktree.path !== w.path ||
      typeof worktree.id !== 'string' ||
      !worktree.id.trim() ||
      (worktree.identity != null &&
        ('identity:' + worktree.identity.key !== t.workspaceId || worktree.identity.executionHostId !== host))
    )
      return deny()
    // Legacy worktrees have no stored project. projectOf already verified the
    // unique host setup for their repository, so only stored ones need it below.
    const project = (await this.projectOf([worktree], host))(worktree)
    if (project !== t.projectId) {
      if (!project || worktree.repoId !== t.projectId) return deny()
      if (worktree.projectId && worktree.projectId !== 'repo:' + t.projectId) {
        if (
          !worktree.identity ||
          typeof worktree.projectHostSetupId !== 'string' ||
          !worktree.projectHostSetupId.trim() ||
          typeof worktree.projectId !== 'string' ||
          !worktree.projectId.trim()
        )
          return deny()
        const setup = unique(
          rows((await this.cli(['project', 'setups'])).setups),
          worktree.projectHostSetupId,
        )
        if (setup.hostId !== host || setup.repoId !== t.projectId || setup.projectId !== worktree.projectId)
          return deny()
      }
    }
    return worktree.id
  }
  async visible(t: Target, ...ids: (string | undefined)[]) {
    try {
      for (const id of ids) if (id) await this.session(t, id)
      return true
    } catch (e) {
      if (e instanceof Fault && e.code === 'DENIED') return false
      throw e
    }
  }
  // CLI conversation IDs and provider history IDs have separate namespaces.
  // Join only through an exact, live terminal identity in the scoped workspace.
  async linkedAgents(t: Target, exactId?: string) {
    const { agents: all, truncated } = await this.conversations(t)
    const agents = exactId === undefined ? all : all.filter((x) => x.orcaSessionId === exactId)
    const terminals = agents.some((x) => x.kind === 'terminal' && x.paneKey) && this.has('agents.list')
    const runtime = terminals ? rows((await this.cli(['terminal', 'list', ...tree(t)])).terminals) : []
    const native = terminals
      ? rows((await this.native('agents.list', { workspaceId: t.workspaceId })).agents)
      : []
    const visible: Row[] = []
    for (const agent of agents) {
      if (agents.filter((x) => x.orcaSessionId === agent.orcaSessionId).length !== 1) continue
      const candidates =
        agent.kind === 'terminal'
          ? runtime.filter(
              (x) =>
                x.handle &&
                x.tabId &&
                x.leafId &&
                x.worktreeId === agent.worktreeId &&
                x.tabId + ':' + x.leafId === agent.paneKey,
            )
          : []
      if (candidates.length > 1) continue
      const terminalId = candidates[0]?.handle
      const sessions = terminalId
        ? native.filter((x) => x.terminalId === terminalId && x.agent === agent.agent)
        : []
      if (sessions.length > 1) continue
      if (
        sessions[0]?.sessionId &&
        agent.providerSessionId &&
        sessions[0].sessionId !== agent.providerSessionId
      )
        continue
      const providerSessionId = sessions[0]?.sessionId ?? agent.providerSessionId
      if (providerSessionId != null && (typeof providerSessionId !== 'string' || !providerSessionId.trim()))
        continue
      if (
        await this.visible(t, agent.orcaSessionId, providerSessionId, terminalId && 'terminal:' + terminalId)
      )
        visible.push({ ...agent, providerSessionId })
    }
    return { agents: visible, truncated }
  }
  async session(t: Target, id: string, claim = false) {
    const key =
      'session.' +
      createHash('sha256')
        .update(JSON.stringify([t.hostId, id]))
        .digest('hex')
    const owner = JSON.stringify([this.actor.id, t.projectId, t.workspaceId])
    const op = (claims.get(key) ?? Promise.resolve())
      .catch(() => {})
      .then(async () => {
        const existing = await this.ctx.store.get<string | null>(key, null)
        if (existing !== null && existing !== owner) return deny()
        if (claim && !existing) await this.ctx.store.set(key, owner)
      })
    claims.set(key, op)
    try {
      await op
    } finally {
      if (claims.get(key) === op) claims.delete(key)
    }
  }
  private key(t: Target, id: string) {
    return (
      'own.' +
      createHash('sha256')
        .update(JSON.stringify([this.actor.id, t.hostId, t.projectId, t.workspaceId, id]))
        .digest('hex')
    )
  }
  async bind(t: Target, id: string, data: Row) {
    try {
      await this.ctx.store.set(this.key(t, tracked(id)), data)
    } catch {
      throw unknown()
    }
  }
  async own(t: Target, id: string, kind: string) {
    const record = await this.ctx.store.get<Row | null>(this.key(t, id), null)
    if (!record || record.kind !== kind) return deny()
    return record
  }
}
