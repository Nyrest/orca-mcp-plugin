import type { Store } from './types'
import { randomUUID } from 'node:crypto'
type Index = { chunks: number; prefix: string }
export function storage(orca: any, secret = false): Store {
  const area = secret ? 'secrets' : 'storage'
  const read = async (key: string) => (await orca.host.call(area + '.get', { key })).value
  const put = async (key: string, value: unknown) => {
    await orca.host.call(area + '.set', { key, value })
  }
  const serial = new Map<string, Promise<unknown>>()
  function lock<T>(key: string, op: () => Promise<T>) {
    const next = (serial.get(key) ?? Promise.resolve()).then(op)
    serial.set(
      key,
      next.catch(() => {}),
    )
    return next
  }
  return {
    get<T>(key: string, fallback: T) {
      return lock(key, async () => {
        const v = await read(key)
        if (v === null) return fallback
        if (typeof v === 'string') return JSON.parse(v) as T
        const parts: string[] = []
        for (let i = 0; i < v.chunks; i++) {
          const piece = await read(v.prefix + i)
          if (typeof piece !== 'string') throw Error('Incomplete stored state')
          parts.push(piece)
        }
        return JSON.parse(parts.join('')) as T
      })
    },
    set<T>(key: string, value: T) {
      return lock(key, async () => {
        const raw = JSON.stringify(value)
        if (secret) return put(key, raw)
        const old = await read(key)
        const remove = async (idx: Index) => {
          for (let i = 0; i < idx.chunks; i++)
            await orca.host.call('storage.delete', { key: idx.prefix + i }).catch(() => {})
        }
        // Commit the new pointer only after every chunk is durable.
        if (Buffer.byteLength(JSON.stringify(raw)) < 240000) await put(key, raw)
        else {
          const idx = { prefix: 'chunk.' + randomUUID() + '.', chunks: 0 }
          try {
            for (let i = 0; i < raw.length; i += 40000)
              await put(idx.prefix + idx.chunks++, raw.slice(i, i + 40000))
          } catch (e) {
            await remove(idx)
            throw e
          }
          await put(key, idx)
        }
        if (old && typeof old === 'object') await remove(old)
      })
    },
  }
}
