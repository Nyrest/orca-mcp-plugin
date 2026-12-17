import { request } from 'node:http'
// Use a fresh, direct loopback socket even immediately after a listener restart.
export function testConnection(port: number, key: string) {
  return new Promise<number>((resolve, reject) => {
    const req = request(
      {
        hostname: '127.0.0.1',
        agent: false,
        port,
        path: '/mcp',
        method: 'POST',
        signal: AbortSignal.timeout(5000),
        headers: {
          Authorization: 'Bearer ' + key,
          Accept: 'application/json, text/event-stream',
          'Content-Type': 'application/json',
        },
      },
      (res) => {
        const chunks: Buffer[] = []
        res
          .on('data', (x) => chunks.push(x))
          .on('error', reject)
          .on('end', () => {
            try {
              const data = JSON.parse(Buffer.concat(chunks).toString())
              if (res.statusCode !== 200 || !Array.isArray(data.result?.tools))
                return reject(Error('Connection check failed'))
              resolve(data.result.tools.length)
            } catch (e) {
              reject(e)
            }
          })
      },
    )
    req.on('error', reject)
    req.end(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }))
  })
}
