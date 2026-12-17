// MCP Bridge for Orca control panel: one native components surface for the ChatGPT Secure MCP Tunnel, client
// URLs, network and access settings, API key management and diagnostics. Talks to the worker only
// through plugin.request('control', Action) → Reply (see ./panel-contract). Feedback stays inline,
// next to the control that caused it: no toasts, no dialogs.
import {
  atom,
  read,
  set,
  env,
  plugin,
  Badge,
  Box,
  Button,
  Callout,
  Separator,
  Grid,
  Code,
  CodeView,
  Collapsible,
  Field,
  Select,
  Heading,
  IconButton,
  Input,
  Link,
  Row,
  Skeleton,
  Spinner,
  Stack,
  Switch,
  Text,
  type JsonValue,
  type PanelContext,
  type Tone,
} from 'orca'
import type { Action, Reply, Settings, Snapshot, TunnelStatus } from './panel-contract'

const TUNNELS_URL = 'https://platform.openai.com/settings/organization/tunnels'
const KEYS_URL = 'https://platform.openai.com/settings/organization/api-keys'

// ───────────────────────────── i18n ─────────────────────────────

const en = {
  title: 'MCP Bridge for Orca',
  loading: 'Loading MCP Bridge for Orca…',
  loadFailed: 'Could not reach the MCP Bridge for Orca worker',
  online: 'Running',
  offline: 'Stopped',
  unsaved: 'Unsaved changes',
  activeJobs: 'active jobs',
  pending: 'pending approvals',
  keyActive: 'Active',
  keyMissing: 'Not set',
  refresh: 'Refresh',
  refreshing: 'Refreshing…',
  test: 'Run local self-test',
  testing: 'Testing…',
  retry: 'Restart server',
  restarting: 'Restarting…',
  copied: 'Copied',
  copying: 'Copying…',
  // Tunnel
  tunnelTitle: 'ChatGPT Tunnel',
  tunnelDesc: 'No public URL or VPN needed.',
  tunnelOff: 'Off',
  tunnelDownloading: 'Downloading runtime',
  tunnelStarting: 'Starting',
  tunnelReady: 'Connected',
  tunnelError: 'Needs attention',
  openTunnels: 'Get ID',
  tunnelId: 'Tunnel ID',
  tunnelIdError: 'Paste the complete ID from OpenAI Tunnels.',
  step2Body: 'Choose Restricted with Tunnels Read and Use. Saved in Orca Secrets until forgotten.',
  openKeys: 'Get key',
  runtimeKey: 'OpenAI API key',
  runtimeKeyError: 'Paste an OpenAI API key starting with sk-.',
  runtimeKeyAdmin: 'Admin keys are not accepted. Use a standard project key.',
  runtimeKeyReuse: 'Leave blank to retry with the key already in use.',
  step3Body: 'Orca downloads and verifies the OpenAI runtime. All tunnel users share this access level.',
  connect: 'Connect tunnel',
  connecting: 'Connecting…',
  retryTunnel: 'Retry',
  downloadingBody: 'Downloading and verifying the official OpenAI tunnel runtime…',
  startingBody: 'Starting the tunnel runtime…',
  finishTitle: 'Finish in ChatGPT',
  finish1: 'Open Plugins and choose Add custom MCP server.',
  finish2: 'Pick Tunnel as the connection and paste the same tunnel ID.',
  finish3: 'Select No authentication. The tunnel authenticates to Orca.',
  finishNote: 'Everyone who can use this tunnel shares access with the current Orca policy:',
  copyId: 'Copy ID',
  disconnect: 'Forget credentials',
  disconnecting: 'Disconnecting…',
  stopTitle: 'Forget tunnel credentials?',
  stopBody:
    'ChatGPT loses access through this tunnel and Orca forgets the runtime key. You will need a key to connect again.',
  confirmStop: 'Forget',
  // Other clients
  connectTitle: 'MCP endpoint',
  noEndpoints: 'No endpoint is reachable with the saved settings.',
  copyUrl: 'Copy URL',
  kind: { local: 'This computer', lan: 'LAN', vpn: 'VPN', internet: 'Internet' },
  networkTitle: 'Network',
  networkDesc: 'Local and LAN access is always on.',
  port: 'Port',
  portError: 'Enter a whole number from 1024 to 65535.',
  vpn: 'Allow VPN',
  internet: 'Allow Internet',
  internetHelp:
    'For your own HTTPS reverse proxy. Not needed for the ChatGPT tunnel. This switch alone does not create a tunnel or DNS record.',
  origin: 'Public HTTPS origin',
  originHelp: 'For example https://orca.example.org, without /mcp.',
  originError: 'Use https://host or https://host:port with no path, query or credentials.',
  originRequired: 'Internet access needs a public HTTPS origin.',
  proxy: 'Trusted proxy IP',
  proxyHelp:
    'Optional. Forwarded headers are honored only from this address. Leave blank for a proxy on this computer.',
  proxyError: 'Enter a single IPv4 or IPv6 address.',
  accessTitle: 'Permissions',
  policy: 'Access policy',
  policyRead: 'Read only',
  policyReadHelp: 'List hosts, workspaces, sessions, jobs and events.',
  policyDispatch: 'Read and dispatch',
  policyDispatchHelp: 'Clients can change workspaces and run agents that edit files.',
  policyFull: 'All operations',
  policyFullHelp: 'Also terminal input, approval decisions and destructive actions.',
  parallelism: 'Concurrent jobs per host',
  save: 'Save changes',
  saving: 'Saving…',
  discard: 'Discard',
  fixErrors: 'Fix the highlighted fields to save.',
  staleTitle: 'Settings changed elsewhere',
  staleBody:
    'The saved configuration changed after you started editing. Keep your edits to save them over it, or load the saved values.',
  keepMine: 'Keep my edits',
  loadSaved: 'Load saved values',
  cancel: 'Cancel',
  keyTitle: 'Orca API key',
  keyDesc: 'Use this key as the Bearer token for the MCP endpoint above. Orca stores it in Secrets.',
  copyKey: 'Copy API key',
  rotate: 'Generate new key',
  revoke: 'Revoke',
  replaceTitle: 'Use your own key',
  replaceLabel: 'Replacement key',
  replaceHelp: 'Use 32 or more random bytes encoded as unpadded base64url.',
  replaceError: 'Use 43–128 letters, digits, hyphens or underscores.',
  replace: 'Replace key',
  rotateTitle: 'Generate a new API key?',
  rotateBody:
    'The current key stops working immediately and every OAuth grant made with it is revoked. Clients must be updated.',
  confirmRotate: 'Generate new key',
  revokeTitle: 'Revoke the API key?',
  revokeBody: 'All clients lose access and every OAuth grant is revoked until you generate or set a new key.',
  confirmRevoke: 'Revoke key',
  replaceConfirmTitle: 'Replace the API key?',
  replaceConfirmBody: 'The current key and every OAuth grant made with it stop working immediately.',
  confirmReplace: 'Replace key',
  working: 'Working…',
  diagnostics: 'Diagnostics',
  noDiagnostics: 'No event deliveries yet.',
  ok: 'Done',
  saved: 'Settings saved',
  keyUpdated: 'API key updated',
  err: {
    timeout: 'The worker did not answer in time. Your edits are kept; try again.',
    unavailable: 'The MCP Bridge for Orca worker is not running. Check that the plugin is enabled.',
    unknown_method: 'This version of the worker does not support the control panel.',
    capability_denied: 'Orca denied the request. Check the plugin permissions.',
    bad_reply: 'The worker sent an unexpected reply.',
    generic: 'The request failed.',
  },
}

