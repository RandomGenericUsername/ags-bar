#!/usr/bin/env node
// ---------------------------------------------------------------------------
// Generate (or check) the bar's two icon artifacts from ONE table walk.
//
//   node scripts/gen-bar-manifest.mjs          # write both files
//   node scripts/gen-bar-manifest.mjs --check  # fail when either drifts
//
// Outputs:
//   bar/bar-manifest.generated.ts  — the manifest's icon groups + state keys
//   icon-consumers.yaml            — the bar's consumer declaration (version 1)
//
// The derivation lives in `bar/icon-inventory.ts` (pure) so the test suite,
// the generator and `--check` all run the SAME walk. Inputs: the capability
// declarations, the layout/panel tables, and the bundled `icons.json`.
//
// WHY A SEPARATE `.mjs` RUNNER. The tables are `.ts`; Node's type stripping
// runs them directly, but app-style extensionless sibling imports need the same
// resolve hook the pure test suite uses. This registers that hook locally, then
// dynamically imports the modules so the hook is active first.
// ---------------------------------------------------------------------------

import { registerHooks } from "node:module"
import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join, relative, resolve } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const HAS_EXTENSION = /\.[cm]?[jt]sx?$/

registerHooks({
  resolve(specifier, context, nextResolve) {
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !HAS_EXTENSION.test(specifier)) {
      try {
        const result = nextResolve(`${specifier}.ts`, context)
        if (result.url.startsWith("file:")) {
          const path = fileURLToPath(result.url)
          if (existsSync(path)) return result
        }
      } catch {
        // fall through to the default resolver
      }
    }
    return nextResolve(specifier, context)
  },
})

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const load = (relativePath) => import(pathToFileURL(join(ROOT, relativePath)).href)

const { CAPABILITIES } = await load("bar/capabilities.ts")
const {
  deriveIconGroups,
  deriveConsumerDeclaration,
  renderIconGroupModule,
  renderConsumerYaml,
} = await load("bar/icon-inventory.ts")
const { validateIcons } = await load("bar/validate.ts")
const { readIconConsumerDeclaration } = await import("ags-platform/ports/icon-consumers")

const artifact = JSON.parse(readFileSync(join(ROOT, "icons.json"), "utf8"))

// The generator is also the first enforcement point: the artifact must declare
// every group/state the generated manifest expects, and the declaration must
// pass the platform shape reader.
const groups = deriveIconGroups(CAPABILITIES, artifact)
const declaration = deriveConsumerDeclaration(CAPABILITIES, artifact)

const manifestResult = validateIcons(artifact, groups)
if (!manifestResult.ok) {
  const errors = manifestResult.issues.filter((issue) => issue.severity === "error")
  console.error(`FAIL: icons.json does not satisfy the derived manifest:`)
  for (const issue of errors) console.error(`  ${issue.code}: ${issue.message}`)
  process.exit(1)
}
try {
  readIconConsumerDeclaration(declaration, "bar")
} catch (error) {
  console.error(`FAIL: derived consumer declaration is invalid: ${String(error)}`)
  process.exit(1)
}

const outputs = [
  { path: join(ROOT, "bar", "bar-manifest.generated.ts"), text: renderIconGroupModule(groups) },
  { path: join(ROOT, "icon-consumers.yaml"), text: renderConsumerYaml(declaration) },
]

const check = process.argv.includes("--check")
let drifted = false
for (const output of outputs) {
  const current = existsSync(output.path) ? readFileSync(output.path, "utf8") : ""
  if (check) {
    if (current !== output.text) {
      drifted = true
      console.error(`drift: ${relative(ROOT, output.path)} is stale; run node scripts/gen-bar-manifest.mjs`)
    }
  } else {
    writeFileSync(output.path, output.text)
    console.log(`wrote ${relative(ROOT, output.path)}`)
  }
}

if (check) {
  if (drifted) {
    console.error("FAIL: generated icon artifacts are stale")
    process.exit(1)
  }
  console.log(
    `ok: generated icon artifacts are current (${groups.length} groups, ${declaration.groups.length} declared)`,
  )
}
