// Exercise the shipped ESM file, not TS source. Only host storage and the
// worker lifecycle are simulated. Discovery calls go to the installed CLI.
import { once } from 'node:events'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
import activate, { deactivate } from '../release/orca-mcp/main.mjs'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
const hold = createServer().listen(0, '::')
await once(hold, 'listening')
const { port } = hold.address()
hold.close()
const commands = new Map(),
  db = new Map()
const disposable = { dispose() {} }
const host = {
  has: () => false,
  async call(method, { key, value } = {}) {
    if (method === 'settings.get') return { settings: { port, policy: 'read' } }
    const [area, op] = method.split('.')
    if (['secrets', 'storage'].includes(area)) {
      const id = area + '.' + key
      if (op === 'get') return { value: db.get(id) ?? null }
      if (op === 'set') db.set(id, value)
      if (op === 'delete') db.delete(id)
    }
    return { ok: true }
  },
}
let control
const mock = {
  panels: {
    handle: (_, fn) => {
      control = fn
    },
  },
  host,
  log: console.log,
  events: { on: () => disposable },
  settings: { onDidChange: () => disposable },
  commands: { register: (id, fn) => commands.set(id, fn) },
}
const client = new Client({ name: 'local-test', version: '1' })
try {
  await activate(mock)
  const endpoint = new URL('http://127.0.0.1:' + port + '/mcp')
  assert.equal((await fetch(endpoint)).status, 401)
  const key = JSON.parse(db.get('secrets.credential')).key
  const transport = new StreamableHTTPClientTransport(endpoint, {
    requestInit: { headers: { Authorization: 'Bearer ' + key } },
  })
  await client.connect(transport)
  const { tools } = await client.listTools()
  assert.ok(tools.length && tools.every((x) => x.annotations.readOnlyHint))
  console.log('SDK initialized with', tools.length, 'read tools')
  const call = async (name, args = {}) => {
    const result = await client.callTool({ name, arguments: args })
    assert.ok(!result.isError, name + ' ' + result.structuredContent?.code)
    console.log(name, 'ok')
    return result.structuredContent
  }
  const { hosts } = await call('host_list')
  const { hostId } = hosts.find((h) => h.hostId === 'local')
  const { projects } = await call('project_list', { hostId })
  const projectId = projects[0].id
  const { workspaces } = await call('workspace_list', { hostId, projectId })
  assert.match(workspaces[0].workspaceRef, /^ws_/)
  const byRef = await call('workspace_inspect', { workspaceRef: workspaces[0].workspaceRef })
  assert.equal(byRef.id, workspaces[0].id)
  const target = { hostId, projectId, workspaceId: workspaces[0].id }
  for (const tool of ['workspace_inspect', 'provider_list', 'session_list', 'terminal_list'])
    await call(tool, target)
  await call('model_list', { ...target, provider: 'codex' })
  await client.close()
  await deactivate()
  await activate(mock)
  assert.equal(key, JSON.parse(db.get('secrets.credential')).key)
  assert.match(
    (
      await control(
        { op: 'test' },
        { panel: { surface: 'panel', contributionId: 'control' }, signal: new AbortController().signal },
      )
    ).message,
    /^Local server healthy/,
  )
  console.log('Bundle restart and connection test passed')
} finally {
  await client.close()
  await deactivate()
}
