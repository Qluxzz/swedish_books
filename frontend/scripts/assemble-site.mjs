import fs from "node:fs"
import path from "node:path"

const repoRoot = path.resolve(import.meta.dirname, "..", "..")
const homepageDist = path.join(repoRoot, "frontend", "homepage", "dist")
const contentDist = path.join(repoRoot, "frontend", "content", "dist")
const siteDir = path.join(repoRoot, "site")

const homepageOwnedEntries = ["index.html", "style.css", "star.svg", "assets"]
const contentOwnedEntries = ["bok", "forfattare", "ar", "betygsatt", "ej-betygsatt", "om"]

for (const distDir of [homepageDist, contentDist]) {
  if (!fs.existsSync(distDir)) {
    console.error(`Missing build output: ${distDir}`)
    process.exit(1)
  }
}

fs.rmSync(siteDir, { recursive: true, force: true })
fs.mkdirSync(siteDir, { recursive: true })

function copyEntry(sourceDir, entryName, required) {
  const sourcePath = path.join(sourceDir, entryName)
  if (!fs.existsSync(sourcePath)) {
    if (required) {
      console.error(`Required build output missing: ${sourcePath}`)
      process.exit(1)
    }
    console.warn(`Skipping missing optional output: ${sourcePath}`)
    return
  }
  fs.cpSync(sourcePath, path.join(siteDir, entryName), { recursive: true })
}

for (const entry of homepageOwnedEntries) {
  copyEntry(homepageDist, entry, true)
}

for (const entry of contentOwnedEntries) {
  copyEntry(contentDist, entry, false)
}

console.log(`Assembled site into ${siteDir}.`)
