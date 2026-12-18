import { z } from 'zod'
import { McpError } from '@modelcontextprotocol/sdk/types.js'
import { createHash } from 'node:crypto'
import type { Signal } from '../types'
import { destination } from './webhook'

const descriptions = {
  'agent.completed': 'Agent completed successfully. Read the result in Orca.',
  'agent.failed': 'Agent failed. Inspect the job or session for details.',
  'agent.cancelled': 'Agent cancellation was confirmed.',
  'agent.approval_required': 'An agent needs approval. Review the exact request before deciding.',
  'agent.question': 'An agent has a question. Open its session for details.',
  'agent.interrupted': 'Agent was interrupted.',
  'agent.attention_required': 'Agent is waiting. Check Orca for the reason.',
  'host.offline': 'Orca host became unavailable.',
  'host.online': 'Orca host came online.',
}
const names = z.enum(Object.keys(descriptions) as (keyof typeof descriptions)[])
const id = z.string().min(1).max(512)
const filters = z.strictObject({
  hostId: id.optional(),
  projectId: id.optional(),
  sessionId: id.optional(),
  jobId: id.optional(),
  dispatchId: id.optional(),
})
const payload = filters.extend({
  hostId: id,
  workspaceId: id.optional(),
  requestId: id.optional(),
  state: z.string().min(1).max(80),
  outcome: z.string().max(80),
  summary: z.string().max(256),
})
export type Filters = z.infer<typeof filters>
export type Payload = z.infer<typeof payload>
export const catalog = names.options.map((name) => ({
  name,
  description: descriptions[name],
  delivery: ['webhook'],
  inputSchema: z.toJSONSchema(filters),
  payloadSchema: z.toJSONSchema(payload),
}))

// Never forward prompts, terminal output or error messages. Only forward
// provider-independent state codes and locally authored event descriptions.
export function eventData(signal: Signal) {
  const name = names.parse(signal.type)
  const { hostId, projectId, sessionId, workspaceId, jobId, dispatchId, requestId, state, outcome } = signal
  const code = (value?: string) =>
    value && /^[a-z_][a-z_.-]{0,39}$/.test(value) ? value : name.split('.')[1]
  return {
    name,
    data: payload.parse({
      hostId,
      projectId: projectId || undefined,
      workspaceId: workspaceId || undefined,
      sessionId: sessionId || undefined,
      jobId: jobId || undefined,
      dispatchId: dispatchId || undefined,
      requestId: requestId || undefined,
      state: code(state),
      outcome: code(outcome),
      summary: descriptions[name],
    }),
  }
}

const secret = z
  .string()
  .min(38)
  .max(94)
  .regex(/^whsec_[A-Za-z0-9+/]+={0,2}$/)
  .refine((value) => {
    const bytes = Buffer.from(value.slice(6), 'base64')
    return bytes.length >= 24 && bytes.length <= 64 && bytes.toString('base64') === value.slice(6)
  })
const delivery = z.strictObject({
  mode: z.literal('webhook'),
  url: z
    .string()
    .max(4096)
    .refine((url) => {
      try {
        destination(url)
        return true
      } catch {
        return false
      }
    }),
})
const meta = z.record(z.string(), z.unknown()).optional()
export const list = z.strictObject({ _meta: meta, cursor: z.null().optional() })
export const unsubscribe = z.strictObject({
  _meta: meta,
  name: names,
  arguments: filters.default({}),
  delivery: delivery.extend({ secret: secret.optional() }),
})
export const subscribe = unsubscribe.extend({
  delivery: delivery.extend({ secret }),
  cursor: id.nullish(),
  ttlMs: z.number().int().positive().nullish(),
})
// Only locally defined reasons and messages may cross the RPC/log boundary.
export class EventError extends McpError {
  constructor(
    code: number,
    message: string,
    readonly reason: string,
  ) {
    super(code, message, { reason })
  }
}
const invalidFields = new Map([
  ['name', 'invalid_name'],
  ['arguments', 'invalid_arguments'],
  ['delivery', 'invalid_delivery'],
  ['delivery.mode', 'invalid_mode'],
  ['delivery.url', 'invalid_url'],
  ['delivery.secret', 'invalid_secret'],
  ['cursor', 'invalid_cursor'],
  ['ttlMs', 'invalid_ttl'],
  ['_meta', 'invalid_meta'],
])
export function parse<T>(schema: z.ZodType<T>, value: unknown) {
  const result = schema.safeParse(value)
  if (!result.success) {
    const issue = result.error.issues[0]
    const field = issue.path[0] === 'arguments' ? 'arguments' : issue.path.join('.')
    const reason =
      issue.code === 'unrecognized_keys' ? 'unexpected_field' : (invalidFields.get(field) ?? 'invalid_params')
    throw new EventError(-32602, 'Invalid event parameters', reason)
  }
  return result.data
}
export function digest(...items: unknown[]) {
  return createHash('sha256').update(JSON.stringify(items)).digest('base64url')
}
export function identity(owner: string, input: z.infer<typeof unsubscribe>) {
  return (
    'sub_' +
    digest(
      owner,
      input.delivery.url,
      input.name,
      Object.entries(input.arguments).sort(([a], [b]) => a.localeCompare(b)),
    )
  )
}
