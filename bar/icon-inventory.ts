/**
 * The bar's icon inventory: ONE derivation of the groups the code draws, used
 * by `scripts/gen-bar-manifest.mjs` for both generated artifacts (REQ-154).
 *
 * This module is PURE (no `gi://`, no `ags`, no `node:`): it walks the SAME
 * layout/panel tables the bar renders from, plus the capability declarations,
 * and answers two questions:
 *
 *   1. which corpus groups can the bar paint? (`deriveIconGroups`)
 *   2. which group is painted where, and which slot opens a panel?
 *      (`deriveConsumerDeclaration`)
 *
 * The bundled `icons.json` supplies the state vocabulary
 * (`bar_mappings.states`) and the served surfaces (`serves`/`surface`); the
 * code's own draw sites supply the group set. A group the code draws but the
 * artifact does not declare is a generation failure, not a silent omission.
 *
 * The probe state is a fully-populated `LayoutState`: group PRESENCE does not
 * depend on a live reading, so one probe covers every table row. State keys
 * themselves come from the artifact vocabulary, which is exactly what the
 * validators need to pin at install time.
 */

import {
  PANEL_LAYOUT_TABLE,
  PANEL_TABLE,
  buildBarDescriptor,
  buildPanelInventory,
  type LayoutState,
} from "./layout-table.ts"
import type { CapabilityDecl } from "./capabilities.ts"
import type { IconSurface } from "ags-platform/ports/icon-source"

/** One `icons.json` group entry, as much as this walk reads. */
export interface RawIconGroup {
  readonly surface?: IconSurface
  readonly serves?: readonly IconSurface[]
  readonly bar_mappings?: { readonly states?: Readonly<Record<string, string>> }
}

/** The parsed corpus artifact, keyed by group name (plus `schemaVersion`). */
export type IconArtifact = Readonly<Record<string, unknown>>

/** Where a glyph is painted: the bar band or a panel/popover. */
export type IconUsageContext = "bar" | "panel"

/** One draw site the table walk proves. */
export interface IconUsage {
  readonly group: string
  readonly surface: IconSurface
  readonly context: IconUsageContext
}

/** The generated manifest group row. */
export interface DerivedIconGroup {
  readonly name: string
  readonly states: readonly string[]
}

/** The generated consumer declaration (the platform `version: 1` shape). */
export interface DerivedConsumerDeclaration {
  readonly version: 1
  readonly id: "bar"
  readonly surfaces: readonly IconSurface[]
  readonly groups: readonly string[]
  readonly categories: ReadonlyArray<{
    readonly label: string
    readonly context: "bar" | "panel"
    readonly surface?: IconSurface
    readonly groups: readonly string[]
    readonly opens_from?: readonly string[]
  }>
}

/** One fully-populated reading snapshot; only presence matters here. */
export function probeLayoutState(): LayoutState {
  return {
    clock: "12:00",
    date: "2026-12-01",
    workspaces: { count: 5, active: 1 },
    media: {
      enabled: true,
      playing: 1,
      title: "Probe",
      artist: "Probe",
      shuffle: true,
      loop: "playlist",
    },
    tray: { count: 1 },
    recording: { active: true },
    battery: {
      percentage: 0.5,
      charging: false,
      isPresent: true,
      timeToFull: 0,
      timeToEmpty: 3600,
    },
    audio: {
      present: true,
      indicators: {
        output: { variant: "medium", level: 0.5, muted: false },
        mic: { variant: "mic-on", live: true },
      },
    },
    network: {
      wifi: { enabled: true, state: 100, strength: 80 },
      wired: null,
      connectivity: 3,
    },
    bluetooth: { powered: true },
    panel: {
      wifi: {
        enabled: true,
        phase: "idle",
        connected: true,
        ssid: "probe",
        strength: 80,
        ip: null,
        mac: null,
        nearby: 1,
      },
      bluetooth: {
        powered: true,
        connected: true,
        alias: null,
        name: "Probe",
        battery: 50,
        address: null,
        paired: 1,
        nearby: 1,
      },
      volume: { muted: false, level: 0.5 },
      brightness: 50,
    },
    panels: {
      settingsOpen: true,
      wifiOpen: false,
      bluetoothOpen: false,
      batteryOpen: false,
      audioOpen: true,
      trayOpen: false,
      audioSettingsOpen: false,
      wifiSpeedtestOpen: false,
    },
    settingsView: "main",
    power: { activeProfile: "Balanced", mode: "Balanced", variants: ["Balanced"] },
    speedtest: {
      runOnConnect: false,
      notifyOnTest: false,
      intervalMs: 0,
      lastDownMbps: null,
      lastUpMbps: null,
      latencyMs: null,
      lastRunAtMs: null,
    },
  }
}

/** The group entry for `name`, or null when it is not an object. */
export function artifactGroup(artifact: IconArtifact, name: string): RawIconGroup | null {
  const value = artifact[name]
  return value !== null && typeof value === "object" ? (value as RawIconGroup) : null
}

