import assert from "node:assert/strict"
import { test } from "node:test"
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join, relative } from "node:path"
import { IconManifestError } from "ags-platform/ports/icon-manifest"
import {
  iconByStateKey,
  iconByVariant,
  resolveIconSource,
  type IconSurface,
} from "ags-platform/ports/icon-source"
import {
  BAR_ICON_SURFACE,
  PANEL_ICON_SURFACE,
  createManifestIconProvider,
} from "../../bar/icon-provider.ts"
import { BAR_MANIFEST } from "../../bar/bar-manifest.ts"

/**
 * The surface-aware migration (REQ-028; slice 7.1 of `add-icon-workbench`).
 *
 * Three claims, all against the REAL committed manifest:
 *
 * 1. THE ADDRESS IS (group, surface, key): every multi-surface group's row
 *    resolves to the mechanical `<stem>@<surface>.svg` name the runtime emits,
 *    and a single-surface group keeps its unprefixed name.
 * 2. THE SURFACE SELECTS THE DRAWING: `surface_styles[surface]` is honoured
 *    (bluetooth's wallpaper rune vs dark-glass badge) without touching
 *    `bar_mappings.states`.
 * 3. THE RETIRED CONVENTIONS ARE GONE: no `system-*` row in the manifest and no
 *    `system-` string surgery in the app sources.
 */

const HERE = dirname(fileURLToPath(import.meta.url))
const AGS = join(HERE, "..", "..")
const manifestSource = readFileSync(join(AGS, "icons.json"), "utf8")
const manifest = JSON.parse(manifestSource) as Record<string, unknown>

interface RawVariant {
  name: string
  output: string
  state?: string
  style?: string
  surface?: IconSurface
}

interface RawGroup {
  surface: IconSurface
  serves?: IconSurface[]
  styles?: string[]
  surface_styles?: Partial<Record<IconSurface, string>>
  variants: RawVariant[]
}

function rawGroup(name: string): RawGroup {
  const entry = manifest[name]
  assert.ok(entry !== null && typeof entry === "object", `${name} is a manifest group`)
  return entry as RawGroup
}

function servedSurfaces(entry: RawGroup): readonly IconSurface[] {
  return entry.serves && entry.serves.length > 0 ? entry.serves : [entry.surface]
}

/** Every group name in the artifact (the reserved `schemaVersion` key excluded). */
function groupNames(): string[] {
  return Object.keys(manifest).filter((name) => name !== "schemaVersion")
}

/** A provider over a stable prefix where every artifact exists. */
function providerWithArtifacts(present: boolean = true) {
  return createManifestIconProvider(manifest, {
    dir: "/icons",
    exists: () => present,
  })
}

test("the manifest is the schema_major 2 projection (23 groups)", () => {
  assert.equal(manifest.schemaVersion, 2)
  assert.equal(groupNames().length, 23)
})

test("a schema_major 1 manifest is rejected by name, not half-read", () => {
  // The retired shape: groups, no surface declarations, no version.
  const legacy = {
    volume: {
      variants: [{ name: "muted", output: "volume-muted.svg" }],
      bar_mappings: { states: { "volume-muted": "muted" } },
    },
  }
  assert.throws(
    () => createManifestIconProvider(legacy, { dir: "/icons", exists: () => true }),
    (error: unknown) =>
      error instanceof IconManifestError && /schemaVersion/.test(error.message),
  )
})

test("multi-surface groups resolve to <stem>@<surface>.svg on every served surface", () => {
  const provider = providerWithArtifacts()
  for (const name of groupNames()) {
    const entry = rawGroup(name)
    const surfaces = servedSurfaces(entry)
    if (surfaces.length <= 1) continue
    for (const row of entry.variants) {
      // A row that pins its own surface only renders there.
      const rowSurfaces = row.surface === undefined ? surfaces : [row.surface]
      for (const surface of rowSurfaces) {
        if (!surfaces.includes(surface)) continue
        const source = provider.resolve(name, surface, row.name)
        assert.ok(source, `${name}/${row.name} on ${surface} must resolve`)
        assert.equal(source.kind, "file")
        if (source.kind !== "file") continue
        const stem = row.output.replace(/\.svg$/i, "")
        const expected = stem.endsWith(`@${surface}`) ? `${stem}.svg` : `${stem}@${surface}.svg`
        assert.equal(
          source.path,
          `/icons/${expected}`,
          `${name}/${row.name} on ${surface} must be ${expected}`,
        )
      }
    }
  }
})

