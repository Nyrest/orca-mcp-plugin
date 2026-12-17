import { mockHost, mountWorker } from 'orca/testing'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import * as worker from './main.mjs'

test('Orca worker API, native settings, persistent secret and HTTP restart', async () => {
  const hold = createServer().listen(0, '::')
  await once(hold, 'listening')
  const { port } = hold.address()
  hold.close()
  const host = mockHost({
    settings: { port, policy: 'read' },
    results: { 'statusBar.update': { ok: true }, 'notifications.show': { delivered: true } },
  })
  const mounted = await mountWorker(worker, { host })
  try {
    assert.deepEqual(mounted.refusals, [])
    assert.equal(
      (await mounted.request('control', { op: 'get' }, { panel: 'control' })).state.config.port,
      port,
    )
    assert.match(
      (await mounted.request('control', { op: 'test' }, { panel: 'control' })).message,
      /^Local server healthy/,
    )
    assert.ok(host.callsOf('statusBar.update').length)
    await mounted.emit('workspace.changed', { context: null })
  } finally {
    await mounted.deactivate()
  }
  const before = host.data()
  assert.ok(before.secrets.credential)
  await assert.rejects(fetch('http://127.0.0.1:' + port + '/mcp'))
  const again = await mountWorker(worker, {
    host: mockHost({ ...before, results: { 'statusBar.update': { ok: true } } }),
  })
  try {
    assert.match(
      (await again.request('control', { op: 'test' }, { panel: 'control' })).message,
      /^Local server healthy/,
    )
    assert.equal(again.host.data().secrets.credential, before.secrets.credential)
    assert.deepEqual(again.refusals, [])
  } finally {
    await again.deactivate()
  }
})
import { mount } from 'orca/testing'
import * as panel from './panel.mjs'

test('native panel connection, validation, discard and single-click save', async () => {
  const calls = []
  const state = {
    tunnel: { enabled: false, oauth: false, id: '', status: 'off', error: '' },
    config: {
      port: 17862,
      vpn: false,
      internet: false,
      origin: '',
      proxy: '',
      policy: 'dispatch',
      parallelism: 3,
    },
    endpoints: [{ kind: 'local', url: 'http://127.0.0.1:17862/mcp' }],
    revision: '1',
    enabled: true,
    online: true,
    keyActive: true,
    active: 0,
    pending: 0,
    diagnostics: '',
    warning: '',
  }
  const host = mockHost({
    requests: {
      control(input) {
        calls.push(input.op)
        if (input.op === 'power') state.online = state.enabled = input.enabled
        if (input.op === 'startTunnel')
          state.tunnel = { enabled: true, oauth: input.oauth, status: 'ready', id: input.id, error: '' }
        if (input.op === 'pauseTunnel') state.tunnel = { ...state.tunnel, enabled: false, status: 'off' }
        if (input.op === 'stopTunnel') state.tunnel = { status: 'off', id: '', error: '' }
        if (input.op === 'save') state.config = input.config
        return {
          ok: true,
          state,
          message:
            input.op === 'test' ? 'Local server healthy. 30 tools available under the current policy.' : '',
        }
      },
    },
  })
  const v = await mount(panel, { host, panelId: 'control' })
  try {
    await v.toggle({ label: 'Diagnostics' })
    await v.press({ text: 'Run local self-test' })
    assert.ok(v.find({ text: /Local server healthy/ }), JSON.stringify([calls, v.errors, v.warnings]))
    await v.press({ text: 'Copy API key' })
    assert.ok(v.find({ text: 'Copied' }))
    await v.press({ text: 'Copy URL' })
    assert.ok(v.find({ text: 'Copied' }))
    await v.toggle({ label: 'Allow Internet' })
    assert.ok(v.find({ label: 'Public HTTPS origin' }))
    await v.press({ text: 'Discard' })
    assert.equal(v.find({ label: 'Public HTTPS origin' }), null)
    await v.toggle({ label: 'Allow VPN' })
    assert.equal(v.findAll({ type: 'Button', text: /Save/ }).length, 1)
    assert.deepEqual(calls, ['get', 'test', 'copyKey', 'copyUrl'])
    await v.press({ text: 'Save changes' })
    assert.equal(calls.filter((op) => op === 'save').length, 1)
    assert.equal(v.find({ text: 'Save changes' }), null)
    assert.equal(state.config.vpn, true)
    await v.toggle({ label: /API key · Active/ })
    assert.equal(v.find({ text: /0 active jobs/ }), null)
    await v.press({ text: 'Use your own key' })
    await v.type({ label: 'Replacement key' }, 'sk-proj-' + 'x'.repeat(48), { replace: true })
    assert.ok(v.find({ text: /Enter OpenAI keys/ }))
    await v.press({ text: 'Cancel' })
    await v.press({ text: 'Revoke' })
    assert.ok(v.find({ text: 'Revoke key' }))
    await v.press({ text: 'Cancel' })
    assert.equal(calls.at(-1), 'save')
    await v.toggle({ label: /ChatGPT Tunnel/ })
    await v.type({ label: 'Tunnel ID' }, 'tunnel_' + '1'.repeat(32), { replace: true })
    await v.type({ label: 'OpenAI API key' }, 'sk-admin-' + 'x'.repeat(32), { replace: true })
    assert.ok(v.find({ text: /Admin keys/ }))
    const key = 'sk-' + 'x'.repeat(32)
    await v.type({ label: 'OpenAI API key' }, key, { replace: true })
    await v.press({ text: 'Connect tunnel' })
    assert.equal(calls.at(-1), 'startTunnel')
    assert.ok(!JSON.stringify(v.tree()).includes(key))
    assert.ok(!JSON.stringify(v.persisted).includes(key))
    await v.press({ text: 'Copy ID' })
    await v.toggle({ label: 'ChatGPT Tunnel' })
    assert.equal(state.tunnel.enabled, false)
    await v.select({ label: 'ChatGPT authentication' }, 'oauth')
    await v.toggle({ label: 'ChatGPT Tunnel' })
    assert.equal(state.tunnel.oauth, true)
    await v.press({ text: 'Forget credentials' })
    await v.press({ text: 'Forget' })
    assert.deepEqual(calls.slice(-5), [
      'startTunnel',
      'copyTunnelId',
      'pauseTunnel',
      'startTunnel',
      'stopTunnel',
    ])
    assert.equal(state.config.internet, false)
    await v.toggle({ label: 'Enable MCP server' })
    assert.equal(state.enabled, false)
    assert.equal(v.find({ text: 'Copy URL' }), null)
    await v.toggle({ label: 'Enable MCP server' })
    assert.equal(state.enabled, true)
    assert.ok(v.find({ text: 'Copy URL' }))
    assert.deepEqual(v.errors, [])
    assert.deepEqual(v.warnings, [])
  } finally {
    await v.unmount()
  }
})