/** The surfaces a group serves: explicit `serves`, else its one `surface`. */
export function groupSurfaces(entry: RawIconGroup | null): readonly IconSurface[] {
  if (entry === null) return []
  if (entry.serves !== undefined && entry.serves.length > 0) return entry.serves
  return entry.surface === undefined ? [] : [entry.surface]
}

/** The state-key → variant table of a group (empty when it declares none). */
function stateTable(entry: RawIconGroup | null): Readonly<Record<string, string>> {
  const states = entry?.bar_mappings?.states
  return states === undefined ? {} : states
}

interface Slot {
  readonly group?: unknown
  readonly surface?: unknown
}

function pushSlot(
  out: IconUsage[],
  context: IconUsageContext,
  slot: unknown,
): void {
  if (slot === null || typeof slot !== "object") return
  const candidate = slot as Slot
  if (typeof candidate.group !== "string" || typeof candidate.surface !== "string") return
  out.push({ group: candidate.group, surface: candidate.surface as IconSurface, context })
}

function pushControl(
  out: IconUsage[],
  context: IconUsageContext,
  control: unknown,
): void {
  pushSlot(out, context, control)
  const nested = (control as { slot?: unknown } | null | undefined)?.slot
  pushSlot(out, context, nested)
}

function pushElement(
  out: IconUsage[],
  context: IconUsageContext,
  element: {
    readonly kind?: unknown
    readonly group?: unknown
    readonly surface?: unknown
    readonly elements?: readonly unknown[]
    readonly slot?: Slot
    readonly control?: Slot
    readonly controls?: readonly Slot[]
  },
): void {
  pushSlot(out, context, element)
  pushSlot(out, context, element.slot)
  pushControl(out, context, element.control)
  for (const control of element.controls ?? []) pushControl(out, context, control)
  if (element.kind === "disclosure") {
    for (const child of element.elements ?? []) {
      pushElement(out, context, child as typeof element)
    }
  }
}

/**
 * Every group draw site the tables prove, in table order.
 *
 * The bar capability `iconGroup`s are declared wallpaper draw sites; the bar
 * table rows (and the media strip's generated slots) add their own surface;
 * the panel table and the full panel inventory add the dark-glass sites.
 */
export function collectIconUsages(
  capabilities: readonly CapabilityDecl[],
  state: LayoutState = probeLayoutState(),
): IconUsage[] {
  const out: IconUsage[] = []

  // Capability-declared bar widgets paint on the bar band.
  for (const capability of capabilities) {
    if (capability.iconGroup !== undefined) {
      out.push({ group: capability.iconGroup, surface: "wallpaper", context: "bar" })
    }
  }

  // The bar rows; the media strip is inert in the wire shape but carries the
  // real glyph slots.
  for (const entry of buildBarDescriptor(state)) {
    if (entry.kind === "media") {
      for (const slot of entry.slots) {
        out.push({ group: slot.group, surface: slot.surface, context: "bar" })
      }
      continue
    }
    if ("group" in entry && "surface" in entry) {
      out.push({ group: entry.group, surface: entry.surface, context: "bar" })
    }
  }

  // The settings main-view rows are projected into the panel inventory, but
  // listing them here keeps the walk honest if the projection ever changes.
  for (const row of PANEL_LAYOUT_TABLE) {
    out.push({ group: row.group, surface: row.surface, context: "panel" })
  }

  // Every panel/popover: header slots/controls, section elements (disclosures
  // included) and footers.
  for (const panel of buildPanelInventory(state)) {
    pushSlot(out, "panel", panel.header?.slot)
    pushControl(out, "panel", panel.header?.control ?? null)
    for (const control of panel.header?.controls ?? []) pushControl(out, "panel", control)
    for (const section of panel.sections) {
      for (const element of section.elements) {
        pushElement(out, "panel", element as Parameters<typeof pushElement>[2])
      }
    }
    for (const element of panel.footer ?? []) {
      pushElement(out, "panel", element as Parameters<typeof pushElement>[2])
    }
  }

  return out
}

function fail(message: string): never {
  throw new Error(`icon inventory: ${message}`)
}

/**
 * Derive the manifest's `iconGroups`: every group the code draws, with the
 * artifact's full `bar_mappings.states` vocabulary. A drawn group the artifact
 * does not declare is a hard failure (the validator would otherwise have no
 * group to check at install time).
 */
export function deriveIconGroups(
  capabilities: readonly CapabilityDecl[],
  artifact: IconArtifact,
): DerivedIconGroup[] {
  const names = [...new Set(collectIconUsages(capabilities).map((usage) => usage.group))].sort()
  return names.map((name) => {
    const entry = artifactGroup(artifact, name)
    if (entry === null) fail(`the artifact does not declare group "${name}"`)
    return {
      name,
      states: Object.keys(stateTable(entry)).sort(),
    }
  })
}

