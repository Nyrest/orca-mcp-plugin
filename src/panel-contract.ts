export type Settings = {
  port: number
  vpn: boolean
  internet: boolean
  origin: string
  proxy: string
  policy: 'read' | 'dispatch' | 'full'
  parallelism: number
}
export type TunnelStatus = {
  enabled: boolean
  oauth: boolean
  id: string
  status: 'off' | 'downloading' | 'starting' | 'ready' | 'error'
  error: string
}
export type Snapshot = {
  tunnel: TunnelStatus
  config: Settings
  enabled: boolean
  online: boolean
  keyActive: boolean
  active: number
  pending: number
  endpoints: { kind: 'local' | 'lan' | 'vpn' | 'internet'; url: string }[]
  warning: string
  diagnostics: string
  revision: string
}
export type Action =
  | { op: 'power'; enabled: boolean; revision: string }
  | { op: 'startTunnel'; id: string; runtimeKey?: string; oauth?: boolean; revision: string }
  | { op: 'pauseTunnel'; revision: string }
  | { op: 'stopTunnel'; revision: string }
  | { op: 'copyTunnelId' }
  | { op: 'get' | 'test' | 'copyKey' | 'retry' }
  | { op: 'copyUrl'; url: string }
  | { op: 'save'; config: Settings; revision: string }
  | { op: 'rotate' | 'revoke'; confirm: true; revision: string }
  | { op: 'replace'; key: string; confirm: true; revision: string }
export type Reply = { ok: boolean; message: string; toolCount?: number; state: Snapshot }
