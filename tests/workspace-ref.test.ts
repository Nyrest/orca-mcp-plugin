import { test } from 'node:test'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { acceptsRef, addReferences, publishedSchema, resolveTarget } from '../src/workspace-ref'
import type { Actor, Store, Tool } from '../src/types'

const actor: Actor = { id: 'a', scopes: ['read'], allowed: () => true }
const target = { hostId: 'paired', projectId: 'p', workspaceId: 'opaque::path/with/slashes' }
const row = { hostId: target.hostId, projectId: 'p', id: target.workspaceId }
test('workspace references are stable, actor scoped, and recheck current policy', async () => {
  const data = new Map<string, unknown>()
  const db: Store = {
    async get<T>(k: string, d: T) {
      return (data.get(k) ?? d) as T
    },
    async set(k, v) {
      data.set(k, v)
    },
  }
  const listed = async (who: Actor) => {
    const item: Record<string, unknown> = { ...row }
    await addReferences(db, who, { workspaces: [item] })
    return item.workspaceRef
  }
  const workspaceRef = await listed(actor)
  assert.match(String(workspaceRef), /^ws_[a-zA-Z0-9_-]{22}$/)
  assert.equal(await listed(actor), workspaceRef)
  assert.notEqual(await listed({ ...actor, id: 'b' }), workspaceRef)
  assert.deepEqual(await resolveTarget({ ...db }, actor, { workspaceRef, limit: 2 }), { ...target, limit: 2 })
  assert.deepEqual(await resolveTarget(db, actor, target), target)
  for (const denied of [
    { ...actor, id: 'b' },
    { ...actor, allowed: () => false },
  ])
    await assert.rejects(resolveTarget(db, denied, { workspaceRef }), { code: 'DENIED' })
  await assert.rejects(resolveTarget(db, actor, { workspaceRef, hostId: 'paired' }), {
    code: 'INVALID_INPUT',
  })
  await assert.rejects(resolveTarget(db, actor, { workspaceRef: 'ws_bad' }), { code: 'INVALID_INPUT' })
})
test('only complete workspace targets get shortcuts, explicit destructive confirmation stays required', () => {
  const schema = z.strictObject({
    hostId: z.string(),
    projectId: z.string(),
    workspaceId: z.string(),
    confirmWorkspaceId: z.string(),
  })
  const tool: Tool = {
    name: 'workspace_delete',
    schema,
    scope: 'destructive',
    description: '',
    run: async () => ({}),
  }
  assert.ok(acceptsRef(tool))
  assert.equal(acceptsRef({ ...tool, schema: schema.partial() }), false)
  const published = publishedSchema(tool)
  const args = { workspaceRef: 'ws_' + 'x'.repeat(22) }
  assert.equal(published.safeParse(args).success, false)
  assert.ok(published.safeParse({ ...args, confirmWorkspaceId: 'w' }).success)
})
