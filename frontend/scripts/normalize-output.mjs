import fs from "node:fs"
import path from "node:path"

const args = process.argv.slice(2)
const distArg = args.find((arg) => !arg.startsWith("--"))
if (!distArg) {
  console.error("Usage: node normalize-output.mjs <dist-dir> [--drop-shared-assets]")
  process.exit(1)
}

const distDir = path.resolve(distArg)
const dropSharedAssets = args.includes("--drop-shared-assets")
const basePath = (process.env.BASE_PATH ?? "/swedish_books").replace(/\/+$/, "")

if (!fs.existsSync(distDir)) {
  console.error(`Output directory not found: ${distDir}`)
  process.exit(1)
}

function walk(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name)
    return entry.isDirectory() ? [fullPath, ...walk(fullPath)] : [fullPath]
  })
}

function removeEmptyDirectories(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      const fullPath = path.join(directory, entry.name)
      removeEmptyDirectories(fullPath)
      if (fs.readdirSync(fullPath).length === 0) {
        fs.rmdirSync(fullPath)
      }
    }
  }
}

for (const filePath of walk(distDir)) {
  if (!filePath.endsWith(".html")) continue

  let html = fs.readFileSync(filePath, "utf8")

  html = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<link\b(?=[^>]*\brel="preload")(?=[^>]*\bas="script")[^>]*>/gi, "")
    .replace(/<link\b[^>]*\brel="modulepreload"[^>]*>/gi, "")

  if (basePath !== "") {
    html = html.replace(/(href|src)="\/(?!\/)/g, `$1="${basePath}/`)
  }

  fs.writeFileSync(filePath, html)
}

const removeFileNames = new Set([
  "content.dat",
  "template.html",
  "elm.js.opt",
  "___vite-manifest___.json",
  "all-paths.json",
  "api-patterns.json",
  "route-patterns.json",
])

for (const filePath of walk(distDir)) {
  const fileName = path.basename(filePath)

  if (
    removeFileNames.has(fileName) ||
    fileName.endsWith(".js") ||
    fileName.endsWith(".mjs") ||
    (dropSharedAssets && (fileName.endsWith(".css") || fileName === "star.svg"))
  ) {
    fs.rmSync(filePath)
  }
}

const elmStuffDir = path.join(distDir, "elm-stuff")
if (fs.existsSync(elmStuffDir)) {
  fs.rmSync(elmStuffDir, { recursive: true, force: true })
}

if (dropSharedAssets) {
  const assetsDir = path.join(distDir, "assets")
  if (fs.existsSync(assetsDir)) {
    fs.rmSync(assetsDir, { recursive: true, force: true })
  }
}

removeEmptyDirectories(distDir)

console.log(`Normalized ${distDir}${basePath === "" ? " without a base path" : ` for base path ${basePath}`}.`)
