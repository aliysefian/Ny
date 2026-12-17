// Minimal static server used by the e2e tests. It behaves like an S3-style static website endpoint:
//   /dir/        → /dir/index.html
//   /dir         → 302 /dir/   (when dir/index.html exists)
//   anything else missing → 404 with the content of 404.html (the bucket's "error document")
//
//   node scripts/serve-static.mjs <dir> [port] [/sub-path=<other-dir> ...]
// The first build is served at "/"; every extra "/sub-path=dir" argument serves another build under that
// path (emulates https://USER.github.io/REPOSITORY/ next to the root build).
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'

const [rootDir = 'dist', port = '4300', ...extra] = process.argv.slice(2)
const mounts = [
  ...extra.map((a) => {
    const [prefix, dir] = a.split('=')
    return { prefix: prefix.replace(/\/+$/, ''), dir }
  }),
  { prefix: '', dir: rootDir },
]
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.txt': 'text/plain', '.xml': 'application/xml', '.pdf': 'application/pdf', '.png': 'image/png', '.webp': 'image/webp' }

const isFile = async (file) => (await stat(file).catch(() => null))?.isFile() ?? false
const isDir = async (file) => (await stat(file).catch(() => null))?.isDirectory() ?? false

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x')
  const full = decodeURIComponent(url.pathname)
  const mount = mounts.find((m) => m.prefix === '' || full === m.prefix || full.startsWith(`${m.prefix}/`))
  if (full === mount.prefix && mount.prefix) {
    res.writeHead(302, { Location: `${mount.prefix}/` }).end()
    return
  }
  const path = full.slice(mount.prefix.length)
  const target = join(mount.dir, normalize(path).replace(/^(\.\.[/\\])+/, ''))
  if (!path.endsWith('/') && (await isDir(target)) && (await isFile(join(target, 'index.html')))) {
    res.writeHead(302, { Location: `${url.pathname}/${url.search}` }).end()
    return
  }
  const file = path.endsWith('/') ? join(target, 'index.html') : target
  if (await isFile(file)) {
    res.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(await readFile(file))
    return
  }
  const errorDocument = join(mount.dir, '404.html')
  if (await isFile(errorDocument)) res.writeHead(404, { 'Content-Type': types['.html'] }).end(await readFile(errorDocument))
  else res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found')
}).listen(Number(port), () => console.log(`serving ${mounts.map((m) => `${m.prefix || '/'}→${m.dir}`).join(', ')} on :${port}`))