test("single-surface groups keep the unprefixed artifact name", () => {
  const provider = providerWithArtifacts()
  for (const name of groupNames()) {
    const entry = rawGroup(name)
    if (servedSurfaces(entry).length !== 1) continue
    for (const row of entry.variants) {
      const source = provider.resolve(name, entry.surface, row.name)
      assert.ok(source, `${name}/${row.name} must resolve on ${entry.surface}`)
      if (source?.kind !== "file") continue
      assert.equal(source.path, `/icons/${row.output}`, `${name}/${row.name} keeps its name`)
    }
  }
})

test("bluetooth draws the wallpaper rune and the dark-glass badge from ONE state table", () => {
  const provider = providerWithArtifacts()
  const entry = rawGroup("bluetooth")
  assert.deepEqual(entry.styles, ["rune", "badge"])
  assert.deepEqual(entry.surface_styles, { wallpaper: "rune", "dark-glass": "badge" })

  const bar = iconByStateKey("bluetooth", BAR_ICON_SURFACE, () => "bluetooth-on")
  const panel = iconByStateKey("bluetooth", PANEL_ICON_SURFACE, () => "bluetooth-on")
  assert.deepEqual(resolveIconSource(provider, bar, undefined), {
    kind: "file",
    path: "/icons/bluetooth-on@wallpaper.svg",
  })
  assert.deepEqual(resolveIconSource(provider, panel, undefined), {
    kind: "file",
    path: "/icons/bluetooth-on-badge@dark-glass.svg",
  })
})

test("a missing artifact blanks instead of handing out a path", () => {
  const provider = providerWithArtifacts(false)
  const ref = iconByVariant("btop", BAR_ICON_SURFACE, () => "btop")
  assert.equal(resolveIconSource(provider, ref, undefined), null)
})

test("the retired system-* rows are gone from the manifest", () => {
  for (const name of groupNames()) {
    for (const row of rawGroup(name).variants) {
      assert.ok(
        !row.name.startsWith("system-"),
        `${name}: variant ${row.name} is a retired system-* row`,
      )
      assert.ok(
        !row.output.startsWith("system-"),
        `${name}: output ${row.output} is a retired system-* artifact`,
      )
    }
  }
})

test("no app source builds an icon name with the retired system- convention", () => {
  const roots = ["bar", "components", "audio", "settings-panel", "services", "lib", "kit"]
  const offenders: string[] = []
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) {
        walk(path)
      } else if (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) {
        const text = readFileSync(path, "utf8")
        // The retired idiom is NAME SURGERY: `"system-" + variant()` or
        // `` `system-${variant}` ``. A bare "system-monitor" scoped-launch id
        // is not an icon name and must not be flagged.
        if (/(["'`])system-[^"'`]*\1\s*\+|system-\$\{/.test(text)) {
          offenders.push(relative(AGS, path))
        }
      }
    }
  }
  for (const root of roots) walk(join(AGS, root))
  assert.deepEqual(offenders, [], `retired system- name surgery: ${offenders.join(", ")}`)
})

test("every declared bar icon group exists and its state keys resolve on the bar surface", () => {
  const provider = providerWithArtifacts()
  for (const declaration of BAR_MANIFEST.iconGroups) {
    assert.ok(
      manifest[declaration.name] !== undefined,
      `${declaration.name} is a manifest group`,
    )
  }
  // The bar's own widgets: every state key they emit resolves on wallpaper.
  const keys: Array<[string, string]> = [
    ["volume", "volume-medium"],
    ["microphone", "microphone-mic-on"],
    ["battery", "discharging-50"],
    ["bluetooth", "bluetooth-on"],
    ["network", "wifi-high"],
    ["power-menu", "default"],
    ["settings", "default"],
  ]
  for (const [name, key] of keys) {
    const ref = iconByStateKey(name, BAR_ICON_SURFACE, () => key)
    assert.deepEqual(
      resolveIconSource(provider, ref, undefined)?.kind,
      "file",
      `${name}/${key} must resolve on the bar surface`,
    )
  }
})

test("the committed icons.json is the platform artifact the install gate verifies", () => {
  // AD-37: provisioning asserts byte equality with the pinned platform unit.
  // The platform checkout is the dev/CI shortcut (`node_modules/ags-platform`).
  const platformManifest = join(AGS, "node_modules", "ags-platform", "icons.json")
  if (!existsSync(platformManifest)) {
    assert.ok(true, "platform checkout absent: provisioning owns this equality on install")
    return
  }
  assert.equal(
    readFileSync(platformManifest, "utf8"),
    manifestSource,
    "icons.json must be byte-identical to the pinned ags-platform artifact",
  )
})