type Strings = typeof en

const zh: Strings = {
  title: 'MCP Bridge for Orca',
  loading: '正在加载 MCP Bridge for Orca…',
  loadFailed: '无法连接 MCP Bridge for Orca 后台进程',
  online: '运行中',
  offline: '已停止',
  unsaved: '有未保存的更改',
  activeJobs: '运行中的任务',
  pending: '待审批',
  keyActive: '已启用',
  keyMissing: '未设置',
  refresh: '刷新',
  refreshing: '正在刷新…',
  test: '本机服务自检',
  testing: '正在检测…',
  retry: '重启服务',
  restarting: '正在重启…',
  copied: '已复制',
  copying: '复制中…',
  tunnelTitle: 'ChatGPT 隧道',
  tunnelDesc: '无需公网地址或 VPN。',
  tunnelOff: '已关闭',
  tunnelDownloading: '正在下载运行时',
  tunnelStarting: '正在启动',
  tunnelReady: '已连接',
  tunnelError: '需要处理',
  openTunnels: '获取 ID',
  tunnelId: '隧道 ID',
  tunnelIdError: '请粘贴 OpenAI 提供的完整隧道 ID。',
  step2Body: '选择 Restricted，授予 Tunnels 的 Read 和 Use 权限。密钥保存在 Orca 密钥库中。',
  openKeys: '获取密钥',
  runtimeKey: 'OpenAI API 密钥',
  runtimeKeyError: '请粘贴以 sk- 开头的 OpenAI API 密钥。',
  runtimeKeyAdmin: '不接受管理员密钥，请使用普通项目密钥。',
  runtimeKeyReuse: '留空则使用当前密钥重试。',
  step3Body: '自动下载并校验官方运行程序。所有隧道用户共享已保存的访问权限。',
  connect: '连接隧道',
  connecting: '正在连接…',
  retryTunnel: '重试',
  downloadingBody: '正在下载并校验官方 OpenAI 隧道运行时…',
  startingBody: '正在启动隧道运行时…',
  finishTitle: '在 ChatGPT 中完成设置',
  finish1: '打开“插件”，选择“添加自定义 MCP 服务器”。',
  finish2: '连接方式选择“隧道”，粘贴同一个隧道 ID。',
  finish3: '认证方式选择“无需认证”。',
  finishNote: '所有能使用此隧道的人共享访问权限，按当前 Orca 策略：',
  copyId: '复制 ID',
  disconnect: '忘记凭据',
  disconnecting: '正在断开…',
  stopTitle: '忘记隧道凭据？',
  stopBody: 'ChatGPT 将无法再通过此隧道访问，Orca 也会忘记运行时密钥。重新连接时需要再次提供密钥。',
  confirmStop: '确认忘记',
  connectTitle: 'MCP 服务地址',
  noEndpoints: '按已保存的设置，没有可访问的地址。',
  copyUrl: '复制地址',
  kind: { local: '本机', lan: '局域网', vpn: 'VPN', internet: '互联网' },
  networkTitle: '网络',
  networkDesc: '始终允许本机回环和直连局域网。',
  port: '端口',
  portError: '请输入 1024 到 65535 之间的整数。',
  vpn: '允许 VPN',
  internet: '允许互联网',
  internetHelp: '用于你自己的 HTTPS 反向代理，ChatGPT 隧道不需要。仅打开此开关不会创建隧道或 DNS 记录。',
  origin: '公网 HTTPS 地址',
  originHelp: '例如 https://orca.example.org，不含 /mcp。',
  originError: '请使用 https://主机 或 https://主机:端口，不含路径、查询参数或凭据。',
  originRequired: '互联网访问需要公网 HTTPS 地址。',
  proxy: '受信任的代理 IP',
  proxyHelp: '可选。仅信任来自此地址的转发头。代理在本机时请留空。',
  proxyError: '请输入一个 IPv4 或 IPv6 地址。',
  accessTitle: '访问权限',
  policy: '访问策略',
  policyRead: '只读',
  policyReadHelp: '查看主机、工作区、会话、任务和事件。',
  policyDispatch: '读取与派发',
  policyDispatchHelp: '允许客户端更改工作区，运行可编辑文件的智能体。',
  policyFull: '全部操作',
  policyFullHelp: '还可写入终端、处理审批和执行删除等破坏性操作。',
  parallelism: '每台主机的并发任务上限',
  save: '保存更改',
  saving: '正在保存…',
  discard: '放弃',
  fixErrors: '请先修正标出的字段。',
  staleTitle: '设置已在别处更改',
  staleBody: '你开始编辑后，已保存的配置发生了变化。可以保留你的编辑并覆盖保存，或载入已保存的值。',
  keepMine: '保留我的编辑',
  loadSaved: '载入已保存的值',
  cancel: '取消',
  keyTitle: 'Orca API 密钥',
  keyDesc: '直连上方 MCP 地址时，用此密钥作为 Bearer 令牌。密钥保存在 Orca 密钥库中。',
  copyKey: '复制密钥',
  rotate: '生成新密钥',
  revoke: '吊销',
  replaceTitle: '使用自己的密钥',
  replaceLabel: '新密钥',
  replaceHelp: '使用至少 32 字节的随机值，编码为不带填充的 base64url。',
  replaceError: '请输入 43–128 位英文字母、数字、连字符或下划线。',
  replace: '替换密钥',
  rotateTitle: '生成新的 API 密钥？',
  rotateBody: '当前密钥会立即失效，基于它的所有 OAuth 授权也会被吊销。客户端需要更新。',
  confirmRotate: '生成新密钥',
  revokeTitle: '吊销 API 密钥？',
  revokeBody: '在你生成或设置新密钥之前，所有客户端都将失去访问权限，所有 OAuth 授权也会被吊销。',
  confirmRevoke: '吊销密钥',
  replaceConfirmTitle: '替换 API 密钥？',
  replaceConfirmBody: '当前密钥及基于它的所有 OAuth 授权会立即失效。',
  confirmReplace: '替换密钥',
  working: '正在处理…',
  diagnostics: '诊断信息',
  noDiagnostics: '暂无事件投递记录。',
  ok: '完成',
  saved: '设置已保存',
  keyUpdated: 'API 密钥已更新',
  err: {
    timeout: '后台进程未及时响应。你的编辑已保留，请重试。',
    unavailable: 'MCP Bridge for Orca 后台进程未运行。请确认插件已启用。',
    unknown_method: '当前后台进程版本不支持此控制面板。',
    capability_denied: 'Orca 拒绝了该请求。请检查插件权限。',
    bad_reply: '后台进程返回了无法识别的响应。',
    generic: '请求失败。',
  },
}

