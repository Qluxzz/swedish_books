import fs from "node:fs"
import http from "node:http"
import path from "node:path"

const repoRoot = path.resolve(import.meta.dirname, "..", "..")
const siteDir = path.join(repoRoot, "site")
const port = Number(process.env.PORT ?? 1234)

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
}

function resolveRequestPath(pathname) {
  let decodedPath
  try {
    decodedPath = decodeURIComponent(pathname)
  } catch {
    return null
  }

  const relativePath = decodedPath.replace(/^\/+/, "")
  const candidate = path.resolve(siteDir, relativePath)
  if (candidate !== siteDir && !candidate.startsWith(`${siteDir}${path.sep}`)) {
    return null
  }
  return candidate
}

function findFile(pathname) {
  const resolvedPath = resolveRequestPath(pathname)
  if (resolvedPath === null) return null

  const candidates = []
  if (pathname.endsWith("/")) {
    candidates.push(path.join(resolvedPath, "index.html"))
  } else {
    candidates.push(resolvedPath)
    candidates.push(path.join(resolvedPath, "index.html"))
  }

  return candidates.find((candidate) => {
    try {
      return fs.statSync(candidate).isFile()
    } catch {
      return false
    }
  })
}

const server = http.createServer((request, response) => {
  const { pathname } = new URL(request.url ?? "/", "http://localhost")
  const filePath = findFile(pathname)

  if (!filePath) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" })
    response.end("Not found")
    return
  }

  const contentType = contentTypes[path.extname(filePath).toLowerCase()] ?? "application/octet-stream"
  response.writeHead(200, { "Content-Type": contentType })
  fs.createReadStream(filePath).pipe(response)
})

if (!fs.existsSync(siteDir)) {
  console.error(`Assembled site not found at ${siteDir}. Run "npm run build" first.`)
  process.exit(1)
}

server.listen(port, () => {
  console.log(`Serving ${siteDir} at http://localhost:${port}`)
})