/**
 * Derive the consumer declaration from the same walk.
 *
 * - `Bar` (context `bar` → wallpaper): every group the bar band paints.
 * - `Panels` (context `panel` → dark-glass): every group a panel slot paints,
 *   opened from the emitted bar slot ids.
 *
 * A group whose declared surfaces do not include its category's surface is a
 * hard failure here (the platform lint would reject it later; failing at
 * generation names the table row that drifted).
 */
export function deriveConsumerDeclaration(
  capabilities: readonly CapabilityDecl[],
  artifact: IconArtifact,
  state: LayoutState = probeLayoutState(),
): DerivedConsumerDeclaration {
  const usages = collectIconUsages(capabilities, state)

  const barGroups = [...new Set(
    usages
      .filter((usage) => usage.context === "bar" && usage.surface === "wallpaper")
      .map((usage) => usage.group),
  )].sort()
  const panelGroups = [...new Set(
    usages
      .filter((usage) => usage.context === "panel" && usage.surface === "dark-glass")
      .map((usage) => usage.group),
  )].sort()

  const check = (context: "bar" | "panel", surface: IconSurface, groups: readonly string[]): void => {
    for (const group of groups) {
      const served = groupSurfaces(artifactGroup(artifact, group))
      if (!served.includes(surface)) {
        fail(
          `group "${group}" is drawn by the ${context} category but serves [${served.join(", ")}], not "${surface}"`,
        )
      }
    }
  }
  check("bar", "wallpaper", barGroups)
  check("panel", "dark-glass", panelGroups)

  const opensFrom = [
    ...new Set(
      PANEL_TABLE.map((row) => row.trigger.nodeId).filter((id) => id.startsWith("bar-")),
    ),
  ]

  const groups = [...new Set([...barGroups, ...panelGroups])].sort()
  const surfaces: IconSurface[] = []
  if (barGroups.length > 0) surfaces.push("wallpaper")
  if (panelGroups.length > 0) surfaces.push("dark-glass")
  surfaces.sort()

  return {
    version: 1,
    id: "bar",
    surfaces,
    groups,
    categories: [
      { label: "Bar", context: "bar", groups: barGroups },
      { label: "Panels", context: "panel", opens_from: opensFrom, groups: panelGroups },
    ],
  }
}

/**
 * The TypeScript module text for `bar/bar-manifest.generated.ts`.
 * Deterministic: groups sorted, states sorted, two-space indent, trailing LF.
 */
export function renderIconGroupModule(groups: readonly DerivedIconGroup[]): string {
  const rows = groups
    .map((group) => {
      const states = group.states.map((state) => `      ${JSON.stringify(state)},`).join("\n")
      return states === ""
        ? `  { name: ${JSON.stringify(group.name)}, states: [] },`
        : `  {\n    name: ${JSON.stringify(group.name)},\n    states: [\n${states}\n    ],\n  },`
    })
    .join("\n")
  return [
    "// GENERATED FILE — do not edit by hand.",
    "//",
    "// Produced by `node scripts/gen-bar-manifest.mjs` (REQ-154). The generator",
    "// walks `bar/layout-table.ts` + `bar/capabilities.ts` and the bundled",
    "// `icons.json`; `node scripts/gen-bar-manifest.mjs --check` fails when this",
    "// file or `icon-consumers.yaml` drifts. Regenerate both together.",
    'import type { IconGroupDecl } from "./bar-manifest.ts"',
    "",
    "export const ICON_GROUPS: readonly IconGroupDecl[] = [",
    rows,
    "]",
    "",
  ].join("\n")
}

function yamlList(items: readonly string[], indent: string): string {
  return items.map((item) => `${indent}- ${JSON.stringify(item)}`).join("\n")
}

/**
 * The `icon-consumers.yaml` text for a derived declaration. Plain block YAML,
 * deterministic (the arrays are already sorted by the derivation).
 */
export function renderConsumerYaml(declaration: DerivedConsumerDeclaration): string {
  const lines: string[] = []
  lines.push("version: 1", `id: ${JSON.stringify(declaration.id)}`, "surfaces:")
  lines.push(yamlList(declaration.surfaces, "  "))
  lines.push("groups:")
  lines.push(yamlList(declaration.groups, "  "))
  lines.push("categories:")
  for (const category of declaration.categories) {
    lines.push(`  - label: ${JSON.stringify(category.label)}`)
    lines.push(`    context: ${category.context}`)
    if (category.surface !== undefined) lines.push(`    surface: ${category.surface}`)
    if (category.opens_from !== undefined) {
      lines.push("    opens_from:")
      lines.push(yamlList(category.opens_from, "      "))
    }
    lines.push("    groups:")
    lines.push(yamlList(category.groups, "      "))
  }
  lines.push("")
  return lines.join("\n")
}

