import { tunnelId, runtimeKey, type Tunnel } from './tunnel'
import { z } from 'zod'
import { random } from './auth'
import type { Auth } from './auth'
import { config, settings, type Config } from './network'
import { testConnection } from './testConnection'
import type { Snapshot, Reply } from './panel-contract'

const revision = z.string().min(1)
const confirmation = { confirm: z.literal(true), revision }
const action = z.discriminatedUnion('op', [
  z.strictObject({
    op: z.literal('startTunnel'),
    id: tunnelId,
    oauth: z.boolean().optional(),
    runtimeKey: runtimeKey.optional(),
    revision,
  }),
  z.strictObject({ op: z.literal('pauseTunnel'), revision }),
  z.strictObject({ op: z.literal('stopTunnel'), revision }),
  z.strictObject({ op: z.literal('copyTunnelId') }),
  z.strictObject({ op: z.literal('power'), enabled: z.boolean(), revision }),
  z.strictObject({ op: z.literal('get') }),
  z.strictObject({ op: z.literal('retry') }),
  z.strictObject({ op: z.literal('test') }),
  z.strictObject({ op: z.literal('copyKey') }),
  z.strictObject({ op: z.literal('copyUrl'), url: z.string().max(600) }),
  z.strictObject({
    op: z.literal('save'),
    revision,
    config: settings.omit({ hosts: true, projects: true }).strict(),
  }),
  z.strictObject({ op: z.literal('rotate'), ...confirmation }),
  z.strictObject({
    op: z.literal('replace'),
    key: z.string().regex(/^(?![Ss][Kk]-)[A-Za-z0-9_-]{43,128}$/),
    ...confirmation,
  }),
  z.strictObject({ op: z.literal('revoke'), ...confirmation }),
])
export interface Controller {
  tunnel: Tunnel
  auth: Auth
  snapshot: () => Omit<Snapshot, 'revision'>
  current: () => Config
  apply: (next: Config, enabled?: boolean) => Promise<void>
  refresh: () => void
  clipboard: (value: string) => Promise<unknown>
}
export function createControl(c: Controller) {
  let revision = random()
  let queue = Promise.resolve()
  const reply = (ok: boolean, message: string): Reply => ({
    ok,
    message,
    state: { ...c.snapshot(), revision },
  })
  async function execute(raw: unknown, signal?: AbortSignal) {
    const parsed = action.safeParse(raw)
    if (
      !parsed.success &&
      parsed.error.issues.some((i) => i.path.includes('id') || i.path.includes('runtimeKey'))
    )
      return reply(false, 'Check your Tunnel ID and non-admin OpenAI runtime key.')
    if (!parsed.success)
      return reply(
        false,
        parsed.error.issues.some((i) => i.path.includes('key'))
          ? 'Use a 43–128 character base64url key.'
          : 'Check the port, policy and jobs per host.',
      )
    const a = parsed.data
    if (signal?.aborted) return reply(false, 'Cancelled.')
    if ('revision' in a && a.revision !== revision)
      return reply(false, 'Settings changed. Review the latest values and try again.')
    switch (a.op) {
      case 'copyTunnelId': {
        const id = c.tunnel.snapshot().id
        if (!id) return reply(false, 'Tunnel not configured.')
        try {
          await c.clipboard(id)
          return reply(true, 'Tunnel ID copied.')
        } catch {
          return reply(false, 'Clipboard unavailable.')
        }
      }
      case 'startTunnel':
      case 'pauseTunnel':
      case 'stopTunnel': {
        try {
          if (a.op === 'pauseTunnel') await c.tunnel.pause()
          else if (a.op === 'stopTunnel') await c.tunnel.forget()
          else {
            if (!c.snapshot().online || !c.auth.copy())
              return reply(false, 'Start the server and generate an API key first.')
            await c.tunnel.start(a.id, a.runtimeKey, c.current().port, a.oauth)
          }
          revision = random()
          return reply(true, a.op !== 'startTunnel' ? 'Tunnel stopped.' : 'Starting tunnel.')
        } catch {
          return reply(false, 'Check the runtime key and system keyring.')
        }
      }
      case 'get':
        return reply(true, '')
      case 'test':
        if (!c.auth.copy()) return reply(false, 'Generate an API key first.')
        if (!c.snapshot().online) return reply(false, 'Server offline. Retry the connection.')
        try {
          const count = await testConnection(c.current().port, c.auth.copy())
          return {
            ...reply(true, 'Local server healthy. ' + count + ' tools available under the current policy.'),
            toolCount: count,
          }
        } catch {
          return reply(false, 'Local server self-test failed.')
        }
      case 'copyKey':
      case 'copyUrl': {
        const key = a.op === 'copyKey'
        if (key ? !c.auth.copy() : !c.snapshot().endpoints.some((e) => e.url === a.url))
          return reply(false, 'Unavailable. Refresh and try again.')
        try {
          await c.clipboard(key ? c.auth.copy() : a.url)
        } catch {
          return reply(false, 'Clipboard unavailable.')
        }
        return reply(true, key ? 'API key copied.' : 'URL copied.')
      }
      case 'power':
      case 'save':
      case 'retry': {
        if (a.op === 'retry' && !c.snapshot().enabled) return reply(false, 'Turn on MCP first.')
        let next = c.current()
        if (a.op === 'save') {
          try {
            next = config({ ...next, ...a.config })
          } catch {
            return reply(
              false,
              'Use an HTTPS origin without a path and a valid proxy IP or leave the proxy blank.',
            )
          }
        }
        try {
          await c.apply(next, a.op === 'power' ? a.enabled : undefined)
        } catch (e) {
          return reply(
            false,
            (e as NodeJS.ErrnoException).code === 'EADDRINUSE'
              ? 'Port already in use. Choose another port.'
              : 'Could not apply settings. Check the port and storage permissions.',
          )
        }
        revision = random()
        c.refresh()
        return reply(
          true,
          a.op === 'save' ? 'Settings saved.' : a.op === 'power' && !a.enabled ? 'MCP off.' : 'Server ready.',
        )
      }
      case 'replace':
      case 'rotate':
      case 'revoke': {
        const key = a.op === 'revoke' ? '' : a.op === 'rotate' ? random() : a.key
        if (key && key === c.auth.copy()) return reply(false, 'This key is already active.')
        try {
          if (c.tunnel.snapshot().id) await c.tunnel.forget()
          await c.auth.change(key)
        } catch {
          return reply(false, 'Check the system keyring and storage permissions.')
        }
        revision = random()
        c.refresh()
        return reply(
          true,
          a.op === 'revoke'
            ? 'Key and grants revoked.'
            : a.op === 'rotate'
              ? 'New key generated.'
              : 'Key replaced.',
        )
      }
    }
  }
  return (input: unknown, signal?: AbortSignal) => {
    const result = queue.then(() => execute(input, signal))
    queue = result.then(
      () => {},
      () => {},
    )
    return result
  }
}
