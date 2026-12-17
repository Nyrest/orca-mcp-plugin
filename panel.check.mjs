import { defineCheck } from 'orca/testing'
const config = {
  port: 17862,
  vpn: false,
  internet: false,
  origin: '',
  proxy: '',
  policy: 'dispatch',
  parallelism: 3,
}
const state = {
  tunnel: { enabled: false, oauth: false, id: '', status: 'off', error: '' },
  config,
  revision: 'example',
  enabled: true,
  online: true,
  keyActive: true,
  active: 0,
  pending: 0,
  diagnostics: '',
  warning: '',
  endpoints: [{ kind: 'local', url: 'http://127.0.0.1:17862/mcp' }],
}
const scenario = (state) => ({ requests: { control: { ok: true, message: '', state } } })
export default defineCheck({
  running: scenario(state),
  paused: scenario({ ...state, enabled: false, online: false, endpoints: [] }),
  conflict: scenario({
    ...state,
    online: false,
    endpoints: [],
    warning: 'Port already in use. Choose another port.',
  }),
})