const t: Strings = /^zh\b/i.test(env.locale || '') ? zh : en

// ───────────────────────────── state ─────────────────────────────

type Draft = {
  port: string
  vpn: boolean
  internet: boolean
  origin: string
  proxy: string
  policy: Settings['policy']
  parallelism: number
}
type Area = 'power' | 'tunnel' | 'connect' | 'settings' | 'key' | 'test'
type Status = { area: Area; tone: Tone; text: string }
type Confirm = { kind: 'rotate' } | { kind: 'revoke' } | { kind: 'replace' } | { kind: 'stopTunnel' }

const oauthChoice = atom<boolean | null>(null)
const OFF: TunnelStatus = { enabled: false, oauth: false, id: '', status: 'off', error: '' }

const snap = atom<Snapshot | null>(null)
const loadError = atom<string | null>(null)
// The edited form and the saved config/revision it was based on.
const draft = atom<Draft | null>(null)
const base = atom<{ config: Settings; revision: string } | null>(null)
const busy = atom<string | null>(null)
const status = atom<Status | null>(null)
// Which button briefly shows "Copied".
const flash = atom<string | null>(null)
const confirm = atom<Confirm | null>(null)
const touched = atom<boolean>(false)
// Secrets: deliberately unkeyed atoms, never persisted or carried across reloads.
const replacement = atom<string>('')
const expanded = atom(false)
const runtimeKey = atom<string>('')
// null: follow the tunnel ID the worker reports.
const tunnelId = atom<string | null>(null)
const endpoint = atom('')
const keyOpen = atom(false)
const replaceOpen = atom<boolean>(false)

// Increments on every mutating request so an older background read cannot overwrite newer state.
let epoch = 0
// Synchronous guard against double presses before the busy atom re-renders.
let inflight = false
let flashTimer: ReturnType<typeof setTimeout> | undefined
let statusTimer: ReturnType<typeof setTimeout> | undefined

// ───────────────────────────── helpers ─────────────────────────────

function toDraft(c: Settings): Draft {
  return { ...c, port: String(c.port) }
}

function parsePort(s: string): number | null {
  const v = s.trim()
  if (!/^\d{1,5}$/.test(v)) return null
  const n = Number(v)
  return n >= 1024 && n <= 65535 ? n : null
}

const ORIGIN =
  /^https:\/\/(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*|\[[0-9a-f:.]+\])(?::\d{1,5})?\/?$/i
const IPV4 = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/
function isIp(s: string): boolean {
  if (IPV4.test(s)) return true
  if (!s.includes(':') || !/^[0-9a-f:.]+$/i.test(s)) return false
  const parts = s.split('::')
  return parts.length <= 2 && s.split(':').length <= 8
}

type Errors = { port?: string; origin?: string; proxy?: string }
function validate(d: Draft): Errors {
  const e: Errors = {}
  if (parsePort(d.port) === null) e.port = t.portError
  if (!d.internet) return e
  const origin = d.origin.trim()
  if (origin && !ORIGIN.test(origin)) e.origin = t.originError
  else if (!origin) e.origin = t.originRequired
  const proxy = d.proxy.trim()
  if (proxy && !isIp(proxy)) e.proxy = t.proxyError
  return e
}

function toSettings(d: Draft): Settings {
  return {
    port: parsePort(d.port) ?? 0,
    vpn: d.vpn,
    internet: d.internet,
    origin: d.origin.trim().replace(/\/$/, ''),
    proxy: d.proxy.trim(),
    policy: d.policy,
    parallelism: Math.min(12, Math.max(1, Math.round(d.parallelism))),
  }
}

function same(a: Settings, b: Settings): boolean {
  return (
    a.port === b.port &&
    a.vpn === b.vpn &&
    a.internet === b.internet &&
    a.origin === b.origin &&
    a.proxy === b.proxy &&
    a.policy === b.policy &&
    a.parallelism === b.parallelism
  )
}

function isDirty(): boolean {
  const d = read(draft)
  const b = read(base)
  if (!d || !b) return false
  if (d.port.trim() !== String(b.config.port)) return true
  const s = toSettings(d)
  return !same({ ...s, port: b.config.port }, b.config)
}

function isSnapshot(v: unknown): v is Snapshot {
  if (!v || typeof v !== 'object') return false
  const s = v as Record<string, unknown>
  const c = s.config as Record<string, unknown> | undefined
  return (
    !!c &&
    typeof c === 'object' &&
    typeof c.port === 'number' &&
    typeof c.vpn === 'boolean' &&
    typeof c.internet === 'boolean' &&
    typeof s.online === 'boolean' &&
    typeof s.keyActive === 'boolean' &&
    typeof s.revision === 'string' &&
    Array.isArray(s.endpoints)
  )
}

function isReply(v: unknown): v is Reply {
  if (!v || typeof v !== 'object') return false
  const r = v as Record<string, unknown>
  return typeof r.ok === 'boolean' && typeof r.message === 'string' && isSnapshot(r.state)
}

function tunnelOf(s: Snapshot): TunnelStatus {
  const x = (s as Partial<Snapshot>).tunnel
  return x && typeof x === 'object' && typeof x.status === 'string'
    ? { enabled: !!x.enabled, oauth: !!x.oauth, id: x.id || '', status: x.status, error: x.error || '' }
    : OFF
}

function errorText(e: unknown): string {
  const code = (e as { code?: unknown } | null)?.code
  if (typeof code === 'string' && code in t.err) return t.err[code as keyof Strings['err']]
  return t.err.generic
}

function say(area: Area, tone: Tone, text: string): void {
  clearTimeout(statusTimer)
  set(status, text ? { area, tone, text } : null)
  // Successes fade on their own; problems stay until the next action.
  if (text && tone === 'success') statusTimer = setTimeout(() => set(status, null), 5000)
}

function flashOk(id: string): void {
  clearTimeout(flashTimer)
  set(flash, id)
  flashTimer = setTimeout(() => set(flash, null), 1800)
}

/** Takes a snapshot from the worker; adopts it into the form only when there is nothing unsaved. */
function accept(s: Snapshot, adopt: boolean): void {
  const dirty = isDirty()
  set(snap, s)
  set(loadError, null)
  if (adopt || !dirty) {
    set(draft, toDraft(s.config))
    set(base, { config: s.config, revision: s.revision })
    set(touched, false)
  }
}

