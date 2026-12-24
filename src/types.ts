import type { z } from 'zod'
export type Scope = 'read' | 'dispatch' | 'terminal' | 'approval' | 'destructive'
export interface Actor {
  id: string
  scopes: Scope[]
  allowed: (hostId: string, projectId?: string) => boolean
}
export interface Store {
  get<T>(key: string, fallback: T): Promise<T>
  set<T>(key: string, value: T): Promise<void>
}
export interface Tool {
  name: string
  description: string
  scope: Scope
  schema: z.ZodObject<any>
  idempotent?: boolean
  run: (input: any, actor: Actor, signal: AbortSignal) => Promise<Record<string, unknown>>
}
export class Fault extends Error {
  constructor(
    public code: string,
    message: string,
    public retryable = false,
    public recovery = 'Check Orca and retry after verifying the current state.',
  ) {
    super(message)
  }
}
export class UnconfirmedWrite extends Fault {
  constructor(readonly requestId: string) {
    super('OUTCOME_UNKNOWN', 'Orca did not confirm the write. Check the original request before retrying.')
  }
}
export interface Signal {
  type: string
  hostId: string
  projectId?: string
  workspaceId?: string
  sessionId?: string
  jobId?: string
  dispatchId?: string
  requestId?: string
  owner?: string
  state: string
  outcome?: string
  summary: string
  dedupKey?: string
  occurredAt?: number
}
export interface Context {
  orca: any
  store: Store
  secrets: Store
  signal: AbortSignal
  publish: (event: Signal) => Promise<void>
  parallelism: () => number
  actor: (id: string) => Actor | undefined
  refresh: () => void
}
