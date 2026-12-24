import { Fault, UnconfirmedWrite, type Actor, type Context } from '../types'
import type { Backend, Launch, Observation, Receipt } from '../jobs/backend'
import { safe, unknown, type Cli, type Row } from './cli'
import { Route, type Target, tree, tracked, rows, unique, deny, unsupported } from './route'

async function terminalReceipt(route: Route, target: Target, id: string, sessionId?: string) {
  const terminalId = tracked(id)
  try {
    await route.session(target, 'terminal:' + terminalId, true)
  } catch {
    throw unknown()
  }
  return { ...(sessionId ? { sessionId } : {}), terminalId }
}
export const orch = (r: Route, args: string[], write = false) =>
  r.cli(['orchestration', ...args, '--full'], write)
export async function runCreate(r: Route, t: Target, objective: string) {
  if (r.ssh) return unsupported('Orchestration requires a local or paired coordinator.')
  safe(objective)
  // A run requires an actual caller. Never borrow an active user terminal.
  const coordinator = tracked(
    (await r.cli(['terminal', 'create', ...tree(t), '--title', 'MCP Server coordinator'], true)).terminal
      ?.handle,
  )
  const runId = tracked(
    (await orch(r, ['run-create', '--from', coordinator, '--objective', objective], true)).run?.id,
  )
  await r.bind(t, runId, { kind: 'run', coordinator })
  return { runId, coordinator }
}
export async function taskCreate(r: Route, t: Target, runId: string, spec: string, deps: string[]) {
  const { coordinator } = await r.own(t, runId, 'run')
  for (const id of deps) if ((await r.own(t, id, 'task')).runId !== runId) deny()
  const taskId = tracked(
    (
      await orch(
        r,
        [
          'task-create',
          '--from',
          coordinator,
          '--run',
          runId,
          '--spec',
          safe(spec),
          '--deps',
          JSON.stringify(deps),
        ],
        true,
      )
    ).task?.id,
  )
  await r.bind(t, taskId, { kind: 'task', runId })
  return { runId, taskId }
}
export async function inspect(r: Route, t: Target, id: string) {
  const b = await r.own(t, id, 'dispatch')
  const detail = await orch(r, ['worker-show', '--dispatch', id])
  if (detail.dispatch?.id !== id || detail.dispatch.runId !== b.runId || detail.dispatch.taskId !== b.taskId)
    deny()
  return detail
}
async function sendChat(
  r: Route,
  t: Launch,
  sessionId: string,
  prompt: string,
  action: 'reuse' | 'send' | 'steer',
) {
  const agent = (await r.linkedAgents(t, sessionId)).agents[0]
  if (!agent)
    throw new Fault('DENIED', 'Select an accessible orcaSessionId from session_list in this workspace.')
  if (agent.agent !== t.provider || agent.kind !== 'chat')
    throw new Fault('INVALID_INPUT', 'Select an Orca chat from session_list for this provider.')
  if (action === 'reuse' && agent.state !== 'done')
    throw new Fault('BUSY', 'Wait for the chat to finish before reuse.')
  if (action !== 'reuse' && agent.state !== 'working')
    throw new Fault(
      'CONFLICT',
      agent.state === 'done'
        ? 'Chat has ended. Confirm the session before explicit reuse.'
        : 'Review the pending action in Orca before sending another message.',
    )
  const args = ['agent', 'send', safe(sessionId), safe(prompt), ...(action === 'steer' ? ['--now'] : [])]
  await r.session(t, sessionId, true)
  if (agent.providerSessionId) await r.session(t, agent.providerSessionId, true)
  const sent = await r.cli(args, true)
  if (sent.status === 'refused')
    throw new Fault('REFUSED', 'Orca refused the message before starting a turn.')
  if (sent.status !== 'accepted' || sent.receipt?.orcaSessionId !== sessionId) throw unknown()
  return {
    sessionId,
    chatId: sessionId,
    turnId: tracked(sent.receipt.requestId),
  }
}
async function dispatch(r: Route, t: Launch, opts: string[], save: (p: Receipt) => Promise<void>) {
  const runId = t.runId ?? (await runCreate(r, t, 'MCP job ' + t.jobId)).runId
  const { coordinator } = await r.own(t, runId, 'run')
  await save({ runId })
  const taskId = t.taskId ?? (await taskCreate(r, t, runId, t.prompt, [])).taskId
  if ((await r.own(t, taskId, 'task')).runId !== runId) deny()
  if (t.retryOf) {
    const old = await inspect(r, t, t.retryOf)
    if (old.dispatch.taskId !== taskId || old.worker?.state !== 'failed')
      throw new Fault('INVALID_INPUT', 'retryOf must name a failed dispatch on the selected task.')
  }
  await save({ runId, taskId })
  const result = await orch(
    r,
    [
      'worker-start',
      '--from',
      coordinator,
      '--run',
      runId,
      '--task',
      taskId,
      ...tree(t),
      ...opts,
      ...(t.retryOf ? ['--retry-of', t.retryOf] : []),
    ],
    true,
  )
  const receipt = { runId, taskId, dispatchId: tracked(result.dispatchId) }
  await r.bind(t, receipt.dispatchId, { kind: 'dispatch', runId, taskId })
  await save(receipt)
  return receipt
}
export function workerState(x: Row): Observation {
  const outcome = x.projection?.outcome ?? x.worker?.state
  if (outcome === 'succeeded') return { state: 'completed' }
  if (outcome === 'failed') return { state: 'failed' }
  if (['stopped', 'cancelled', 'canceled'].includes(outcome)) return { state: 'cancelled' }
  const wait = x.observation?.agentWait
  if (wait?.reason === 'question') return { state: 'question' }
  if (wait?.reason === 'permission' || x.projection?.attention?.kind === 'permission')
    return { state: 'approval_required' }
  if (wait) return { state: 'waiting' }
  return {
    state: ['ready', 'starting', 'running'].includes(x.worker?.state) ? 'running' : 'unknown',
  }
}
async function monitorWorker(r: Route, t: Launch, p: Receipt): Promise<Observation> {
  const { runId, taskId } = p
  if (!runId || !taskId) return { state: 'unknown' }
  let id = p.dispatchId
  if (!id) {
    if ((await r.own(t, taskId, 'task')).runId !== runId) deny()
    const run = await r.own(t, runId, 'run')
    const x = (await orch(r, ['dispatch-show', '--task', taskId, '--from', run.coordinator])).dispatch
    if (!x?.id || x.id === t.retryOf || x.task_id !== taskId) return { state: 'unknown' }
    const detail = await orch(r, ['worker-show', '--dispatch', safe(x.id)])
    if (
      detail.dispatch?.runId !== runId ||
      detail.dispatch.taskId !== taskId ||
      detail.dispatch.retryOfDispatchId !== (t.retryOf ?? null)
    )
      return { state: 'unknown' }
    id = tracked(x.id)
    await r.bind(t, id, { kind: 'dispatch', runId, taskId })
  }
  const detail = await inspect(r, t, id)
  const obs = workerState(detail)
  obs.receipt = { runId, taskId, dispatchId: id }
  if (obs.state === 'completed' || obs.state === 'failed') {
    try {
      const mail = rows((await orch(r, ['inbox', '--run', runId, '--limit', '100'])).messages)
      const letter = mail.find((m) => {
        if (m.type !== 'worker_done' || m.run_id !== runId) return false
        const payload = typeof m.payload === 'string' ? JSON.parse(m.payload) : m.payload
        return payload?.dispatch_id === id || payload?.dispatchId === id
      })
      if (letter && typeof letter.body === 'string') obs.result = letter.body.slice(0, 8000)
    } catch {
      /* Worker outcome is authoritative even when mail has expired. */
    }
  }
  return obs
}
async function monitorTerminal(r: Route, t: Launch, p: Receipt): Promise<Observation> {
  const terminalId = p.terminalId
  if (!terminalId) return { state: 'unknown' }
  await r.session(t, 'terminal:' + terminalId)
  if (p.sessionId) await r.session(t, p.sessionId)
  const snapshot = await r.native('agents.list', { workspaceId: t.workspaceId })
  const agents = rows(snapshot.agents)
  const matches = agents.filter((x) => x.terminalId === terminalId)
  if (matches.length > 1) return deny()
  const agent = matches[0]
  if (!agent) {
    // A missing status alone is inconclusive. Check a second, unfiltered inventory.
    if (t.mode !== 'terminal' || !p.sessionId || snapshot.truncated || !r.has('terminal.list'))
      return { state: 'unknown' }
    // Orca can retain a provider status after losing the terminal association.
    // Do not follow a session to a different terminal or infer a final outcome.
    const residual = agents.filter((x) => !x.terminalId || x.sessionId === p.sessionId)
    if (residual.length) {
      const [status] = residual
      if (
        residual.length !== 1 ||
        status.terminalId != null ||
        status.agent !== t.provider ||
        status.sessionId !== p.sessionId
      )
        return { state: 'unknown' }
      if (status.state === 'working') return { state: 'running' }
      if (['waiting', 'blocked'].includes(status.state)) return { state: 'waiting' }
      if (status.state !== 'done') return { state: 'unknown' }
    }
    const inventory = await r.native('terminal.list', { workspaceId: t.workspaceId })
    if (
      inventory.truncated ||
      rows(inventory.terminals).some((x) => typeof x.id !== 'string' || !x.id || x.id === terminalId)
    )
      return { state: 'unknown' }
    return { state: 'unknown', inactiveTerminal: 'absent' }
  }
  if (agent.agent !== t.provider || (p.sessionId && agent.sessionId && agent.sessionId !== p.sessionId))
    return deny()
  if (agent.sessionId) await r.session(t, agent.sessionId, true)
  const receipt = { ...p, sessionId: p.sessionId ?? agent.sessionId }
  if (['waiting', 'blocked'].includes(agent.state)) return { receipt, state: 'waiting' }
  if (agent.state === 'working') return { receipt, state: 'running' }
  if (
    t.mode === 'terminal' &&
    agent.state === 'done' &&
    !snapshot.truncated &&
    (!p.sessionId || agent.sessionId === p.sessionId)
  ) {
    switch (agent.outcome) {
      case 'success':
        return { receipt, state: 'completed' }
      case 'failure':
        return { receipt, state: 'failed' }
      case 'cancellation':
        return { receipt, state: 'cancelled' }
      case 'interruption':
        return { receipt, state: 'interrupted' }
    }
    return { receipt, state: 'unknown', inactiveTerminal: 'done' }
  }
  return { receipt, state: 'unknown' }
}
export function backend(ctx: Context, exec: Cli): Backend {
  const route = (t: Launch, a: Actor) => new Route(ctx, exec, a, t.hostId)
  return {
    async launch(t, a, save) {
      const r = route(t, a)
      const workspace = await r.workspace(t)
      if (t.strategy === 'fork') return unsupported('Fork is unavailable in this Orca build.')
      if (t.strategy === 'resume') {
        if (t.mode !== 'terminal' || t.prompt || t.model || t.effort || !t.sessionId) return unsupported()
        const row = unique(await r.sessions(t), t.sessionId, 'sessionId')
        await r.session(t, t.sessionId)
        if (row.agent !== t.provider)
          throw new Fault('INVALID_INPUT', 'Provider does not match the selected provider session.')
        if (row.running) throw new Fault('BUSY', 'Session is already running.')
        if (row.branch && row.branch !== workspace.branch)
          throw new Fault('CONFLICT', 'Session branch does not match the workspace.')
        await r.session(t, t.sessionId, true)
        const v = await r.native(
          'agent.resume',
          {
            workspaceId: t.workspaceId,
            agent: t.provider,
            sessionId: t.sessionId,
          },
          true,
        )
        if (!v.started) throw new Fault('BUSY', 'Session is already running.')
        return terminalReceipt(r, t, v.terminalId, t.sessionId)
      }
      if (t.strategy === 'reuse') {
        if (!t.sessionId || t.mode !== 'chat' || t.model || t.effort) return unsupported()
        try {
          return await sendChat(r, t, t.sessionId, t.prompt, 'reuse')
        } catch (error) {
          if (error instanceof UnconfirmedWrite)
            await save({ chatId: t.sessionId, sessionId: t.sessionId, turnId: error.requestId })
          throw error
        }
      }
      if (t.mode === 'terminal' && !t.model && !t.effort && r.has('agent.launch')) {
        const v = await r.native(
          'agent.launch',
          { workspaceId: t.workspaceId, agent: t.provider, prompt: t.prompt },
          true,
        )
        return terminalReceipt(r, t, v.terminalId)
      }
      if (r.ssh && t.mode !== 'terminal') return unsupported()
      const opts = ['--agent', safe(t.provider)]
      if (t.model) {
        const result = await r.cli(['agent', 'models', ...opts, ...tree(t)])
        const model = rows(result.models).find((x) => x.id === t.model)
        if (!model || (t.effort && !model.efforts?.some((e: Row) => e.value === t.effort)))
          return unsupported('Model or effort unavailable for this provider.')
        opts.push('--model', safe(t.model))
        if (t.effort) opts.push('--effort', safe(t.effort))
      } else if (t.effort) return unsupported('Effort requires a model.')
      if (t.mode === 'tracked') return dispatch(r, t, opts, save)
      const out = (
        await r.cli(
          ['agent', 'launch', ...opts, ...tree(t), '--surface', t.mode, '--prompt', safe(t.prompt)],
          true,
        )
      ).outcome
      if (out?.kind === 'structured') {
        try {
          await r.session(t, tracked(out.sessionId), true)
        } catch {
          throw unknown()
        }
        return { sessionId: out.sessionId, chatId: out.sessionId }
      }
      return terminalReceipt(r, t, out?.handle)
    },
    async monitor(t, p, a) {
      const r = route(t, a)
      await r.check(t.projectId)
      if (!p) return { state: 'unknown' }
      if (t.mode === 'tracked') return monitorWorker(r, t, p)
      await r.workspace(t)
      if (p.turnId) {
        if (!p.chatId || p.sessionId !== p.chatId) return deny()
        await r.session(t, p.chatId)
        const w = await r.cli(['agent', 'wait', p.turnId, '--timeout', '1'])
        if ((w.requestId && w.requestId !== p.turnId) || (w.orcaSessionId && w.orcaSessionId !== p.chatId))
          return deny()
        if (w.status === 'done') {
          switch (w.outcome) {
            case 'success':
              return { state: 'completed' }
            case 'interruption':
            case 'interrupted':
              return { state: 'interrupted' }
            case 'cancellation':
            case 'cancelled':
              return { state: 'cancelled' }
            case 'failure':
            case 'failed':
              return { state: 'failed' }
            default:
              return { state: 'unknown' }
          }
        }
        if (w.status === 'timed_out')
          return {
            state:
              w.blockedOn === 'question'
                ? 'question'
                : w.blockedOn === 'permission'
                  ? 'approval_required'
                  : w.blockedOn
                    ? 'waiting'
                    : 'running',
          }
        return { state: ['refused', 'fenced'].includes(w.status) ? 'failed' : 'unknown' }
      }
      if (!p.chatId) return monitorTerminal(r, t, p)
      const agent = (await r.linkedAgents(t, p.chatId)).agents[0]
      if (!agent) return { state: 'unknown' }
      const receipt = { ...p, sessionId: p.sessionId ?? agent.sessionId }
      if (['waiting', 'blocked'].includes(agent.state)) return { receipt, state: 'waiting' }
      if (agent.state === 'working') return { receipt, state: 'running' }
      if (agent.state === 'done') {
        await r.session(t, p.chatId)
        const v = await r.cli(['agent', 'read', p.chatId, '--limit', '1'])
        if (v.orcaSessionId !== p.chatId) return deny()
        const last = rows(v.entries).at(-1)
        if (
          last?.role === 'assistant' &&
          last.kind === 'message' &&
          typeof last.text === 'string' &&
          last.text.trim()
        ) {
          return {
            receipt,
            state: 'completed',
            result: last.text.slice(0, 8000),
          }
        }
      }
      return { receipt, state: 'unknown' }
    },
    async control(t, p, action, prompt, a) {
      const r = route(t, a)
      await r.workspace(t)
      if (p.dispatchId && p.runId) {
        await inspect(r, t, p.dispatchId)
        if (action === 'cancel') {
          await orch(r, ['worker-stop', '--dispatch', p.dispatchId], true)
          return
        }
        if (prompt) {
          const { coordinator } = await r.own(t, p.runId, 'run')
          await orch(
            r,
            [
              'send',
              '--from',
              coordinator,
              '--to',
              'dispatch:' + p.dispatchId,
              '--run',
              p.runId,
              '--delivery',
              action === 'steer' ? 'immediate' : 'queue',
              '--subject',
              'Follow-up',
              '--body',
              safe(prompt),
            ],
            true,
          )
          return
        }
      }
      if (p.chatId && prompt && (action === 'send' || action === 'steer')) {
        if (p.sessionId !== p.chatId || t.mode !== 'chat') return deny()
        return sendChat(r, t, p.chatId, prompt, action)
      }
      if (p.terminalId) {
        await r.session(t, 'terminal:' + p.terminalId)
        unique(
          rows((await r.native('terminal.list', { workspaceId: t.workspaceId })).terminals),
          p.terminalId,
        )
        if (action === 'cancel') {
          if (!(await r.native('terminal.close', { terminalId: p.terminalId }, true)).closed) throw unknown()
          return
        }
        if (action === 'interrupt' && a.scopes.includes('terminal')) {
          await r.cli(['terminal', 'send', '--terminal', p.terminalId, '--interrupt'], true)
          return
        }
      }
      return unsupported('Use Orca to control this agent.')
    },
  }
}