async function send(action: Action, timeoutMs = 30000): Promise<Reply | string> {
  try {
    const out = await plugin.request('control', action as unknown as JsonValue, { timeoutMs })
    return isReply(out) ? out : t.err.bad_reply
  } catch (e) {
    return errorText(e)
  }
}

async function refresh(quiet: boolean): Promise<void> {
  if (inflight && !quiet) return
  const mine = ++epoch
  if (!quiet) {
    inflight = true
    set(busy, 'get')
  }
  const r = await send({ op: 'get' })
  if (!quiet) {
    inflight = false
    set(busy, null)
  }
  if (mine !== epoch) return
  if (typeof r === 'string') {
    if (!read(snap)) set(loadError, r)
    else if (!quiet) say('connect', 'danger', r)
    return
  }
  accept(r.state, false)
  if (!quiet && r.ok) flashOk('get')
  if (!quiet && !r.ok) say('connect', 'warning', r.message)
}

type RunOpts = {
  adopt?: boolean
  /** Inline text on success; omit to show the worker's message, `false` for a "Copied" flash. */
  okText?: string | false
  timeoutMs?: number
  onOk?: () => void
}

/** Runs one mutating action; reports inline and never touches unsaved edits on failure. */
async function run(id: string, area: Area, action: Action, opts: RunOpts = {}): Promise<boolean> {
  if (inflight) return false
  inflight = true
  epoch++
  set(flash, null)
  set(busy, id)
  if (read(status)?.area === area) set(status, null)
  const r = await send(action, opts.timeoutMs)
  inflight = false
  set(busy, null)
  if (typeof r === 'string') {
    say(area, 'danger', r)
    return false
  }
  const previous = read(base)
  const before = read(snap)
  accept(r.state, r.ok && !!opts.adopt)
  if (
    r.ok &&
    previous &&
    previous.revision === before?.revision &&
    isDirty() &&
    same(previous.config, r.state.config)
  ) {
    set(base, { ...previous, revision: r.state.revision })
  }
  if (!r.ok) {
    say(area, 'danger', r.message || t.err.generic)
    return false
  }
  opts.onOk?.()
  if (opts.okText === false) flashOk(id)
  else {
    const text =
      opts.okText ??
      (t === zh && r.toolCount !== undefined
        ? '本机服务正常，当前权限下可用 ' + r.toolCount + ' 个工具。'
        : r.message || t.ok)
    say(area, 'success', text)
  }
  return true
}

function editDraft(patch: Partial<Draft>): void {
  const d = read(draft)
  if (!d) return
  if (read(status)?.area === 'settings') set(status, null)
  const saved = read(base)?.config
  if (patch.internet === false && saved) patch = { ...patch, origin: saved.origin, proxy: saved.proxy }
  set(draft, { ...d, ...patch })
  set(touched, true)
}

async function save(): Promise<void> {
  const d = read(draft)
  const b = read(base)
  if (!d || !b || inflight) return
  if (!isDirty() || b.revision !== revision()) return
  if (Object.keys(validate(d)).length) {
    set(touched, true)
    say('settings', 'danger', t.fixErrors)
    return
  }
  await run(
    'save',
    'settings',
    { op: 'save', config: toSettings(d), revision: b.revision },
    { adopt: true, okText: t.saved },
  )
}

function keepMine(): void {
  const s = read(snap)
  if (s) set(base, { config: s.config, revision: s.revision })
}

function loadSaved(): void {
  const s = read(snap)
  if (!s) return
  set(draft, toDraft(s.config))
  set(base, { config: s.config, revision: s.revision })
  set(touched, false)
  if (read(status)?.area === 'settings') set(status, null)
}

function revision(): string {
  return read(snap)?.revision ?? ''
}

async function confirmKeyAction(kind: 'rotate' | 'revoke' | 'replace'): Promise<void> {
  if (kind === 'replace') {
    const key = read(replacement).trim()
    if (!validKey(key)) return
    await run(
      'replace',
      'key',
      { op: 'replace', key, confirm: true, revision: revision() },
      {
        okText: t.keyUpdated,
        onOk: () => {
          set(confirm, null)
          set(replacement, '')
          set(replaceOpen, false)
        },
      },
    )
    return
  }
  await run(
    kind,
    'key',
    { op: kind, confirm: true, revision: revision() },
    {
      okText: kind === 'rotate' ? t.keyUpdated : zhUI ? '密钥已吊销' : 'Key revoked',
      onOk: () => set(confirm, null),
    },
  )
}

function validKey(k: string): boolean {
  return !/^sk-/i.test(k) && /^[A-Za-z0-9_-]{43,128}$/.test(k)
}

// ───────────────────────────── tunnel ─────────────────────────────

const TUNNEL_ID = /^tunnel_(?:[a-z0-9]{4}_)?[a-z0-9]{32}$/
function runtimeKeyError(k: string): string | undefined {
  if (!k) return undefined
  if (/^sk-admin-/i.test(k)) return t.runtimeKeyAdmin
  return /^sk-[A-Za-z0-9_-]{16,509}$/.test(k) ? undefined : t.runtimeKeyError
}

function currentTunnelId(tn: TunnelStatus): string {
  return (read(tunnelId) ?? tn.id).trim()
}

/** A key is optional only when retrying the very tunnel ID the worker already holds. */
function canStart(tn: TunnelStatus): boolean {
  const id = currentTunnelId(tn)
  const key = read(runtimeKey).trim()
  if (!TUNNEL_ID.test(id)) return false
  if (key) return !runtimeKeyError(key)
  return !!tn.id && id === tn.id && (tn.status === 'error' || !tn.enabled)
}

async function startTunnel(tn: TunnelStatus): Promise<void> {
  if (!canStart(tn)) return
  const id = currentTunnelId(tn)
  const key = read(runtimeKey).trim()
  const oauth = read(oauthChoice) ?? tn.oauth
  const action: Action = key
    ? { op: 'startTunnel', id, oauth, runtimeKey: key, revision: revision() }
    : { op: 'startTunnel', id, oauth, revision: revision() }
  await run('startTunnel', 'tunnel', action, {
    okText: '',

    onOk: () => {
      set(runtimeKey, '')
      set(tunnelId, null)
      set(oauthChoice, null)
    },
  })
}

async function stopTunnel(): Promise<void> {
  set(confirm, null)
  await run(
    'stopTunnel',
    'tunnel',
    { op: 'stopTunnel', revision: revision() },
    {
      okText: '',
      onOk: () => {
        set(runtimeKey, '')
        set(tunnelId, null)
        set(oauthChoice, null)
      },
    },
  )
}

// ───────────────────────────── lifecycle ─────────────────────────────

