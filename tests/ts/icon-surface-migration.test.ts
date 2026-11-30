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
 * 4. THE SHARED CALL SITES NAME THEIR CONTAINER (BUG-001): the brightness
 *    slider paints on the dark-glass panel and the transport row threads the
 *    surface from the container it renders in.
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

// ---------------------------------------------------------------------------
// BUG-001: the two shared call sites resolve the surface of their CONTAINER.
// ---------------------------------------------------------------------------

/** The top-level arguments of the call whose `(` sits at `open`. */
function callArgs(text: string, open: number): string[] {
  const args: string[] = []
  let depth = 0
  let start = open + 1
  let quote: string | null = null
  for (let i = open; i < text.length; i++) {
    const ch = text[i]
    if (quote !== null) {
      if (ch === "\\") i++
      else if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'" || ch === "`") {
      quote = ch
    } else if (ch === "(" || ch === "[" || ch === "{") {
      depth++
    } else if (ch === ")" || ch === "]" || ch === "}") {
      depth--
      if (depth === 0) {
        args.push(text.slice(start, i))
        return args
      }
    } else if (ch === "," && depth === 1) {
      args.push(text.slice(start, i))
      start = i + 1
    }
  }
  throw new Error("unbalanced call in source under test")
}

test("the brightness slider declares the dark-glass surface of its container", () => {
  const text = readFileSync(join(AGS, "components", "sliders", "BrightnessSlider.tsx"), "utf8")
  // The slider is mounted only by the settings panel (`.settings-surface`,
  // alpha(@surface,.94)); its leading glyph must name that surface, not the
  // group's `wallpaper` default.
  assert.match(text, /resolveVariant\("brightness", PANEL_ICON_SURFACE, "default"\)/)
  assert.doesNotMatch(text, /BAR_ICON_SURFACE/)
})

test("the media transport row resolves its glyphs on the container surface", () => {
  const text = readFileSync(join(AGS, "audio", "ui", "controls.tsx"), "utf8")
  // The surface is THREADED from the container, not hardcoded: the row derives
  // it from its `surface` prop (panel/tray -> dark-glass, strip -> wallpaper).
  assert.match(text, /const glyphSurface = transportIconSurface\(surface\)/)
  const groups = new Set<string>()
  for (const match of text.matchAll(/\bicon\("(media-[a-z-]+)"/g)) {
    const open = (match.index ?? 0) + "icon".length
    const args = callArgs(text, open)
    assert.equal(
      args.length,
      3,
      `icon("${match[1]}") must name the surface it paints on, not inherit the helper default`,
    )
    assert.equal(args[2].trim(), "glyphSurface", `icon("${match[1]}") uses the container surface`)
    groups.add(match[1])
  }
  assert.deepEqual(
    [...groups].sort(),
    ["media-controls", "media-transport", "media-transport-panel"],
    "every media transport group is covered",
  )
})

test("the fixed call sites resolve once the corpus serves both surfaces", () => {
  // The committed artifact is the pinned `ags-platform v1.4.0` manifest (AD-37),
  // which still declares one surface for these groups; `dotfiles-assets v1.2.0`
  // widens them (REQ-151). Project that declaration onto the committed manifest
  // so the bar's ADDRESS is pinned elsewhere from which fallback ships.
  const widened = structuredClone(manifest) as Record<string, Record<string, unknown>>
  for (const name of ["brightness", "media-controls", "media-transport", "media-transport-panel"]) {
    assert.ok(widened[name] !== undefined, `${name} is a manifest group`)
    widened[name] = { ...widened[name], serves: ["wallpaper", "dark-glass"] }
  }
  const provider = createManifestIconProvider(widened, { dir: "/icons", exists: () => true })

  const cases: Array<[string, IconSurface, string, string]> = [
    // The brightness slider paints on the dark-glass settings panel.
    ["brightness", PANEL_ICON_SURFACE, "default", "brightness@dark-glass.svg"],
    // The bar strip paints on the wallpaper band.
    ["media-controls", BAR_ICON_SURFACE, "shuffle", "media-controls-shuffle@wallpaper.svg"],
    ["media-transport", BAR_ICON_SURFACE, "previous", "media-transport-previous@wallpaper.svg"],
    ["media-transport-panel", BAR_ICON_SURFACE, "play", "media-transport-panel-play@wallpaper.svg"],
    // The panel page and the tray dropdown stay on the glass surface.
    ["media-controls", PANEL_ICON_SURFACE, "repeat", "media-controls-repeat@dark-glass.svg"],
    ["media-transport", PANEL_ICON_SURFACE, "next", "media-transport-next@dark-glass.svg"],
    ["media-transport-panel", PANEL_ICON_SURFACE, "play", "media-transport-panel-play@dark-glass.svg"],
  ]
  for (const [group, surface, variant, artifact] of cases) {
    const source = provider.resolve(group, surface, variant)
    assert.equal(source?.kind, "file", `${group}/${variant} on ${surface} must resolve`)
    if (source?.kind !== "file") continue
    assert.equal(source.path, `/icons/${artifact}`, `${group}/${variant} on ${surface}`)
  }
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
