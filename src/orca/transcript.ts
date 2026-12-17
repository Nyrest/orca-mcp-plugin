import { createHash } from 'node:crypto'
import type { Row } from './cli'
import type { Target } from './route'

// Use a short rolling window, since a repeated assistant acknowledgement alone
// cannot identify a position. Missing or ambiguous anchors are explicit gaps.
export function transcript(
  t: Target & { sessionId: string; cursor?: string; limit?: number },
  entries: Row[],
  limited: boolean,
) {
  const hash = (end: number, width: number) =>
    createHash('sha256')
      .update(
        JSON.stringify([t.hostId, t.projectId, t.workspaceId, t.sessionId, entries.slice(end - width, end)]),
      )
      .digest('base64url')
  let gap = false
  let start = Math.max(0, entries.length - (t.limit ?? 20))
  if (t.cursor) {
    const [size, digest] = t.cursor.split('.')
    const width = Number(size)
    const positions: number[] = []
    if ([1, 2, 3].includes(width)) {
      for (let end = width; end <= entries.length; end++) if (hash(end, width) === digest) positions.push(end)
    }
    gap = positions.length !== 1
    if (!gap) start = positions[0]
  }
  const end = Math.min(entries.length, start + (t.limit ?? 20))
  const width = Math.min(3, end)
  const page = entries.slice(start, end)
  return {
    entries: page,
    cursor: end ? width + '.' + hash(end, width) : undefined,
    gap,
    hasMore: end < entries.length,
    truncated:
      gap || end < entries.length || page.some((x) => x.shortened) || (!t.cursor && (start > 0 || limited)),
  }
}
