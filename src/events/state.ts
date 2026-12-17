import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { deflateRawSync, inflateRawSync } from 'node:zlib'
import type { Context } from '../types'

// Encrypt the complete snapshot so that callback URLs, keys, and the payload
// queue can be committed together without exposing them to ordinary storage.
export async function snapshot<T>(ctx: Context, empty: T) {
  const saved = await ctx.store.get('events.v1', '')
  let raw = await ctx.secrets.get('eventKey', '')
  if (!raw) {
    if (saved) throw new Error('Missing Orca event encryption key')
    raw = randomBytes(32).toString('base64')
    await ctx.secrets.set('eventKey', raw)
  }
  const key = Buffer.from(raw, 'base64')
  let current = empty
  if (saved) {
    const blob = Buffer.from(saved, 'base64')
    const dec = createDecipheriv('aes-256-gcm', key, blob.subarray(0, 12))
    dec.setAuthTag(blob.subarray(12, 28))
    current = JSON.parse(
      inflateRawSync(Buffer.concat([dec.update(blob.subarray(28)), dec.final()])).toString('utf8'),
    )
  }
  let pending: Promise<void> = Promise.resolve()
  function change(edit: (draft: T) => void) {
    const result = pending.then(async () => {
      const next = structuredClone(current)
      edit(next)
      const iv = randomBytes(12)
      const enc = createCipheriv('aes-256-gcm', key, iv)
      const bytes = enc.update(deflateRawSync(JSON.stringify(next)))
      const end = enc.final()
      await ctx.store.set('events.v1', Buffer.concat([iv, enc.getAuthTag(), bytes, end]).toString('base64'))
      current = next
    })
    pending = result.catch(() => {})
    return result
  }
  return { read: () => current, change, flush: () => pending }
}