export function setup(ctx: PanelContext): () => void {
  void refresh(true)
  let tick = 0
  // Fast while the tunnel is coming up, otherwise every 10 s.
  const timer = setInterval(() => {
    tick++
    const s = read(snap)
    const st = s ? tunnelOf(s).status : 'off'
    const transitional = st === 'downloading' || st === 'starting'
    if (!transitional && tick % 5) return
    if (read(ctx.visible) && !inflight && !read(confirm)) void refresh(true)
  }, 2000)
  const stop = () => {
    inflight = false
    epoch++
    set(replacement, '')
    set(runtimeKey, '')
    clearInterval(timer)
    clearTimeout(flashTimer)
    clearTimeout(statusTimer)
  }
  ctx.signal.addEventListener('abort', stop)
  return stop
}

// ───────────────────────────── view ─────────────────────────────

function label(id: string, idle: string, working: string): string {
  return read(busy) === id ? working : idle
}

function Inline({ area }: { area: Area }) {
  const n = read(status)
  if (!n || n.area !== area || !n.text) return null
  const mark = n.tone === 'success' ? '✓ ' : n.tone === 'danger' ? '⚠ ' : ''
  return (
    <Box paddingY="xs">
      <Text size="sm" tone={n.tone === 'success' ? 'success' : n.tone}>
        {mark + n.text}
      </Text>
    </Box>
  )
}

function ConfirmBox(props: {
  tone: Tone
  title: string
  body: string
  action: string
  id: string
  onConfirm: () => unknown
}) {
  return (
    <Callout tone={props.tone} title={props.title} icon="warning">
      <Stack gap="sm">
        <Text size="sm">{props.body}</Text>
        <Row gap="sm" justify="end" wrap>
          <Button variant="ghost" disabled={!!read(busy)} onPress={() => set(confirm, null)}>
            {t.cancel}
          </Button>
          <Button variant="solid" tone={props.tone} disabled={!!read(busy)} onPress={props.onConfirm}>
            {label(props.id, props.action, t.working)}
          </Button>
        </Row>
      </Stack>
    </Callout>
  )
}

