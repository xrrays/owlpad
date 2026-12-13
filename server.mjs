import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const launching = process.argv.includes('--open') && process.platform === 'win32'
const port = launching ? 4173 : Number(process.env.PORT || 4173)
const host = '127.0.0.1'
const origin = 'http://' + host + ':' + port
const root = resolve('dist')
if (!existsSync(resolve(root, 'index.html'))) throw Error('Run npm run build first.')
const folder = !launching && process.env.OWLPAD_TEST === '1' ? null : 'private'
if (folder) mkdirSync(folder, { recursive: true })
const db = new DatabaseSync(folder ? 'private/nocturne.sqlite' : ':memory:')
db.exec('CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY, revision INTEGER, items TEXT)')
const read = db.prepare('SELECT revision,items FROM workspace WHERE id=1')
if (!read.get()) {
  const seed =
    folder && existsSync('private/seed.json')
      ? JSON.parse(readFileSync('private/seed.json', 'utf8'))
      : []
  db.prepare('INSERT INTO workspace VALUES (1,0,?)').run(JSON.stringify(seed))
}
const save = db.prepare('UPDATE workspace SET items=?, revision=revision+1 WHERE id=1 AND revision=?')
const mime = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
}
export const server = createServer(async (req, res) => {
  function finish(code, data = '', type = 'application/json') {
    res.writeHead(code, {
      'Content-Type': type,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy':
        "default-src 'self'; connect-src 'self' https://*.supabase.co; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    })
    res.end(data)
  }
  try {
    if (req.headers.host !== host + ':' + port) return finish(403)
    const path = new URL(req.url, origin).pathname
    if (path === '/api/workspace') {
      if (req.headers['x-owlpad'] !== '1' || (req.headers.origin && req.headers.origin !== origin))
        return finish(403)
      if (req.method === 'GET') {
        const { revision, items } = read.get()
        if (req.headers['if-none-match'] === '"' + revision + '"') return finish(304)
        return finish(200, JSON.stringify({ revision, items: JSON.parse(items) }))
      }
      if (req.method !== 'PUT' || req.headers.origin !== origin) return finish(403)
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 4000000) return finish(413)
      }
      const { revision, items } = JSON.parse(body)
      if (!Array.isArray(items) || !Number.isSafeInteger(revision)) return finish(400)
      if (!save.run(JSON.stringify(items), revision).changes) return finish(409)
      return finish(200, JSON.stringify({ revision: revision + 1 }))
    }
    const file = resolve(root, path === '/' ? 'index.html' : '.' + path)
    const type = mime[extname(file)]
    if (req.method !== 'GET' || !type || !file.startsWith(root + sep) || !existsSync(file))
      return finish(404)
    finish(200, readFileSync(file), type)
  } catch {
    finish(400)
  }
})

function openWindow() {
  spawn('explorer.exe', [origin], { windowsHide: true }).unref()
}

server.on('error', async (error) => {
  if (!launching || error.code !== 'EADDRINUSE') throw error
  const response = await fetch(origin + '/app.webmanifest', { redirect: 'error' })
  if ((await response.json()).name !== 'OwlPad') throw error
  openWindow()
})
server.listen(port, host, () => {
  console.log('OwlPad at ' + origin)
  if (launching) openWindow()
})
