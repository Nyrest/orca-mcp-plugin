import { setTimeout as delay } from 'node:timers/promises'
import { z } from 'zod'
import { random, type Auth } from './auth'
import type { Store } from './types'
import type { TunnelStatus } from './panel-contract'
import { runRuntime, TunnelDenied } from './tunnel-runtime'

export const tunnelId = z.string().regex(/^tunnel_(?:[a-z0-9]{4}_)?[a-z0-9]{32}$/)
export const runtimeKey = z.string().regex(/^sk-(?!admin-)[A-Za-z0-9_-]{16,509}$/)
type Saved = {
  oauth?: boolean
  enabled?: boolean
  id: string
  runtimeKey: string
  owner: string
  epoch: string
}

export class Tunnel {
  private saved?: Saved
  private state: TunnelStatus = { enabled: false, oauth: false, id: '', status: 'off', error: '' }
  private active?: AbortController
  private task = Promise.resolve()
  private closed = false
  constructor(
    private secrets: Store,
    private auth: Auth,
    private run = runRuntime,
    private retryMs = 2000,
  ) {}
  snapshot() {
    return { ...this.state }
  }
  async restore() {
    const saved = await this.secrets.get<Saved | null>('tunnel', null)
    if (!saved || this.closed) return
    if (saved.epoch !== this.auth.generation() || !this.auth.copy()) {
      await this.secrets.set('tunnel', null)
      return
    }
    this.saved = saved
    if (saved.enabled === false) {
      this.state = { enabled: false, oauth: !!saved.oauth, id: saved.id, status: 'off', error: '' }
      return
    }
    if (!saved.oauth) this.auth.tunnel = { owner: saved.owner, token: '' }
    this.state = {
      enabled: true,
      oauth: !!saved.oauth,
      id: saved.id,
      status: 'error',
      error: 'Start the local MCP server first.',
    }
  }
  async start(id: string, key: string | undefined, port: number, oauth?: boolean) {
    const previous = this.saved?.id === id ? this.saved : undefined
    const saved = {
      enabled: true,
      oauth: oauth ?? previous?.oauth ?? false,
      id: tunnelId.parse(id),
      runtimeKey: runtimeKey.parse(key ?? previous?.runtimeKey),
      owner: previous?.owner ?? random(),
      epoch: this.auth.generation(),
    }
    if (!this.auth.copy() || this.closed) throw Error('Unavailable')
    await this.secrets.set('tunnel', saved)
    this.saved = saved
    this.restart(port)
  }
  restart(port: number) {
    const saved = this.saved
    if (!saved || saved.enabled === false || this.closed) return
    this.active?.abort()
    this.auth.tunnel = undefined
    const controller = (this.active = new AbortController())
    const { signal } = controller
    this.state = { enabled: true, oauth: !!saved.oauth, id: saved.id, status: 'starting', error: '' }
    this.task = this.task.then(async () => {
      let backoff = this.retryMs
      while (!signal.aborted) {
        const token = random()
        if (!saved.oauth) this.auth.tunnel = { owner: saved.owner, token }
        this.state = { enabled: true, oauth: !!saved.oauth, id: saved.id, status: 'downloading', error: '' }
        let denied = false
        try {
          await this.run(
            { id: saved.id, runtimeKey: saved.runtimeKey, token, port, oauth: saved.oauth },
            signal,
            (status) => {
              if (signal.aborted) return
              if (status === 'ready') backoff = this.retryMs
              this.state.status = status
            },
          )
        } catch (e) {
          denied = e instanceof TunnelDenied
        }
        if (signal.aborted) return
        if (this.auth.tunnel) this.auth.tunnel.token = ''
        const wait = denied ? Math.max(300000, backoff) : backoff
        this.state.error =
          (denied
            ? 'Check the Tunnel ID, runtime key and permissions.'
            : this.state.status === 'downloading'
              ? 'Check GitHub access and runtime verification.'
              : 'Tunnel offline.') +
          ' Retrying in ' +
          Math.ceil(wait / 1000) +
          's.'
        this.state.status = 'error'
        backoff = Math.min(60000, backoff * 2)
        await delay(wait, undefined, { signal }).catch(() => {})
      }
    })
  }
  // Suspend transport without changing the saved auto-connect preference or owner.
  async suspend() {
    this.active?.abort()
    if (this.auth.tunnel) this.auth.tunnel.token = ''
    this.state = { ...this.state, status: 'off', error: '' }
    await this.task
  }
  async pause() {
    if (!this.saved) return
    const saved = { ...this.saved, enabled: false }
    await this.secrets.set('tunnel', saved)
    this.saved = saved
    this.active?.abort()
    this.auth.tunnel = undefined
    this.state = { enabled: false, oauth: !!saved.oauth, id: saved.id, status: 'off', error: '' }
    await this.task
  }
  async forget() {
    await this.secrets.set('tunnel', null)
    this.active?.abort()
    this.auth.tunnel = undefined
    this.saved = undefined
    this.state = { enabled: false, oauth: false, id: '', status: 'off', error: '' }
    await this.task
  }
  async close() {
    this.closed = true
    this.active?.abort()
    this.auth.tunnel = undefined
    await this.task
  }
}
