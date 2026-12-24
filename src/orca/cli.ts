import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { z } from 'zod'
import { Fault, UnconfirmedWrite } from '../types'

export type Row = Record<string, any>
const envelope = z.object({
  ok: z.boolean(),
  result: z.record(z.string(), z.unknown()).optional(),
  error: z.object({ code: z.string(), data: z.unknown().optional() }).optional(),
})
export type Cli = (args: string[], write?: boolean, signal?: AbortSignal) => Promise<Row>

export function binary() {
  const name = process.platform === 'win32' ? 'orca.exe' : 'orca'
  const paths = [
    join(dirname(process.execPath), 'resources', 'bin', name),
    join(dirname(process.execPath), '..', 'Resources', 'bin', name),
    join(process.env.LOCALAPPDATA || '/', 'Programs', 'orca', 'resources', 'bin', name),
    '/opt/Orca/resources/bin/orca',
    '/opt/orca/resources/bin/orca',
    '/usr/bin/orca-ide',
    '/usr/local/bin/orca-ide',
  ]
  const path = paths.find((p) => existsSync(p))
  if (!path) throw new Fault('UNSUPPORTED', 'Bundled Orca CLI not found.')
  return path
}

export function safe(value: string): string {
  if (!value || value.startsWith('-') || value.includes('\0'))
    throw new Fault('INVALID_INPUT', 'CLI values must be nonempty and cannot begin with a dash.')
  return value
}
export const unknown = () =>
  new Fault(
    'OUTCOME_UNKNOWN',
    'Orca did not confirm this write.',
    false,
    'Inspect the original job or Orca before retrying.',
  )
export function parse(text: string, write: boolean): Row {
  const data = envelope.parse(JSON.parse(text))
  if (data.ok && data.result) return data.result
  const code = data.error?.code.toLowerCase() || ''
  if (write && code === 'operation_unknown') {
    const detail = z.object({ requestId: z.uuid() }).safeParse(data.error?.data)
    if (detail.success) throw new UnconfirmedWrite(detail.data.requestId)
  }
  if (/denied|forbidden|not_permitted|unauthorized/.test(code))
    throw new Fault('DENIED', 'Orca refused access.')
  if (/unsupported|unknown_command/.test(code))
    throw new Fault('UNSUPPORTED', 'Operation unavailable on this Orca version.')
  if (/^invalid_argument$/.test(code))
    throw new Fault('INVALID_INPUT', 'Orca rejected the supplied arguments.')
  if (write) throw unknown()
  if (/timeout/.test(code)) throw new Fault('TIMED_OUT', 'Orca timed out.', true)
  if (/offline|unavailable|disconnect|unreachable|not_running/.test(code))
    throw new Fault('OFFLINE', 'Orca is unreachable.', true)
  throw new Fault('ORCA_ERROR', 'Orca could not complete this request.')
}

export function cli(shutdown: AbortSignal, executable = binary): Cli {
  return async (args, write = false, signal) => {
    const env = { ...process.env }
    for (const k of [
      'ORCA_ENVIRONMENT',
      'ORCA_PAIRING_CODE',
      'ORCA_TERMINAL_HANDLE',
      'ORCA_AGENT_SESSION_ID',
      'ELECTRON_RUN_AS_NODE',
    ])
      delete env[k]
    const timeout = AbortSignal.timeout(args.includes('worker-start') ? 120000 : 30000)
    const stop = AbortSignal.any([shutdown, timeout, ...(signal ? [signal] : [])])
    if (stop.aborted) throw new Fault('CANCELLED', 'Request cancelled.')
    const path = executable()
    return new Promise<Row>((resolve, reject) => {
      const child = spawn(path, [...args, '--json'], {
        windowsHide: true,
        env,
        signal: stop,
        stdio: ['ignore', 'pipe', 'ignore'],
      })
      const chunks: Buffer[] = []
      let length = 0
      child.stdout.on('data', (chunk: Buffer) => {
        length += chunk.length
        if (length > 4 * 1024 * 1024) child.kill()
        else chunks.push(chunk)
      })
      child.on('error', () =>
        reject(
          write
            ? unknown()
            : new Fault(
                timeout.aborted ? 'TIMED_OUT' : stop.aborted ? 'CANCELLED' : 'OFFLINE',
                'Orca CLI request stopped.',
                true,
              ),
        ),
      )
      child.on('close', () => {
        try {
          if (length > 4 * 1024 * 1024) throw new Error()
          resolve(parse(Buffer.concat(chunks).toString(), write))
        } catch (e) {
          reject(
            e instanceof Fault
              ? e
              : write
                ? unknown()
                : new Fault('BAD_RESPONSE', 'Invalid or oversized Orca response.'),
          )
        }
      })
    })
  }
}
