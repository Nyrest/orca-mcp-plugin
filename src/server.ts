import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import { CallToolRequestSchema, ListToolsRequestSchema, McpError } from '@modelcontextprotocol/sdk/types.js'
import { z } from 'zod'
import { acceptsRef, addReferences, publishedSchema, resolveTarget } from './workspace-ref'
import { Fault, type Actor, type Tool, type Store } from './types'
import { route, type Config, type Adapter } from './network'
import type { Auth } from './auth'
import manifest from '../orca-plugin.json'
const methods = ['events/list', 'events/subscribe', 'events/unsubscribe'] as const
type Method = (typeof methods)[number]
type Options = {
  ready?: () => boolean
  diagnostic?: (message: string) => void
  auth: Auth
  config: () => Config
  adapters: () => Adapter[]
  store?: Store
  tools: Tool[]
  signal: AbortSignal
  events: { handle: (method: Method, params: unknown, actor: Actor) => Promise<Record<string, unknown>> }
  audit: (actor: Actor, operation: string, result: string) => void
}
async function body(req: IncomingMessage) {
  const chunks: Buffer[] = []
  let bytes = 0
  for await (const b of req) {
    bytes += b.length
    if (bytes > 256 * 1024) throw Error()
    chunks.push(b)
  }
  return Buffer.concat(chunks).toString()
}
function descriptor(t: Tool, refs: boolean) {
  const read = t.scope === 'read' || t.name === 'approval_list'
  return {
    name: t.name,
    description:
      t.description +
      (t.name === 'workspace_list' && refs
        ? ' Use workspaceRef in place of hostId, projectId and workspaceId.'
        : ''),
    inputSchema: z.toJSONSchema(refs && acceptsRef(t) ? publishedSchema(t) : t.schema, {
      io: 'input',
      target: 'draft-7',
    }) as { type: 'object' },
    annotations: {
      readOnlyHint: read,
      idempotentHint:
        t.idempotent ?? (read || ['worker_release', 'workspace_open', 'workspace_rename'].includes(t.name)),
      destructiveHint:
        (!read && ['destructive', 'terminal', 'approval'].includes(t.scope)) ||
        /cancel|interrupt|release|rename/.test(t.name),
      openWorldHint: true,
    },
    securitySchemes: [{ type: 'oauth2', scopes: [...new Set(['read', t.scope])] }],
    _meta: { securitySchemes: [{ type: 'oauth2', scopes: [...new Set(['read', t.scope])] }] },
  }
}
export function listener(o: Options) {
  const catalog = o.tools.map((t) => descriptor(t, !!o.store))
  if (new Set(o.tools.map((t) => t.name)).size !== o.tools.length) throw Error('Duplicate tool')
  async function request(req: IncomingMessage, res: ServerResponse) {
    const deny = (status: number) => {
      res.writeHead(status)
      res.end()
    }
    if (o.ready && !o.ready()) return deny(503)
    const config = o.config()
    // Only the managed loopback runtime can attest to this hop. An ordinary API
    // key, a LAN address or a forwarded header cannot opt into tunnel routing.
    const tunnel = o.auth.tunnel
    const viaTunnel =
      !!tunnel?.token &&
      req.url === '/mcp' &&
      o.auth.authenticate(req.headers.authorization, 'http://127.0.0.1:' + config.port)?.id === tunnel.owner
    const r = route(req, config, o.adapters(), viaTunnel)
    if (!r || !req.url?.startsWith('/') || req.url.startsWith('//')) {
      if (req.url === '/mcp' && tunnel && req.socket.remoteAddress?.endsWith('127.0.0.1')) {
        o.diagnostic?.(
          'MCP routing denied: runtime=' +
            viaTunnel +
            ' origin=' +
            !!req.headers.origin +
            ' forwarded=' +
            Object.keys(req.headers).some((k) => k === 'forwarded' || k.startsWith('x-forwarded-')),
        )
      }
      return deny(403)
    }
    const url = new URL(req.url, r.base)
    if (url.origin !== r.base) return deny(403)
    if (url.pathname !== '/mcp') {
      if (!r.secure || !o.auth.limit(r.source)) return deny(r.secure ? 429 : 403)
      if (req.method === 'POST' && url.pathname === '/authorize' && req.headers.origin !== r.base)
        return deny(403)
      return o.auth.oauth(r.base, url, req.method ?? '', req.method === 'POST' ? await body(req) : '', res)
    }
    if (url.search) return deny(400)
    const actor = o.auth.authenticate(req.headers.authorization, r.base)
    if (!actor) {
      if (!o.auth.limit(r.source)) return deny(429)
      res.setHeader(
        'WWW-Authenticate',
        'Bearer realm="MCP Server for Orca"' +
          (r.secure ? ', resource_metadata="' + r.base + '/.well-known/oauth-protected-resource/mcp"' : ''),
      )
      return deny(401)
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST')
      return deny(405)
    }
    const data = JSON.parse(await body(req))
    const principal = o.auth.authenticate(req.headers.authorization, r.base)
    if (!principal) return deny(401)
    if (viaTunnel && ['server/discover', 'initialize', 'tools/list'].includes(data?.method)) {
      res.once('finish', () => o.diagnostic?.('MCP tunnel ' + data.method + ' HTTP ' + res.statusCode))
    }
    const capabilities = { tools: {}, events: {} }
    // This SDK speaks the initialize-based revisions. Return JSON-RPC Method
    // not found before transport header validation, so newer clients can
    // fall back even when their discovery probe uses a newer HTTP version.
    if (
      data?.method === 'server/discover' &&
      data.jsonrpc === '2.0' &&
      (typeof data.id === 'string' || Number.isSafeInteger(data.id))
    ) {
      res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(
        JSON.stringify({
          jsonrpc: '2.0',
          id: data.id,
          error: { code: -32601, message: 'Method not found' },
        }),
      )
      return
    }
    const server = new Server({ name: manifest.id, version: manifest.version }, { capabilities })
    server.setRequestHandler(ListToolsRequestSchema, async () => ({
      tools: catalog
        .filter((_, i) => principal.scopes.includes(o.tools[i].scope))
        .map((t) => {
          if (principal.id !== o.auth.tunnel?.owner) return t
          const securitySchemes = [{ type: 'noauth' }]
          return { ...t, securitySchemes, _meta: { securitySchemes } }
        }),
    }))
    server.setRequestHandler(CallToolRequestSchema, async ({ params }, extra) => {
      const t = o.tools.find((t) => t.name === params.name)
      if (!t) throw new McpError(-32602, 'Unknown tool')
      try {
        if (!principal.scopes.includes(t.scope))
          throw new Fault(
            'DENIED',
            'Permission required: ' + t.scope,
            false,
            'Check the plugin policy and authorize the required scope.',
          )
        const input = params.arguments ?? {}
        const parsed = t.schema.safeParse(
          o.store && acceptsRef(t) ? await resolveTarget(o.store, principal, input) : input,
        )
        if (!parsed.success) {
          if (
            parsed.error.issues.some(
              (i) => i.path[0] === 'jobId' && i.code === 'invalid_format' && i.format === 'uuid',
            )
          )
            throw new Fault(
              'INVALID_IDENTIFIER_TYPE',
              'jobId requires an MCP job UUID.',
              false,
              'Use job_list for jobs or session_list for UI chats. Do not convert @dev- handles or session IDs to UUIDs.',
            )
          throw new Fault(
            parsed.error.issues.some(
              (i) => i.code === 'custom' && i.params?.code === 'INVALID_IDENTIFIER_TYPE',
            )
              ? 'INVALID_IDENTIFIER_TYPE'
              : 'INVALID_INPUT',
            'Invalid arguments: ' +
              parsed.error.issues
                .slice(0, 4)
                .map((i) => (i.code === 'custom' ? i.message : i.path.join('.') || i.code))
                .join(', '),
            false,
            'Check tools/list for the input schema.',
          )
        }
        const result = await t.run(parsed.data, principal, AbortSignal.any([extra.signal, o.signal]))
        if (o.store && t.name === 'workspace_list') await addReferences(o.store, principal, result)
        if (t.scope !== 'read' || /session_|terminal_|worker_read|job_result/.test(t.name))
          o.audit(principal, t.name, 'ok')
        const summary = typeof result.summary === 'string' ? result.summary : JSON.stringify(result)
        return {
          structuredContent: result,
          content: [
            {
              type: 'text' as const,
              text: summary.length > 1200 ? summary.slice(0, 1190) + '… (truncated)' : summary,
            },
          ],
        }
      } catch (e) {
        const f = e instanceof Fault ? e : new Fault('INTERNAL', 'Operation failed.')
        o.audit(principal, t.name, f.code)
        return {
          isError: true,
          ...(f.code === 'DENIED' && r.secure && !principal.scopes.includes(t.scope)
            ? {
                _meta: {
                  'mcp/www_authenticate': [
                    'Bearer error="insufficient_scope", scope="read ' +
                      t.scope +
                      '", resource_metadata="' +
                      r.base +
                      '/.well-known/oauth-protected-resource/mcp"',
                  ],
                },
              }
            : {}),
          structuredContent: {
            code: f.code,
            message: f.message,
            retryable: f.retryable,
            recovery: f.recovery,
          },
          content: [{ type: 'text' as const, text: f.code + ' · ' + f.message + ' ' + f.recovery }],
        }
      }
    })
    for (const method of methods) {
      const schema = z.object({
        method: z.literal(method),
        params: z.record(z.string(), z.unknown()).optional(),
      })
      server.setRequestHandler(schema, async (request) => {
        if (!principal.scopes.includes('read')) {
          if (method === 'events/subscribe') o.audit(principal, method, 'access_denied')
          throw new McpError(-32003, 'Read permission required', { reason: 'access_denied' })
        }
        try {
          const result = await o.events.handle(method, request.params ?? {}, principal)
          if (method !== 'events/list') o.audit(principal, method, 'ok')
          return result
        } catch (e) {
          if (e instanceof McpError) throw e
          throw new McpError(-32603, 'Event operation failed')
        }
      })
    }
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    })
    res.once('close', () => void server.close().catch(() => {}))
    await server.connect(transport)
    await transport.handleRequest(req, res, data)
  }
  const server = createServer({ requestTimeout: 30000, headersTimeout: 10000 }, (req, res) => {
    void request(req, res).catch(() => {
      if (!res.headersSent) res.writeHead(400)
      res.end()
    })
  })
  server.maxConnections = 128
  return server
}
