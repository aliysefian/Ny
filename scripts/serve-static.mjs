// Minimal static server used by the e2e tests. Serves a build at "/" AND under a sub-path
// (default /learn-site/) to emulate https://USER.github.io/REPOSITORY/ deployments.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const [dir = 'dist', port = '4300', prefix = '/learn-site'] = process.argv.slice(2)
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml', '.pdf': 'application/pdf', '.png': 'image/png', '.webp': 'image/webp' }

createServer(async (req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  if (path === prefix) {
    res.writeHead(301, { Location: `${prefix}/` }).end()
    return
  }
  if (path.startsWith(`${prefix}/`)) path = path.slice(prefix.length)
  if (path.endsWith('/')) path += 'index.html'
  const file = join(dir, normalize(path).replace(/^(\.\.[/\\])+/, ''))
  try {
    if (!(await stat(file)).isFile()) throw new Error('not a file')
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' })
    res.end(await readFile(file))
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found')
  }
}).listen(Number(port), () => console.log(`serving ${dir} on :${port} (and ${prefix}/)`))