const zhUI = t === zh
function Header(props: { s: Snapshot; dirty: boolean }) {
  const { s } = props
  const b = read(busy)
  return (
    <Stack gap="sm">
      <Row justify="between" align="center" wrap>
        <Heading level={1}>{t.title}</Heading>
        <Row gap="xs" align="center">
          {props.dirty ? <Badge tone="warning">{t.unsaved}</Badge> : null}
          {s.enabled !== false ? (
            <Badge tone={s.online ? 'success' : 'danger'}>{s.online ? t.online : t.offline}</Badge>
          ) : null}
          {b === 'get' ? (
            <Spinner label={t.refreshing} labelHidden />
          ) : (
            <IconButton
              icon={read(flash) === 'get' ? 'check' : 'refresh'}
              label={t.refresh}
              variant="ghost"
              disabled={!!b}
              onPress={() => refresh(false)}
            />
          )}
        </Row>
      </Row>
      <Switch
        label={zhUI ? '启用 MCP 服务' : 'Enable MCP server'}
        checked={s.enabled !== false}
        disabled={!!b}
        onChange={async (enabled) => {
          set(confirm, null)
          if (
            (await run('power', 'power', { op: 'power', enabled, revision: revision() }, { okText: '' })) &&
            !enabled
          ) {
            set(runtimeKey, '')
            set(replacement, '')
            set(replaceOpen, false)
            set(keyOpen, false)
            set(expanded, false)
          }
        }}
      />
      <Inline area="power" />
      {s.enabled === false ? (
        <Text size="sm" muted>
          {zhUI
            ? '已暂停连接、任务派发和事件推送。正在运行的代理不受影响。'
            : 'Connections, queued jobs and event delivery are paused. Running agents continue.'}
        </Text>
      ) : null}
      {s.active || s.pending ? (
        <Text size="sm" muted>
          {[
            s.active && s.active + ' ' + (s.active === 1 && !zhUI ? 'active job' : t.activeJobs),
            s.pending && s.pending + ' ' + (s.pending === 1 && !zhUI ? 'pending approval' : t.pending),
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      ) : null}
      {s.warning ? (
        <Callout tone="warning" icon="warning">
          <Text size="sm">{s.warning}</Text>
        </Callout>
      ) : null}
    </Stack>
  )
}

const TUNNEL_BADGE: Record<TunnelStatus['status'], [Tone, keyof Strings]> = {
  off: ['neutral', 'tunnelOff'],
  downloading: ['accent', 'tunnelDownloading'],
  starting: ['accent', 'tunnelStarting'],
  ready: ['success', 'tunnelReady'],
  error: ['danger', 'tunnelError'],
}

function policyName(p: Settings['policy']): string {
  return p === 'read' ? t.policyRead : p === 'dispatch' ? t.policyDispatch : t.policyFull
}

function TunnelCard(props: { s: Snapshot }) {
  const { s } = props
  const tn = tunnelOf(s)
  const b = read(busy)
  const c = read(confirm)
  const [tone, key] = TUNNEL_BADGE[tn.status] ?? TUNNEL_BADGE.off
  const transitional = tn.status === 'downloading' || tn.status === 'starting'
  const running = !!tn.id
  const oauth = read(oauthChoice) ?? tn.oauth
  const idText = read(tunnelId) ?? tn.id
  const idBad = idText.trim().length > 0 && !TUNNEL_ID.test(idText.trim())
  const keyText = read(runtimeKey)
  const keyErr = runtimeKeyError(keyText.trim())
  const retrySame = tn.status === 'error' && !!tn.id && idText.trim() === tn.id && !keyText.trim()

  const disconnect =
    c?.kind === 'stopTunnel' ? null : (
      <Button
        variant="ghost"
        tone="danger"
        icon="stop"
        disabled={!!b}
        onPress={() => set(confirm, { kind: 'stopTunnel' })}
      >
        {label('stopTunnel', t.disconnect, t.disconnecting)}
      </Button>
    )

  return (
    <Stack gap="xs">
      <Switch
        label={t.tunnelTitle}
        checked={tn.enabled || (!tn.id && read(expanded))}
        disabled={!!b || (!tn.enabled && (!s.keyActive || !s.online))}
        onChange={async (v) => {
          set(confirm, null)
          if (!tn.id) {
            set(expanded, v)
            if (!v) {
              set(runtimeKey, '')
              set(oauthChoice, null)
            }
            return
          }
          if (!v) {
            await run('pauseTunnel', 'tunnel', { op: 'pauseTunnel', revision: revision() }, { okText: '' })
          } else if (canStart(tn)) {
            await startTunnel(tn)
          } else set(expanded, true)
        }}
      />
      {tn.enabled ? (
        <Text size="xs" muted>
          {zhUI
            ? '插件加载时自动连接，断线后自动重试。'
            : 'Auto-connects on startup and retries after a disconnect.'}
        </Text>
      ) : null}
      <Inline area="tunnel" />
      <Collapsible
        title={
          !tn.id
            ? zhUI
              ? '配置隧道'
              : 'Set up tunnel'
            : (zhUI ? '隧道设置' : 'Tunnel settings') + ' · ' + t[key]
        }
        open={read(expanded)}
        onChange={(v) => {
          set(expanded, v)
          if (!v) {
            set(runtimeKey, '')
            set(confirm, null)
          }
        }}
      >
        <Stack gap="md">
          {running ? (
            <Row gap="sm" align="center" justify="between" wrap>
              <Row gap="sm" align="center">
                <Badge tone={tone}>{t[key] as string}</Badge>
                {transitional ? <Spinner label={t[key] as string} labelHidden /> : null}
              </Row>
              {running && tn.id ? (
                <Row gap="xs" align="center">
                  <Text size="sm">
                    <Code>{tn.id.slice(0, 10) + '…' + tn.id.slice(-6)}</Code>
                  </Text>
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={read(flash) === 'copyTunnelId' ? 'check' : 'copy'}
                    disabled={!!b}
                    onPress={() => run('copyTunnelId', 'tunnel', { op: 'copyTunnelId' }, { okText: false })}
                  >
                    {read(flash) === 'copyTunnelId' ? t.copied : t.copyId}
                  </Button>
                </Row>
              ) : null}
            </Row>
          ) : null}

          {transitional ? (
            <Stack gap="sm">
              <Text size="sm" muted>
                {tn.status === 'downloading' ? t.downloadingBody : t.startingBody}
              </Text>
            </Stack>
          ) : null}

          {tn.status === 'ready' ? (
            <Stack gap="sm">
              <Box padding="sm" border radius="md" background="muted" gap="xs">
                <Text size="sm" weight="semibold">
                  {t.finishTitle}
                </Text>
                <Text size="sm">1 · {t.finish1}</Text>
                <Text size="sm">2 · {t.finish2}</Text>
                <Text size="sm">
                  3 ·{' '}
                  {tn.oauth
                    ? zhUI
                      ? '选择 OAuth，在本机浏览器输入 Orca API 密钥。'
                      : 'Select OAuth and enter the Orca API key in a browser on this computer.'
                    : t.finish3}
                </Text>
                <Text size="xs" muted>
                  {tn.oauth ? (zhUI ? '权限上限' : 'Access limit') : t.finishNote}{' '}
                  <Badge tone={s.config.policy === 'full' ? 'warning' : 'neutral'}>
                    {policyName(s.config.policy)}
                  </Badge>
                </Text>
              </Box>
            </Stack>
          ) : null}

          {!tn.enabled ? (
            <Stack gap="xs">
              <Select
                label={zhUI ? 'ChatGPT 认证方式' : 'ChatGPT authentication'}
                value={oauth ? 'oauth' : 'shared'}
                options={[
                  { value: 'shared', label: 'No authentication' },
                  { value: 'oauth', label: zhUI ? 'OAuth（实验）' : 'OAuth (experimental)' },
                ]}
                disabled={!!b}
                onChange={(v) => set(oauthChoice, v === 'oauth')}
              />
              <Text size="xs" muted>
                {oauth
                  ? zhUI
                    ? '请在运行 Orca 的电脑上打开授权页，输入 Orca API 密钥。'
                    : 'Authorize in a browser on this computer using the Orca API key.'
                  : zhUI
                    ? '隧道自动认证。所有使用者共享当前权限。'
                    : 'The tunnel authenticates to Orca. Users share the saved permissions.'}
              </Text>
            </Stack>
          ) : null}
          {!tn.id || tn.status === 'error' ? (
            <Stack gap="md">
              {tn.status === 'error' && tn.error ? (
                <Callout tone="danger" icon="error">
                  <Text size="sm">{tn.error}</Text>
                </Callout>
              ) : null}
              <Text size="sm" muted>
                {t.tunnelDesc}
              </Text>
              <Stack gap="xs">
                <Row align="center" justify="between">
                  <Text weight="medium">{t.tunnelId}</Text>
                  <Link href={TUNNELS_URL}>{t.openTunnels}</Link>
                </Row>
                <Input
                  label={t.tunnelId}
                  labelHidden
                  value={idText}
                  placeholder="tunnel_…"
                  maxLength={136}
                  invalid={idBad}
                  disabled={!!b}
                  onChange={(v) => set(tunnelId, v)}
                />
                {idBad ? (
                  <Text size="xs" tone="danger">
                    {t.tunnelIdError}
                  </Text>
                ) : null}
              </Stack>
              <Stack gap="xs">
                <Row align="center" justify="between">
                  <Text weight="medium">{t.runtimeKey}</Text>
                  <Link href={KEYS_URL}>{t.openKeys}</Link>
                </Row>
                <Text size="xs" muted>
                  {t.step2Body}
                </Text>
                <Input
                  label={t.runtimeKey}
                  labelHidden
                  type="password"
                  value={keyText}
                  placeholder="sk-…"
                  maxLength={512}
                  invalid={!!keyErr}
                  disabled={!!b}
                  onChange={(v) => set(runtimeKey, v)}
                />
                {keyErr ? (
                  <Text size="xs" tone="danger">
                    {keyErr}
                  </Text>
                ) : tn.status === 'error' && tn.id && idText.trim() === tn.id ? (
                  <Text size="xs" muted>
                    {t.runtimeKeyReuse}
                  </Text>
                ) : null}
              </Stack>
              <Stack gap="sm">
                <Text size="xs" muted>
                  {oauth
                    ? zhUI
                      ? '需要在本机浏览器完成授权。'
                      : 'Browser authorization must happen on this computer.'
                    : t.step3Body}
                </Text>
                <Text size="sm" weight="medium">
                  {policyName(s.config.policy)}
                </Text>
                {!s.keyActive || !s.online ? (
                  <Text tone="danger" size="sm">
                    {t === zh
                      ? '请先启动服务并生成 API 密钥。'
                      : 'Start the server and generate an API key first.'}
                  </Text>
                ) : null}
                <Row gap="sm" justify="end" wrap>
                  <Button
                    variant="solid"
                    tone="accent"
                    icon={retrySame ? 'refresh' : 'plug'}
                    disabled={!!b || !s.online || !s.keyActive || !canStart(tn)}
                    onPress={() => startTunnel(tn)}
                  >
                    {label('startTunnel', retrySame ? t.retryTunnel : t.connect, t.connecting)}
                  </Button>
                </Row>
              </Stack>
            </Stack>
          ) : null}

          {running ? <Row justify="end">{disconnect}</Row> : null}
          {c?.kind === 'stopTunnel' ? (
            <ConfirmBox
              tone="warning"
              title={t.stopTitle}
              body={t.stopBody}
              action={t.confirmStop}
              id="stopTunnel"
              onConfirm={stopTunnel}
            />
          ) : null}
        </Stack>
      </Collapsible>
    </Stack>
  )
}

function ConnectCard(props: { s: Snapshot }) {
  const { s } = props
  const b = read(busy)
  const f = read(flash)
  const urls = [...s.endpoints].sort((a, b) => Number(a.url.includes('[')) - Number(b.url.includes('[')))
  const selected = urls.find((e) => e.url === read(endpoint)) ?? urls[0]
  return (
    <Stack gap="sm">
      <Text weight="semibold">{t.connectTitle}</Text>
      <Stack gap="sm">
        {selected ? (
          <Stack gap="xs">
            <Select
              label={t.connectTitle}
              labelHidden
              value={selected.url}
              options={urls.map((e) => ({
                value: e.url,
                label: t.kind[e.kind] + ' · ' + (e.url.split('/')[2] ?? e.url).replace(/:\d+$/, ''),
              }))}
              onChange={(v) => {
                set(flash, null)
                set(endpoint, v)
              }}
            />
            <Text size="sm" muted>
              {selected.url}
            </Text>
          </Stack>
        ) : (
          <Text muted>{t.noEndpoints}</Text>
        )}
        <Grid columns={selected ? 2 : 1} gap="sm">
          {selected ? (
            <Button
              size="sm"
              icon={f === 'copyUrl' ? 'check' : 'copy'}
              variant="outline"
              disabled={!!b}
              onPress={() =>
                run('copyUrl', 'connect', { op: 'copyUrl', url: selected.url }, { okText: false })
              }
            >
              {f === 'copyUrl' ? t.copied : label('copyUrl', t.copyUrl, t.copying)}
            </Button>
          ) : null}
          {s.keyActive ? (
            <Button
              size="sm"
              variant="outline"
              icon={f === 'copyKey' ? 'check' : 'copy'}
              disabled={!!b || !s.keyActive}
              onPress={() => run('copyKey', 'connect', { op: 'copyKey' }, { okText: false })}
            >
              {f === 'copyKey' ? t.copied : label('copyKey', t.copyKey, t.copying)}
            </Button>
          ) : (
            <Button size="sm" disabled={!!b} onPress={() => set(keyOpen, true)}>
              {zhUI ? '设置密钥' : 'Set up key'}
            </Button>
          )}
        </Grid>
        {!s.online || s.warning ? (
          <Button
            size="sm"
            variant="ghost"
            icon="refresh"
            disabled={!!b}
            onPress={() => run('retry', 'connect', { op: 'retry' })}
          >
            {label('retry', t.retry, t.restarting)}
          </Button>
        ) : null}
        <Inline area="connect" />
        <KeyCard s={s} />
      </Stack>
    </Stack>
  )
}

function NetworkCard(props: { d: Draft; e: Errors; show: boolean }) {
  const { d, e, show } = props
  const disabled = !!read(busy)
  return (
    <Stack gap="sm">
      <Stack gap="xs">
        <Text weight="semibold">{t.networkTitle}</Text>
        <Text size="sm" muted>
          {t.networkDesc}
        </Text>
      </Stack>
      <Stack gap="sm">
        <Row justify="between" align="center">
          <Text weight="medium">{t.port}</Text>
          <Box width={96}>
            <Input
              label={t.port}
              labelHidden
              value={d.port}
              maxLength={5}
              invalid={show && !!e.port}
              disabled={disabled}
              onChange={(v) => editDraft({ port: v })}
            />
          </Box>
        </Row>
        {show && e.port ? (
          <Text size="sm" tone="danger">
            {e.port}
          </Text>
        ) : null}
        <Switch label={t.vpn} checked={d.vpn} disabled={disabled} onChange={(v) => editDraft({ vpn: v })} />
        <Switch
          label={t.internet}
          checked={d.internet}
          disabled={disabled}
          onChange={(v) => editDraft({ internet: v })}
        />
        {d.internet ? (
          <Stack gap="sm">
            <Text size="xs" muted>
              {t.internetHelp}
            </Text>
            <Field label={t.origin} description={t.originHelp} error={e.origin} required>
              <Input
                label={t.origin}
                labelHidden
                value={d.origin}
                placeholder="https://orca.example.org"
                maxLength={253}
                invalid={!!e.origin}
                disabled={disabled}
                onChange={(v) => editDraft({ origin: v })}
              />
            </Field>
            <Field label={t.proxy} description={t.proxyHelp} error={show ? e.proxy : undefined}>
              <Input
                label={t.proxy}
                labelHidden
                value={d.proxy}
                placeholder="192.0.2.10"
                maxLength={45}
                invalid={show && !!e.proxy}
                disabled={disabled}
                onChange={(v) => editDraft({ proxy: v })}
              />
            </Field>
          </Stack>
        ) : null}
      </Stack>
    </Stack>
  )
}

function AccessCard(props: { d: Draft }) {
  const { d } = props
  const disabled = !!read(busy)
  return (
    <Stack gap="sm">
      <Text weight="semibold">{t.accessTitle}</Text>
      <Stack gap="sm">
        <Select
          labelHidden
          label={t.policy}
          value={d.policy}
          disabled={disabled}
          options={[
            { value: 'read', label: t.policyRead },
            { value: 'dispatch', label: t.policyDispatch },
            { value: 'full', label: t.policyFull },
          ]}
          onChange={(v) => editDraft({ policy: v as Settings['policy'] })}
        />
        <Text size="xs" muted>
          {d.policy === 'read'
            ? t.policyReadHelp
            : d.policy === 'dispatch'
              ? t.policyDispatchHelp
              : t.policyFullHelp}
        </Text>
        <Row justify="between" align="center">
          <Text weight="medium">{t.parallelism}</Text>
          <Box width={96}>
            <Select
              label={t.parallelism}
              labelHidden
              value={String(d.parallelism)}
              disabled={disabled}
              options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))}
              onChange={(v) => editDraft({ parallelism: Number(v) })}
            />
          </Box>
        </Row>
        <Text size="xs" muted>
          {zhUI
            ? '超出上限的任务会排队。同一工作区一次只运行一个任务。'
            : 'Extra jobs wait in line. Each workspace runs one job at a time.'}
        </Text>
      </Stack>
    </Stack>
  )
}

