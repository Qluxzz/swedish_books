import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"

const frontendDir = path.resolve(import.meta.dirname, "..")
const sharedAssetsDir = path.join(frontendDir, "shared", "assets")
const appPublicDirs = [
  path.join(frontendDir, "homepage", "public"),
  path.join(frontendDir, "content", "public"),
]

const css = fs.readFileSync(path.join(sharedAssetsDir, "style.css"))
const hash = crypto.createHash("sha256").update(css).digest("hex").slice(0, 10)
const hashedCssName = `style.${hash}.css`

for (const publicDir of appPublicDirs) {
  const assetsDir = path.join(publicDir, "assets")
  fs.mkdirSync(assetsDir, { recursive: true })

  for (const fileName of fs.readdirSync(assetsDir)) {
    if (fileName.startsWith("style.") && fileName.endsWith(".css") && fileName !== hashedCssName) {
      fs.rmSync(path.join(assetsDir, fileName))
    }
  }

  fs.writeFileSync(path.join(assetsDir, hashedCssName), css)
  fs.writeFileSync(path.join(publicDir, "style.css"), `@import url("./assets/${hashedCssName}");\n`)
  fs.copyFileSync(path.join(sharedAssetsDir, "star.svg"), path.join(publicDir, "star.svg"))
}

console.log(`Prepared stylesheet assets (${hashedCssName}) for homepage and content apps.`)
