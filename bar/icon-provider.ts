/**
 * The bar's icon provider, built from a consumer manifest (REQ-028, slice 7.1
 * of `add-icon-workbench`).
 *
 * `ags-platform`'s `registryProvider` binds ONE manifest at package build time
 * (`adapters/icon-registry.ts` imports its own `icons.json`). The platform also
 * exports the pure half of that binding — the schema_major gate
 * (`readIconManifest`), the group view (`readIconGroup`) and the resolution
 * chain (`explainIconSource`) — which is the seam for reading a manifest that is
 * produced at runtime instead of vendored into the package.
 *
 * This module is that binding for the bar: hand it parsed manifest data, the
 * artifact directory and an existence predicate, and it answers the platform's
 * `IconProvider` port. `explainIconSource` then runs the ONE chain over it, so
 * the bar's resolution rules are the platform's rules, not a copy:
 *
 *   key -> bar_mappings.states -> (state, surface_styles[surface] ?? styles[0])
 *       -> artifact name -> file
 *
 * PURE: no `gi://`, no `ags` — the artifact existence check is injected, so the
 * whole chain (including multi-surface names and the wrong-surface blank) is
 * unit-testable against the real manifest bytes on a stock runner.
 */

import {
  iconArtifactName,
  iconVariantServes,
  type IconGroup,
  type IconProvider,
  type IconSource,
  type IconSurface,
} from "ags-platform/ports/icon-source"
import { readIconGroup, readIconManifest } from "ags-platform/ports/icon-manifest"

/**
 * Where the bar's glyphs sit: a bare icon floating on the wallpaper
 * (`style.css` gives every bar widget a transparent plate). The runtime bakes
 * this surface's ink into the artifact, so the ref only declares the surface.
 */
export const BAR_ICON_SURFACE: IconSurface = "wallpaper"

/** Where the bar's popovers sit: the one glass surface (`alpha(@surface,.94)`). */
export const PANEL_ICON_SURFACE: IconSurface = "dark-glass"

/** The artifact directory plus the file check the provider resolves against. */
export interface ManifestIconProviderOptions {
  /** Directory holding the rendered SVGs (`.../current/icons`). */
  readonly dir: string
  /** Whether `path` exists. Injected so this module stays pure. */
  readonly exists: (path: string) => boolean
}

/** The raw `bar_mappings.states` table of a manifest group, or none. */
function readStateTable(entry: unknown): Record<string, string> | null {
  if (entry === null || typeof entry !== "object") return null
  const mappings = (entry as { bar_mappings?: unknown }).bar_mappings
  if (mappings === null || typeof mappings !== "object") return null
  const states = (mappings as { states?: unknown }).states
  if (states === null || typeof states !== "object" || Array.isArray(states)) {
    return null
  }
  const table: Record<string, string> = {}
  for (const [key, value] of Object.entries(states)) {
    if (typeof value === "string") table[key] = value
  }
  return table
}

/**
 * Build the `IconProvider` for a parsed consumer manifest.
 *
 * Every group is validated EAGERLY (`readIconGroup`), the same fail-fast rule
 * the platform registry applies: a group without a declared surface must throw
 * here, at load, and not half-way through a paint. `readIconManifest` applies
 * the version gate, so a `schema_major 1` artifact is rejected by name rather
 * than silently half-read.
 *
 * `resolve` answers a FILE only when the artifact exists; a missing render is
 * a blank (the widget draws nothing), never a broken image path.
 */
export function createManifestIconProvider(
  data: unknown,
  options: ManifestIconProviderOptions,
): IconProvider {
  const manifest = readIconManifest(data)

  const groups = new Map<string, IconGroup>()
  for (const [name, raw] of Object.entries(manifest.groups)) {
    groups.set(name, readIconGroup(raw, name))
  }

  const dir = options.dir.endsWith("/") ? options.dir.slice(0, -1) : options.dir

  return {
    barMappings: (group) => {
      const states = readStateTable(manifest.groups[group])
      return states === null ? null : { states }
    },
    group: (group) => groups.get(group) ?? null,
    resolve: (group, surface, variant) => {
      const groupData = groups.get(group)
      if (!groupData) return null
      const row = groupData.variants.find((entry) => entry.name === variant)
      if (!row) return null
      if (!iconVariantServes(groupData, row, surface)) return null
      const path = `${dir}/${iconArtifactName(groupData, row, surface)}`
      return options.exists(path) ? { kind: "file", path } : null
    },
  }
}

/**
 * The file path a variant resolves to on a surface, without touching the
 * filesystem — the naming half of `resolve`, for tests and the install gate.
 * `null` when the group/row does not exist or does not serve the surface.
 */
export function manifestArtifactName(
  data: unknown,
  group: string,
  surface: IconSurface,
  variant: string,
): string | null {
  const manifest = readIconManifest(data)
  const raw = manifest.groups[group]
  if (raw === undefined) return null
  const groupData = readIconGroup(raw, group)
  const row = groupData.variants.find((entry) => entry.name === variant)
  if (!row || !iconVariantServes(groupData, row, surface)) return null
  return iconArtifactName(groupData, row, surface)
}

/** Re-exported for callers that only need the tagged-union type. */
export type { IconSource }
