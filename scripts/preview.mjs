// Loopback-only preview. State lives in memory and is discarded on exit.
import http from 'node:http'
import fs from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import worker from '../dist/server/index.js'

const db = new DatabaseSync(':memory:')
for (const name of fs.readdirSync('drizzle').filter(f => f.endsWith('.sql')).sort()) {
  db.exec(fs.readFileSync('drizzle/' + name, 'utf8'))
}
const objects = new Map()
const env = {
  DB: {
    prepare(sql) {
      return { bind(...args) {
        const statement = db.prepare(sql)
        return {
          all: () => ({ results: statement.all(...args) }),
          run: () => ({ meta: statement.run(...args) })
        }
      } }
    },
    batch(rows) {
      db.exec('BEGIN')
      try {
        const result = rows.map(row => row.run())
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    }
  },
  BUCKET: {
    put: (key, body) => objects.set(key, { body }),
    get: key => objects.get(key),
    delete: keys => [keys].flat().forEach(key => objects.delete(key))
  }
}
const port = Number(process.env.PORT || 4286)
const host = '127.0.0.1'
const origin = 'http://' + host + ':' + port
http.createServer(async (req, res) => {
  if (req.headers.host !== host + ':' + port || (req.headers.origin && req.headers.origin !== origin)) {
    res.writeHead(403).end()
    return
  }
  try {
    const headers = new Headers(req.headers)
    headers.delete('oai-authenticated-user-id')
    const request = new Request(origin + req.url, {
      method: req.method, headers,
      ...(req.method === 'POST' ? { body: req, duplex: 'half' } : {})
    })
    const response = await worker.fetch(request, env, { waitUntil: p => Promise.resolve(p).catch(console.error) })
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (error) {
    console.error(error)
    res.writeHead(500).end('Local preview error')
  }
}).listen(port, host, () => console.log('Daybloom preview at ' + origin + ' (temporary data only)'))