function SaveBar(props: { dirty: boolean; invalid: boolean; stale: boolean }) {
  const b = read(busy)
  const showStatus = read(status)?.area === 'settings'
  if (!props.dirty && !props.stale) return showStatus ? <Inline area="settings" /> : null
  return (
    <Stack gap="sm">
      {props.stale ? (
        <Callout tone="warning" title={t.staleTitle} icon="info">
          <Stack gap="sm">
            <Text size="sm">{t.staleBody}</Text>
            <Row gap="sm" justify="end" wrap>
              <Button variant="ghost" disabled={!!b} onPress={loadSaved}>
                {t.loadSaved}
              </Button>
              <Button variant="outline" disabled={!!b} onPress={keepMine}>
                {t.keepMine}
              </Button>
            </Row>
          </Stack>
        </Callout>
      ) : null}
      <Box direction="row" gap="sm" justify="end" align="center" wrap>
        {props.invalid ? (
          <Text size="sm" tone="danger">
            {t.fixErrors}
          </Text>
        ) : null}
        {!props.stale ? (
          <Row gap="sm">
            <Button variant="ghost" disabled={!!b} onPress={loadSaved}>
              {t.discard}
            </Button>
            <Button variant="solid" tone="accent" icon="check" disabled={!!b || props.invalid} onPress={save}>
              {label('save', t.save, t.saving)}
            </Button>
          </Row>
        ) : null}
      </Box>
      <Inline area="settings" />
    </Stack>
  )
}

