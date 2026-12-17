import { createHash } from 'node:crypto'
import { z } from 'zod'
import { Fault, type Actor, type Store, type Tool } from './types'
import type { Target } from './orca/route'

const fields = ['hostId', 'projectId', 'workspaceId'] as const
const reference = z
  .string()
  .regex(/^ws_[A-Za-z0-9_-]{22}$/)
  .describe('From workspace_list. Supply either workspaceRef alone or all three target IDs.')
const digest = (values: string[]) => createHash('sha256').update(JSON.stringify(values)).digest('base64url')
const refFor = (actor: Actor, t: Target) =>
  'ws_' + digest([actor.id, t.hostId, t.projectId, t.workspaceId]).slice(0, 22)
const key = (actor: Actor, ref: string) => 'workspace.' + digest([actor.id, ref])

// Only adapt tools with a mandatory, complete target. Resolve before validation
// so ownership, dispatch fingerprints and host routing see canonical IDs.
export function acceptsRef(tool: Tool) {
  return fields.every((k) => tool.schema.shape[k] && !tool.schema.shape[k].isOptional())
}
export function publishedSchema(tool: Tool) {
  const shape = { ...tool.schema.shape }
  for (const field of fields) shape[field] = shape[field].optional()
  return z.strictObject({ ...shape, workspaceRef: reference })
}
export async function resolveTarget(store: Store, actor: Actor, args: Record<string, unknown>) {
  const { workspaceRef, ...rest } = args
  if (workspaceRef === undefined) return args
  if (
    typeof workspaceRef !== 'string' ||
    !reference.safeParse(workspaceRef).success ||
    fields.some((k) => k in rest)
  )
    throw new Fault(
      'INVALID_INPUT',
      'Pass workspaceRef alone or all three target IDs.',
      false,
      'Choose a target from workspace_list.',
    )
  const target = await store.get<Target | null>(key(actor, workspaceRef), null)
  if (!target || refFor(actor, target) !== workspaceRef || !actor.allowed(target.hostId, target.projectId))
    throw new Fault(
      'DENIED',
      'Workspace reference unavailable.',
      false,
      'Run workspace_list with the current credentials.',
    )
  return { ...rest, hostId: target.hostId, projectId: target.projectId, workspaceId: target.workspaceId }
}

export async function addReferences(store: Store, actor: Actor, result: Record<string, unknown>) {
  if (!Array.isArray(result.workspaces)) return
  for (const row of result.workspaces) {
    if (!row || ![row.hostId, row.projectId, row.id].every((x) => typeof x === 'string' && x)) continue
    const target: Target = { hostId: row.hostId, projectId: row.projectId, workspaceId: row.id }
    if (!actor.allowed(target.hostId, target.projectId)) continue
    const ref = refFor(actor, target)
    const id = key(actor, ref)
    try {
      const saved = await store.get<Target | null>(id, null)
      if (!saved) await store.set(id, target)
      else if (fields.some((k) => saved[k] !== target[k])) continue
      row.workspaceRef = ref
    } catch {
      // Optional shortcut. A storage outage must not hide the original target.
    }
  }
}
