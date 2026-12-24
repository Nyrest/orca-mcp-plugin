import type { Actor } from '../types'

export interface Launch {
  jobId: string
  runId?: string
  taskId?: string
  retryOf?: string
  hostId: string
  projectId: string
  workspaceId: string
  provider: string
  prompt: string
  model?: string
  effort?: string
  sessionId?: string
  strategy: 'fresh' | 'resume' | 'fork' | 'reuse'
  mode: 'tracked' | 'chat' | 'terminal'
}

export interface Receipt {
  runId?: string
  taskId?: string
  dispatchId?: string
  sessionId?: string
  terminalId?: string
  chatId?: string
  agentId?: string
  turnId?: string
}

export interface Approval {
  requestId: string
  action: string
  choices: ('approve' | 'reject')[]
  expiresAt: number
}
export interface Observation {
  // No outcome is implied by an idle or closed terminal.
  inactiveTerminal?: 'done' | 'absent'
  receipt?: Receipt
  state:
    | 'running'
    | 'completed'
    | 'failed'
    | 'cancelled'
    | 'interrupted'
    | 'waiting'
    | 'unknown'
    | 'question'
    | 'approval_required'
  result?: string
  approval?: Approval
}

export interface Backend {
  hosts?(): Promise<Array<{ hostId: string; health: string }>>
  launch(input: Launch, principal: Actor, onReceipt: (receipt: Receipt) => Promise<void>): Promise<Receipt>
  monitor(input: Launch, receipt: Receipt | undefined, principal: Actor): Promise<Observation>
  control(
    input: Launch,
    receipt: Receipt,
    action: 'cancel' | 'interrupt' | 'steer' | 'send',
    prompt: string | undefined,
    principal: Actor,
  ): Promise<void | Receipt>
  decide?(
    input: Launch,
    receipt: Receipt,
    pending: Approval,
    choice: 'approve' | 'reject',
    principal: Actor,
  ): Promise<void>
}