function KeyCard(props: { s: Snapshot }) {
  const { s } = props
  const b = read(busy)
  const c = read(confirm)
  const key = read(replacement)
  const tunnelWarning = tunnelOf(s).id ? ' ' + t.stopBody : ''
  const keyBad = key.length > 0 && !validKey(key.trim())
  return (
    <Collapsible
      title={t.keyTitle + ' · ' + (s.keyActive ? t.keyActive : t.keyMissing)}
      open={read(keyOpen)}
      onChange={(open) => {
        set(keyOpen, open)
        if (!open) {
          set(replacement, '')
          set(replaceOpen, false)
          if (c?.kind !== 'stopTunnel') set(confirm, null)
        }
      }}
    >
      <Stack gap="sm">
        <Text size="sm" muted>
          {t.keyDesc}
        </Text>
        {c?.kind === 'rotate' ? (
          <ConfirmBox
            tone="warning"
            title={t.rotateTitle}
            body={t.rotateBody + tunnelWarning}
            action={t.confirmRotate}
            id="rotate"
            onConfirm={() => confirmKeyAction('rotate')}
          />
        ) : c?.kind === 'revoke' ? (
          <ConfirmBox
            tone="danger"
            title={t.revokeTitle}
            body={t.revokeBody + tunnelWarning}
            action={t.confirmRevoke}
            id="revoke"
            onConfirm={() => confirmKeyAction('revoke')}
          />
        ) : read(replaceOpen) ? (
          <Stack gap="sm">
            <Field
              label={t.replaceLabel}
              description={t.replaceHelp}
              error={
                /^sk-/i.test(key.trim())
                  ? zhUI
                    ? 'OpenAI 密钥请填在 ChatGPT 隧道设置中。'
                    : 'Enter OpenAI keys in ChatGPT Tunnel settings.'
                  : keyBad
                    ? t.replaceError
                    : undefined
              }
            >
              <Input
                label={t.replaceLabel}
                labelHidden
                type="password"
                value={key}
                maxLength={512}
                invalid={keyBad}
                disabled={!!b}
                onChange={(v) => {
                  if (read(confirm)?.kind === 'replace') set(confirm, null)
                  set(replacement, v)
                }}
                onSubmit={() => {
                  if (validKey(read(replacement).trim())) set(confirm, { kind: 'replace' })
                }}
              />
            </Field>
            {c?.kind === 'replace' ? (
              <ConfirmBox
                tone="warning"
                title={t.replaceConfirmTitle}
                body={t.replaceConfirmBody + tunnelWarning}
                action={t.confirmReplace}
                id="replace"
                onConfirm={() => confirmKeyAction('replace')}
              />
            ) : (
              <Row justify="end" gap="xs" wrap>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={!!b}
                  onPress={() => {
                    set(replacement, '')
                    set(replaceOpen, false)
                  }}
                >
                  {t.cancel}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  icon="upload"
                  disabled={!!b || !validKey(key.trim())}
                  onPress={() => set(confirm, { kind: 'replace' })}
                >
                  {t.replace}
                </Button>
              </Row>
            )}
          </Stack>
        ) : (
          <Row gap="xs" wrap>
            <Button
              size="sm"
              variant="outline"
              disabled={!!b}
              onPress={() => (s.keyActive ? set(confirm, { kind: 'rotate' }) : confirmKeyAction('rotate'))}
            >
              {label('rotate', t.rotate, t.working)}
            </Button>
            <Button size="sm" variant="outline" disabled={!!b} onPress={() => set(replaceOpen, true)}>
              {t.replaceTitle}
            </Button>
            {s.keyActive ? (
              <Button
                size="sm"
                variant="ghost"
                tone="danger"
                disabled={!!b}
                onPress={() => set(confirm, { kind: 'revoke' })}
              >
                {t.revoke}
              </Button>
            ) : null}
          </Row>
        )}
        <Inline area="key" />
      </Stack>
    </Collapsible>
  )
}

function DiagnosticsView(props: { s: Snapshot }) {
  const text = props.s.diagnostics.trim()
  return (
    <Collapsible title={t.diagnostics}>
      <Stack gap="sm">
        <Row>
          <Button
            size="sm"
            variant="outline"
            icon="activity"
            disabled={!!read(busy) || !props.s.online || !props.s.keyActive}
            onPress={() => run('test', 'test', { op: 'test' }, {})}
          >
            {label('test', t.test, t.testing)}
          </Button>
        </Row>
        <Inline area="test" />
        {text ? (
          <CodeView code={text} label={t.diagnostics} wrap maxHeight="md" />
        ) : (
          <Text size="sm" muted>
            {t.noDiagnostics}
          </Text>
        )}
      </Stack>
    </Collapsible>
  )
}

export default function Panel() {
  const s = read(snap)
  const failed = read(loadError)
  if (!s) {
    if (failed)
      return (
        <Stack gap="md">
          <Heading level={1}>{t.title}</Heading>
          <Callout tone="danger" title={t.loadFailed} icon="error">
            <Stack gap="sm">
              <Text size="sm">{failed}</Text>
              <Row justify="end">
                <Button
                  icon="refresh"
                  variant="outline"
                  disabled={!!read(busy)}
                  onPress={() => refresh(false)}
                >
                  {label('get', t.refresh, t.refreshing)}
                </Button>
              </Row>
            </Stack>
          </Callout>
        </Stack>
      )
    return (
      <Stack gap="md">
        <Heading level={1}>{t.title}</Heading>
        <Skeleton shape="text" lines={3} label={t.loading} />
        <Skeleton shape="block" label={t.loading} />
      </Stack>
    )
  }

  const d = read(draft) ?? toDraft(s.config)
  const b = read(base)
  const dirty = isDirty()
  const stale = !!b && b.revision !== s.revision && dirty
  const errors = validate(d)
  const invalid = Object.keys(errors).length > 0

  return (
    <Box paddingX="xs" paddingY="sm" gap="md">
      <Header s={s} dirty={dirty} />
      <Separator />
      {s.enabled !== false ? (
        <Stack gap="md">
          <ConnectCard s={s} />
          <Separator />
        </Stack>
      ) : null}
      <NetworkCard d={d} e={errors} show={read(touched)} />
      <Separator />
      <AccessCard d={d} />
      <SaveBar dirty={dirty} invalid={invalid} stale={stale} />
      {s.enabled !== false ? (
        <Stack gap="md">
          <Separator />
          <TunnelCard s={s} />
          <Separator />
          <DiagnosticsView s={s} />
        </Stack>
      ) : null}
    </Box>
  )
}
