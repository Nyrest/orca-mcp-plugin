import { Tunnel } from './tunnel'
import manifest from '../orca-plugin.json'
import { execFile } from 'node:child_process'
import type { Server } from 'node:http'
import { config, adapters, type Adapter, type Config } from './network'
import { createControl } from './control'
import { cli } from './orca/cli'
import { Auth } from './auth'
import { storage } from './storage'
import { listener } from './server'
import { createEvents } from './events'
import { createOrca } from './orca'
import { createJobs } from './jobs'
import type { Context } from './types'

function clipboard(text: string) {
  const [file, ...args] =
    process.platform === 'win32'
      ? [
          'powershell.exe',
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          'Set-Clipboard -Value ([Console]::In.ReadToEnd())',
        ]
      : process.platform === 'darwin'
        ? ['pbcopy']
        : ['wl-copy']
  return new Promise<void>((resolve, reject) => {
    const p = execFile(file, args, { windowsHide: true, timeout: 5000, maxBuffer: 4096 }, (err) =>
      err ? reject(err) : resolve(),
    )
    p.stdin?.on('error', reject)
    p.stdin?.end(text)
  })
}
function stop(s?: Server) {
  if (s) {
    s.close()
    s.closeAllConnections()
  }
}
let shutdown: (() => Promise<void>) | undefined
export async function deactivate() {
  await shutdown?.()
  shutdown = undefined
}
export default async function activate(orca: Context['orca']) {
  const abort = new AbortController()
  const store = storage(orca),
    secrets = storage(orca, true)
  const notify = (body: string) =>
    orca.host.call('notifications.show', { title: 'MCP Bridge for Orca', body }).catch(() => {})
  let enabled = true,
    effective = config({}),
    server: Server | undefined,
    interfaces: Adapter[] = [],
    warning = ''
  const auth = new Auth(store, secrets, () => effective)
  const tunnel = new Tunnel(secrets, auth)
  const url = () =>
    effective.internet ? effective.origin + '/mcp' : 'http://127.0.0.1:' + effective.port + '/mcp'
  let describe = () => warning || 'Starting'
  let refresh = () => {}
  const ctx: Context = {
    orca,
    store,
    secrets,
    signal: abort.signal,
    actor: auth.actor,
    parallelism: () => (enabled ? effective.parallelism : 0),
    refresh: () => refresh(),
    publish: async () => {
      throw Error('Starting')
    },
  }
  let jobs: Awaited<ReturnType<typeof createJobs>> | undefined,
    events: Awaited<ReturnType<typeof createEvents>> | undefined
  let timer: NodeJS.Timeout | undefined
  shutdown = async () => {
    abort.abort()
    clearInterval(timer)

    await tunnel.close()
    stop(server)
    await jobs?.close()
    await events?.close()
  }
  orca.commands.register('mcp.status', async () => {
    try {
      const run = cli(ctx.signal)
      const { plugins } = await run(['plugin', 'list', '--environment', 'local'])
      const publisher = new URL(manifest.repository).pathname.split('/')[1].toLowerCase()
      const keys = [publisher + '.' + manifest.id, 'local.' + manifest.id]
      const matches = plugins.filter(
        (p: { pluginKey: string; status: string; version: string }) =>
          keys.includes(p.pluginKey) && p.status === 'running' && p.version === manifest.version,
      )
      if (matches.length !== 1) throw Error('Could not identify the running installation')
      await run(['plugin', 'open', matches[0].pluginKey, '--panel', 'control', '--environment', 'local'])
      return ''
    } catch {
      return 'Open a workspace and choose MCP Bridge for Orca in the right sidebar. ' + describe()
    }
  })
  try {
    if (
      orca.grantedCapabilities &&
      manifest.capabilities.some(({ kind }) => !orca.grantedCapabilities.includes(kind))
    )
      throw Error('Missing capability')
    const last = await store.get<(Config & { enabled?: boolean }) | null>('effective', null)
    enabled = last?.enabled !== false
    // The last successfully applied snapshot includes any legacy access restrictions.
    // Only consult the old individual Orca settings for profiles without a snapshot.
    effective = config(last ?? (await orca.host.call('settings.get', {})).settings)
    await auth.init()
    await tunnel.restore()
    events = await createEvents(ctx)
    events.pause(!enabled)
    if (!enabled) await tunnel.suspend()
    ctx.publish = events.publish
    const backend = await createOrca(ctx)
    jobs = await createJobs(ctx, backend)
    const scope = () =>
      [
        'loopback',
        interfaces.some((i) => i.kind === 'lan') ? 'direct LAN' : '',
        effective.vpn && interfaces.some((i) => i.kind === 'vpn') ? 'VPN' : '',
        effective.internet ? 'HTTPS proxy' : '',
      ]
        .filter(Boolean)
        .join(', ')
    const endpoints = () =>
      interfaces
        .filter((i) => i.kind === 'lan' || (i.kind === 'vpn' && effective.vpn))
        .filter((i) => !i.addr.startsWith('fe80:'))
        .map(
          (i) =>
            'http://' + (i.addr.includes(':') ? '[' + i.addr + ']' : i.addr) + ':' + effective.port + '/mcp',
        )
    describe = () =>
      [
        warning,
        server?.listening ? url() + ' · ' + scope() : 'Offline',
        ...(server?.listening ? endpoints() : []),
        auth.copy() ? effective.policy : 'key revoked',
        events?.diagnostics(),
      ]
        .filter(Boolean)
        .join(' · ')
    const snapshot = () => {
      const { hosts, projects, ...config } = effective
      const online = !!server?.listening
      return {
        config,
        enabled,
        online,
        tunnel: tunnel.snapshot(),
        keyActive: !!auth.copy(),
        ...jobs!.counts(),
        warning,
        diagnostics: events!.diagnostics(),
        endpoints: online
          ? [
              { kind: 'local' as const, url: 'http://127.0.0.1:' + effective.port + '/mcp' },
              ...endpoints().map((url) => ({
                kind: interfaces.some(
                  (i) =>
                    i.kind === 'vpn' &&
                    url.startsWith('http://' + (i.addr.includes(':') ? '[' + i.addr + ']' : i.addr) + ':'),
                )
                  ? ('vpn' as const)
                  : ('lan' as const),
                url,
              })),
              ...(effective.internet ? [{ kind: 'internet' as const, url: url() }] : []),
            ]
          : [],
      }
    }
    let lastBar = ''
    refresh = () => {
      const { active, pending } = jobs!.counts()
      const ok = server?.listening && !!auth.copy()
      const item = {
        id: 'health',
        text: !enabled
          ? 'MCP off'
          : ['MCP' + (ok ? '' : ' offline'), active && active + ' active', pending && pending + ' pending']
              .filter(Boolean)
              .join(' · '),
        tooltip: !enabled ? 'MCP is off. Open settings to resume.' : describe().slice(0, 450),
        tone: !enabled ? 'neutral' : !ok ? 'danger' : pending || warning ? 'warning' : 'success',
        icon: !enabled ? 'pause' : !ok || warning ? 'warning' : 'plug',
      }
      if (lastBar === JSON.stringify(item)) return
      lastBar = JSON.stringify(item)
      void orca.host.call('statusBar.update', item).catch(() => {
        lastBar = ''
      })
    }
    const tools = [...backend.tools, ...jobs.tools, ...events.tools]
    const open = async (c: Config, nextEnabled = enabled) => {
      ctx.signal.throwIfAborted()
      if (!nextEnabled) {
        await store.set('effective', { ...c, enabled: false })
        enabled = false
        events!.pause(true)
        stop(server)
        server = undefined
        effective = c
        warning = ''
        await tunnel.suspend()
        return
      }
      if (!server?.listening || effective.port !== c.port) {
        let ready = false
        const next = listener({
          ready: () => ready,
          diagnostic: (message) => orca.log(message),
          auth,
          config: () => effective,
          adapters: () => interfaces,
          tools,
          store,
          events: events!,
          signal: ctx.signal,
          audit: (a, operation, result) =>
            orca.log('MCP ' + a.id.slice(0, 8) + ' ' + operation + ' ' + result),
        })
        await new Promise<void>((resolve, reject) => {
          next.once('error', reject)
          next.listen({ host: '::', port: c.port, ipv6Only: false, exclusive: true }, () => {
            next.removeListener('error', reject)
            resolve()
          })
        })
        try {
          ctx.signal.throwIfAborted()
          await store.set('effective', c)
          ctx.signal.throwIfAborted()
        } catch (error) {
          stop(next)
          throw error
        }
        next.on('error', () => {
          warning = 'Listener error. Retry the connection.'
          refresh()
        })
        stop(server)
        server = next
        enabled = true
        events!.pause(false)
        ready = true
        tunnel.restart(c.port)
      } else {
        await store.set('effective', c)
      }
      effective = c
      warning = ''
    }
    const control = createControl({
      auth,
      tunnel,
      snapshot,
      current: () => effective,
      apply: open,
      refresh,
      clipboard,
    })
    orca.panels.handle(
      'control',
      (
        input: unknown,
        { panel, signal }: { panel: { surface: string; contributionId: string }; signal: AbortSignal },
      ) => {
        if (panel.surface !== 'panel' || panel.contributionId !== 'control') throw Error('Invalid panel')
        return control(input, AbortSignal.any([signal, ctx.signal]))
      },
    )
    void adapters()
      .then((rows) => {
        interfaces = rows
        refresh()
      })
      .catch(() => {})
    timer = setInterval(() => {
      void adapters()
        .then((rows) => {
          interfaces = rows
          refresh()
        })
        .catch(() => {
          interfaces = []
          refresh()
        })
    }, 60000)
    try {
      if (enabled) await open(effective)
    } catch (error) {
      warning =
        (error as NodeJS.ErrnoException).code === 'EADDRINUSE'
          ? 'Port already in use. Choose another port.'
          : 'Listener unavailable. Check permissions and retry.'
      await notify(warning)
    }
    refresh()
    if (server?.listening) orca.log('MCP server listening on port ' + effective.port)
  } catch (e) {
    warning = 'Startup failed. Check permissions and OS keyring, then restart the plugin.'
    orca.log(warning + ' ' + String((e as NodeJS.ErrnoException)?.code ?? '').slice(0, 40))
    await notify(warning)
    await orca.host
      .call('statusBar.update', { id: 'health', text: 'MCP offline', tone: 'danger', tooltip: warning })
      .catch(() => {})
    await deactivate()
  }
}
