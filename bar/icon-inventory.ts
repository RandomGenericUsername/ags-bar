/**
 * The bar's icon inventory: ONE derivation of the groups the MANIFEST binds.
 *
 * The authored `icon-consumer.yaml` is the source (doc 118 §4). This module
 * walks its slots and panel elements and answers two questions:
 *
 *   1. which corpus groups can the bar paint? (`deriveIconGroups`)
 *   2. where does each group sit? (`collectManifestUsages`; the install gate's
 *      `validateIcons` and the tests read the same walk)
 *
 * PURE: no `gi://`, no `ags`, no `node:`. `bar/validate-cli.ts` (plain node, no
 * desktop stack) imports this with its explicit `.ts` import.
 */

import type {
  ConsumerElement,
  ConsumerManifest,
} from "ags-platform/ports/consumer-manifest"
import type { IconSurface } from "ags-platform/ports/icon-source"
import type { LayoutState } from "./layout-table.ts"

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

/** One draw site the manifest proves. */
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

/**
 * One fully-populated reading snapshot; only presence matters here. Kept as
 * the shared test fixture the old table walk used.
 */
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

function elementUsages(
  out: IconUsage[],
  context: IconUsageContext,
  elements: readonly ConsumerElement[],
): void {
  for (const element of elements) {
    const binding = element as {
      readonly group?: unknown
      readonly surface?: unknown
    }
    if (typeof binding.group === "string" && typeof binding.surface === "string") {
      out.push({
        group: binding.group,
        surface: binding.surface as IconSurface,
        context,
      })
    }
    if (element.kind === "disclosure") elementUsages(out, context, element.elements)
  }
}

/**
 * Every group draw site the manifest proves, in manifest order: bar slots are
 * bar-band sites, panel elements are panel sites.
 */
export function collectManifestUsages(manifest: ConsumerManifest): IconUsage[] {
  const out: IconUsage[] = []
  for (const slot of manifest.slots) {
    out.push({ group: slot.group, surface: slot.surface, context: "bar" })
  }
  for (const panel of manifest.panels) {
    elementUsages(out, "panel", panel.elements)
  }
  return out
}

function fail(message: string): never {
  throw new Error(`icon inventory: ${message}`)
}

/**
 * Derive the install gate's icon-group set: every group the manifest binds,
 * with the artifact's full `bar_mappings.states` vocabulary. A bound group the
 * artifact does not declare is a hard failure.
 */
export function deriveIconGroups(
  manifest: ConsumerManifest,
  artifact: IconArtifact,
): DerivedIconGroup[] {
  const names = [...new Set(collectManifestUsages(manifest).map((usage) => usage.group))].sort()
  return names.map((name) => {
    const entry = artifactGroup(artifact, name)
    if (entry === null) fail(`the artifact does not declare group "${name}"`)
    return {
      name,
      states: Object.keys(stateTable(entry)).sort(),
    }
  })
}
