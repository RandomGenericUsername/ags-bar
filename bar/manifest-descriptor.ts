/**
 * The descriptor emitted FROM the consumer manifest (doc 118 §5).
 *
 * `bar-layout.json` is no longer a parallel description of the bar: the bar
 * entries resolve their icon address through `icon-consumer.yaml`'s slots, and
 * the panel inventory is the manifest's panels projected into the shared
 * desktop-kit shape. The live values come from the registered state/value/
 * condition functions (`bar/consumer-registry.ts`); the manifest never carries
 * a value.
 *
 * PURE: the platform descriptor types + the manifest model only. The bar's
 * `bar/descriptor.ts` adds GLib/AGS and the atomic write.
 *
 * PHASE-1 FIDELITY: the manifest's standard element catalog cannot express a
 * panel header slot, a per-panel width or a bespoke section shell. The
 * descriptor therefore keeps the panel inventory (id, trigger, parent,
 * visibility, elements) and the app-owned presentation chrome
 * (`PANEL_CHROME`: family/role/class/width), while headers/footers-as-rows
 * arrive from the manifest's own elements. The live panels still render from
 * their components until phase 2 moves them onto this same manifest.
 */

import type {
  DesktopBarDescriptor,
  DesktopBarItem,
  DesktopCondition,
  DesktopPanelDefinition,
  DesktopPanelElement,
  DesktopPanelRow,
  DesktopState,
} from "ags-platform/kit/desktop/descriptor"
import type {
  ConsumerElement,
  ConsumerManifest,
  ConsumerPanel,
} from "ags-platform/ports/consumer-manifest"
import type { IconSurface } from "ags-platform/ports/icon-source"
import {
  APP_CONTENT_IDS,
  BAR_LAYOUT_TABLE,
  PANEL_ICON_SIZE,
  SETTINGS_PANEL_ID,
  type BarLayoutRow,
  type LayoutState,
} from "./layout-table.ts"
import { CONDITION_FNS } from "./consumer-registry.ts"
import {
  elementValue,
  flattenElements,
  manifestPanel,
  resolveElementBinding,
  resolveSlot,
  type ResolvedSlot,
} from "./consumer-model.ts"
import { networkSlotId } from "../lib/network-icon.ts"
import { manifestOnlyTriggerSlots } from "./manifest-panels.ts"

/** The descriptor schema version this module emits. */
export const DESCRIPTOR_VERSION = 1

/** The media strip's slot order (app tile, then the transport glyphs). */
export const MEDIA_STRIP_SLOTS = [
  "bar-media",
  "bar-media-shuffle",
  "bar-media-previous",
  "bar-media-play",
  "bar-media-next",
  "bar-media-repeat",
] as const

/** One glyph inside the bar's now-playing strip (the live media widget). */
export interface BarMediaSlot {
  readonly slot: string
  readonly group: string
  readonly surface: IconSurface
  readonly stateKey: string
}

/** One bar entry in the emitted descriptor (the workbench contract). */
export type BarDescriptorEntry =
  | {
    readonly kind: "workspaces"
    readonly count: number
    readonly active: number
    readonly inert: true
  }
  | { readonly kind: "clock"; readonly text: string; readonly date: string; readonly inert: true }
  | {
    readonly kind: "media"
    readonly slot: string
    /** The glyphs the strip draws (app tile + transport), in draw order. */
    readonly slots: readonly BarMediaSlot[]
    readonly inert: true
  }
  | { readonly kind: "tray"; readonly slot: string; readonly inert: true }
  | { readonly kind: "recording"; readonly slot: string; readonly inert: true }
  | {
    readonly kind: "icon"
    readonly slot: string
    readonly group: string
    readonly surface: IconSurface
    readonly stateKey: string
    readonly iconSize: number
  }
  | {
    readonly kind: "audio"
    readonly slot: string
    readonly group: string
    readonly surface: IconSurface
    readonly stateKey: string
  }
  | {
    readonly kind: "panel-opener"
    readonly slot: string
    readonly target: string
    readonly group: string
    readonly surface: IconSurface
    readonly stateKey: string
  }

/** One settings-panel row in the emitted descriptor. */
export interface PanelRowDescriptor {
  readonly kind: "row"
  readonly slot: string
  readonly group: string
  readonly surface: IconSurface
  readonly stateKey: string
  readonly iconSize: number
  readonly label: string
  readonly sub: string
}

/** The whole emitted artifact. */
export interface BarLayoutDescriptor {
  readonly version: typeof DESCRIPTOR_VERSION
  readonly bar: readonly BarDescriptorEntry[]
  readonly panel: {
    readonly id: string
    readonly rows: readonly PanelRowDescriptor[]
  }
  /** The manifest's panel inventory, projected into the kit's shape. */
  readonly panels: readonly DesktopPanelDefinition[]
  /** The declarative state the panels' conditions resolve against. */
  readonly state: DesktopState
}

/**
 * App-owned presentation chrome, keyed by manifest panel id. This is the
 * family/role/size metadata the standard element catalog cannot carry (doc 118
 * §4.2); it is NOT a second panel list — ids, triggers, parents, visibility and
 * elements all come from the manifest.
 */
export interface PanelChrome {
  readonly family: DesktopPanelDefinition["family"]
  readonly role: DesktopPanelDefinition["role"]
  readonly class?: string
  readonly width?: number
  readonly keyboard?: boolean
  readonly scroll?: boolean
}

/**
 * The chrome a manifest-only panel gets when it declares no app chrome. The
 * standard element catalog carries no family/role/size, so a bench-authored
 * panel uses the neutral settings-popover shell rather than failing to render.
 */
export const DEFAULT_PANEL_CHROME: PanelChrome = Object.freeze({
  family: "settings",
  role: "popover",
  class: "manifest-panel",
  width: 340,
  scroll: true,
})

const PANEL_CHROME: Readonly<Record<string, PanelChrome>> = Object.freeze({
  "panel-settings": { family: "settings", role: "main", class: "settings-surface", width: 312 },
  "panel-settings-wifi": {
    family: "settings",
    role: "page",
    class: "settings-surface",
    width: 312,
    keyboard: true,
  },
  "panel-settings-bluetooth": {
    family: "settings",
    role: "page",
    class: "settings-surface",
    width: 312,
  },
  "panel-wifi-popup": {
    family: "wifi",
    role: "popover",
    class: "wifi-panel",
    width: 352,
    scroll: true,
    keyboard: true,
  },
  "panel-bluetooth-popup": {
    family: "bluetooth",
    role: "popover",
    class: "bt-panel",
    width: 352,
    scroll: true,
  },
  "panel-battery-popup": { family: "battery", role: "popover", width: 312 },
  "panel-audio": {
    family: "audio",
    role: "popover",
    class: "audio-panel",
    width: 352,
    scroll: true,
  },
  "panel-tray": { family: "tray", role: "popover", class: "audio-tray", width: 300 },
  "panel-audio-settings": {
    family: "audio",
    role: "popover",
    class: "audio-settings",
    width: 280,
  },
  "panel-wifi-speedtest": {
    family: "wifi",
    role: "popover",
    class: "wifi-panel",
    width: 280,
  },
})

/** The declarative condition a registered condition name resolves to. */
function namedCondition(name: string): DesktopCondition {
  return { kind: "equals", key: name, value: true }
}

/** The `visibleWhen` condition for an element's named condition. */
function elementCondition(element: ConsumerElement): DesktopCondition | undefined {
  const condition = (element as { readonly condition?: string }).condition
  return condition === undefined ? undefined : namedCondition(condition)
}

/** Whether the bar draws the row for this reading (live presence rules). */
function rowPresent(row: BarLayoutRow, state: LayoutState): boolean {
  return row.present === undefined ? true : row.present(state)
}

/** The manifest slot a bar row resolves through (the network row is dynamic). */
function rowSlotId(row: BarLayoutRow, state: LayoutState): string | undefined {
  if (row.id === "network") return networkSlotId(state.network)
  return row.slot
}

function mediaStripSlots(manifest: ConsumerManifest, state: LayoutState): readonly BarMediaSlot[] {
  return MEDIA_STRIP_SLOTS.map((id): BarMediaSlot => {
    const slot: ResolvedSlot = resolveSlot(manifest, id, state)
    return {
      slot: slot.id,
      group: slot.group,
      surface: slot.surface,
      stateKey: slot.stateKey,
    }
  })
}

function describeRow(
  row: BarLayoutRow,
  manifest: ConsumerManifest,
  state: LayoutState,
): BarDescriptorEntry | null {
  if (!rowPresent(row, state)) return null

  switch (row.kind) {
    case "workspaces":
      return {
        kind: "workspaces",
        count: state.workspaces.count,
        active: state.workspaces.active,
        inert: true,
      }
    case "clock":
      return {
        kind: "clock",
        text: row.text?.(state) ?? "",
        date: state.date,
        inert: true,
      }
    case "media":
      return {
        kind: "media",
        slot: MEDIA_STRIP_SLOTS[0],
        slots: mediaStripSlots(manifest, state),
        inert: true,
      }
    case "tray":
    case "recording":
      return { kind: row.kind, slot: row.slot ?? "", inert: true }
    case "audio": {
      const slot = resolveSlot(manifest, row.slot ?? "bar-audio", state)
      return {
        kind: "audio",
        slot: slot.id,
        group: slot.group,
        surface: slot.surface,
        stateKey: slot.stateKey,
      }
    }
    case "panel-opener": {
      const slot = resolveSlot(manifest, row.slot ?? "", state)
      return {
        kind: "panel-opener",
        slot: slot.id,
        target: row.target ?? "",
        group: slot.group,
        surface: slot.surface,
        stateKey: slot.stateKey,
      }
    }
    case "icon": {
      const id = rowSlotId(row, state)
      if (id === undefined) return null
      const slot = resolveSlot(manifest, id, state)
      return {
        kind: "icon",
        slot: slot.id,
        group: slot.group,
        surface: slot.surface,
        stateKey: slot.stateKey,
        iconSize: slot.size,
      }
    }
  }
}

/** The bar section in render order, with conditionals resolved. */
export function buildBarDescriptor(
  state: LayoutState,
  manifest: ConsumerManifest,
): BarDescriptorEntry[] {
  const entries: BarDescriptorEntry[] = []
  for (const row of BAR_LAYOUT_TABLE) {
    const entry = describeRow(row, manifest, state)
    if (entry !== null) entries.push(entry)
  }
  // A manifest-only trigger slot has no placement row; the host renders it at
  // the end of the bar. The descriptor carries it too, so the workbench sees
  // the same item the bar draws.
  for (const slot of manifestOnlyTriggerSlots(manifest)) {
    const resolved = resolveSlot(manifest, slot.id, state)
    entries.push({
      kind: "icon",
      slot: resolved.id,
      group: resolved.group,
      surface: resolved.surface,
      stateKey: resolved.stateKey,
      iconSize: resolved.size,
    })
  }
  return entries
}

/** The settings panel's icon-bearing rows (`row`/`slider` elements). */
function settingsRows(
  manifest: ConsumerManifest,
  state: LayoutState,
): readonly { element: ConsumerElement; binding: ResolvedSlot }[] {
  const panel = manifestPanel(manifest, "panel-settings")
  const rows: { element: ConsumerElement; binding: ResolvedSlot }[] = []
  for (const element of flattenElements(panel.elements)) {
    if (element.kind !== "row" && element.kind !== "slider" && element.kind !== "button") {
      continue
    }
    const resolved = resolveElementBinding(manifest, element, state)
    if (resolved === undefined || resolved.group === undefined || resolved.surface === undefined) {
      continue
    }
    const stateKey = resolved.stateKey ?? ""
    rows.push({
      element,
      binding: {
        id: element.id,
        group: resolved.group,
        surface: resolved.surface,
        stateKey,
        size: (element as { readonly size?: number }).size ?? PANEL_ICON_SIZE,
      },
    })
  }
  return rows
}

/** The settings panel in its manifest order. */
export function buildPanelDescriptor(
  state: LayoutState,
  manifest: ConsumerManifest,
): BarLayoutDescriptor["panel"] {
  return {
    id: SETTINGS_PANEL_ID,
    rows: settingsRows(manifest, state).map(({ element, binding }): PanelRowDescriptor => {
      const value = elementValue(element, state)
      return {
        kind: "row",
        slot: binding.id,
        group: binding.group,
        surface: binding.surface,
        stateKey: binding.stateKey,
        iconSize: PANEL_ICON_SIZE,
        label: (element as { readonly text?: string }).text ?? element.id,
        sub: value === undefined ? "" : String(value),
      }
    }),
  }
}

/** The kit row for one settings manifest element. */
function settingsKitRow(
  element: ConsumerElement,
  binding: ResolvedSlot,
  state: LayoutState,
): DesktopPanelRow {
  const value = elementValue(element, state)
  return {
    kind: "row",
    id: `connectivity-${element.id}`,
    group: binding.group,
    surface: binding.surface,
    stateKey: binding.stateKey,
    title: (element as { readonly text?: string }).text ?? element.id,
    ...(value === undefined || String(value) === "" ? {} : { subtitle: String(value) }),
    iconSize: PANEL_ICON_SIZE,
    chevron: true,
  }
}

/** The settings rows as the kit's connectivity rows. */
export function buildPanelRows(
  state: LayoutState,
  manifest: ConsumerManifest,
): DesktopPanelRow[] {
  return settingsRows(manifest, state).map(({ element, binding }) =>
    settingsKitRow(element, binding, state),
  )
}

/** Project one manifest element into the kit's element union. */
function projectElement(
  element: ConsumerElement,
  manifest: ConsumerManifest,
  state: LayoutState,
): DesktopPanelElement | null {
  const visibleWhen = elementCondition(element)
  const binding = resolveElementBinding(manifest, element, state)
  const slot = (): { group: string; surface: IconSurface; stateKey: string } | undefined =>
    binding === undefined ||
    binding.group === undefined ||
    binding.surface === undefined ||
    binding.stateKey === undefined
      ? undefined
      : { group: binding.group, surface: binding.surface, stateKey: binding.stateKey }
  const value = elementValue(element, state)
  const label = (element as { readonly text?: string }).text

  switch (element.kind) {
    case "row": {
      const address = slot()
      if (address === undefined) return null
      return {
        kind: "row",
        id: element.id,
        ...address,
        title: label ?? element.id,
        ...(value === undefined || String(value) === "" ? {} : { subtitle: String(value) }),
        iconSize: (element as { readonly size?: number }).size ?? PANEL_ICON_SIZE,
        chevron: false,
        ...(visibleWhen === undefined ? {} : { visibleWhen }),
      }
    }
    case "slider": {
      const address = slot()
      if (address === undefined) return null
      return {
        kind: "slider",
        id: element.id,
        ...address,
        ...(label === undefined ? {} : { label }),
        value: typeof value === "number" ? value : 0,
        min: 0,
        max: 100,
        step: 1,
        ...(element.size === undefined ? {} : { iconSize: element.size }),
        ...(visibleWhen === undefined ? {} : { visibleWhen }),
      }
    }
    case "switch":
      return {
        kind: "switch",
        id: element.id,
        label: label ?? element.id,
        value: value === true,
        ...(binding === undefined
          ? {}
          : {
              slot: {
                group: binding.group ?? "",
                surface: binding.surface ?? "dark-glass",
                stateKey: binding.stateKey ?? "",
              },
            }),
        ...(visibleWhen === undefined ? {} : { visibleWhen }),
      }
    case "button": {
      const address = slot()
      return {
        kind: "button",
        id: element.id,
        label: label ?? element.id,
        style: "ghost",
        ...(address === undefined ? {} : { slot: address }),
        ...(visibleWhen === undefined ? {} : { visibleWhen }),
      }
    }
    case "section-header":
      return { kind: "section-header", id: element.id, title: element.text }
    case "hero":
      return {
        kind: "hero",
        id: element.id,
        primary: value === undefined ? "" : String(value),
      }
    case "segmented":
      return {
        kind: "segmented",
        id: element.id,
        variant: "chip",
        ...(label === undefined ? {} : { label }),
        options: element.options.map((option) => ({
          id: option.id,
          label: option.text,
          active: option.id === String(value ?? ""),
        })),
      }
    case "empty": {
      const address = slot()
      return {
        kind: "empty",
        id: element.id,
        title: label ?? element.id,
        ...(address === undefined ? {} : { slot: address }),
        ...(visibleWhen === undefined ? {} : { visibleWhen }),
      }
    }
    case "footer-row": {
      const address = slot()
      if (address === undefined) return null
      return {
        kind: "footer-row",
        id: element.id,
        ...address,
        title: label ?? element.id,
        ...(visibleWhen === undefined ? {} : { visibleWhen }),
      }
    }
    case "disclosure":
      return {
        kind: "disclosure",
        id: element.id,
        title: label ?? element.id,
        expanded: false,
        elements: projectElements(element.elements, manifest, state),
        ...(visibleWhen === undefined ? {} : { visibleWhen }),
      }
    case "icon":
    case "icon-toggle":
      // The bar's panels use rows/sliders/footers for glyphs; a bare icon row
      // is not part of the kit's panel element union. The manifest may still
      // declare one for a future surface — it simply projects nothing.
      return null
    case "component":
      // Bespoke app UI (transport, device lists, power-mode rail): declared in
      // the manifest, rendered by the app component, not the standard catalog.
      return null
  }
}

function projectElements(
  elements: readonly ConsumerElement[],
  manifest: ConsumerManifest,
  state: LayoutState,
): readonly DesktopPanelElement[] {
  const projected: DesktopPanelElement[] = []
  for (const element of elements) {
    const value = projectElement(element, manifest, state)
    if (value !== null) projected.push(value)
  }
  return projected
}

/** Project one manifest panel into the kit's panel definition. */
export function panelDefinition(
  panel: ConsumerPanel,
  manifest: ConsumerManifest,
  state: LayoutState,
): DesktopPanelDefinition {
  // A manifest-only panel has no hand-authored chrome; the neutral default is
  // itself presentation policy, but it lives here beside the other families so
  // the host never refuses to render a valid manifest panel.
  const chrome = PANEL_CHROME[panel.id] ?? DEFAULT_PANEL_CHROME
  return {
    id: panel.id,
    title: panel.label,
    family: chrome.family,
    role: chrome.role,
    ...(chrome.class === undefined ? {} : { class: chrome.class }),
    ...(chrome.width === undefined ? {} : { width: chrome.width }),
    ...(chrome.keyboard === undefined ? {} : { keyboard: chrome.keyboard }),
    ...(chrome.scroll === undefined ? {} : { scroll: chrome.scroll }),
    ...(panel.parent === undefined ? {} : { parent: panel.parent }),
    trigger: { nodeId: panel.trigger.slot, openStateKey: panel.trigger.open },
    ...(panel.visibleWhen === undefined
      ? {}
      : { visibleWhen: namedCondition(panel.visibleWhen) }),
    sections: [
      {
        id: `${panel.id}-body`,
        kind: "plain",
        elements: projectElements(panel.elements, manifest, state),
      },
    ],
  }
}

/** Every manifest panel, in manifest order. */
export function buildPanelInventory(
  state: LayoutState,
  manifest: ConsumerManifest,
): readonly DesktopPanelDefinition[] {
  return manifest.panels.map((panel) => panelDefinition(panel, manifest, state))
}

/**
 * The declarative state the panel conditions resolve against: the legacy
 * values the kit reads plus EVERY registered condition, by name, so a
 * manifest `visibleWhen`/`condition` resolves against the same snapshot.
 */
export function descriptorState(
  state: LayoutState,
  hostOpen: Readonly<Record<string, boolean>> = {},
): DesktopState {
  const conditions: Record<string, boolean> = {}
  for (const name of Object.keys(CONDITION_FNS)) {
    conditions[name] = CONDITION_FNS[name]!(state)
  }
  return {
    ...legacyState(state),
    ...conditions,
    // The generic host's manifest-only open flags (REQ-156) are data too, so
    // the workbench resolves the same trigger conditions the bar does.
    ...hostOpen,
  }
}

/** The kit's historical state keys (kept for the bench's existing conditions). */
function legacyState(state: LayoutState): DesktopState {
  return {
    settingsOpen: state.panels.settingsOpen,
    wifiOpen: state.panels.wifiOpen,
    bluetoothOpen: state.panels.bluetoothOpen,
    batteryOpen: state.panels.batteryOpen,
    audioOpen: state.panels.audioOpen,
    trayOpen: state.panels.trayOpen,
    audioSettingsOpen: state.panels.audioSettingsOpen,
    wifiSpeedtestOpen: state.panels.wifiSpeedtestOpen,
    activeView: state.settingsView,
    wifiEnabled: state.panel.wifi.enabled,
    bluetoothPowered: state.panel.bluetooth.powered,
    batteryPresent: state.battery.isPresent,
    powerVariantCount: state.power.variants.length,
  }
}

/** The whole versioned descriptor for the current readings. */
export function buildManifestDescriptor(
  state: LayoutState,
  manifest: ConsumerManifest,
  hostOpen: Readonly<Record<string, boolean>> = {},
): BarLayoutDescriptor {
  return {
    version: DESCRIPTOR_VERSION,
    bar: buildBarDescriptor(state, manifest),
    panel: buildPanelDescriptor(state, manifest),
    panels: buildPanelInventory(state, manifest),
    state: descriptorState(state, hostOpen),
  }
}

/** One kit bar item from a table row (null for app-content rows). */
function kitItem(
  row: BarLayoutRow,
  state: LayoutState,
  manifest: ConsumerManifest,
): DesktopBarItem | null {
  if (APP_CONTENT_IDS.has(row.id) || !rowPresent(row, state)) return null

  switch (row.kind) {
    case "workspaces":
      return {
        kind: "workspaces",
        id: row.id,
        count: state.workspaces.count,
        active: state.workspaces.active,
      }
    case "clock":
      return {
        kind: "clock",
        id: row.id,
        date: state.date,
        time: row.text?.(state) ?? state.clock,
      }
    case "media":
    case "tray":
    case "recording":
      return null
    case "audio": {
      const slot = resolveSlot(manifest, row.slot ?? "bar-audio", state)
      return {
        kind: "audio",
        id: row.id,
        group: slot.group,
        surface: slot.surface,
        stateKey: slot.stateKey,
        value: Math.round(Math.max(0, Math.min(1, state.audio.indicators.output.level)) * 100),
        muted: state.audio.indicators.output.muted,
      }
    }
    case "panel-opener": {
      const slot = resolveSlot(manifest, row.slot ?? "", state)
      return {
        kind: "panel-opener",
        id: row.id,
        group: slot.group,
        surface: slot.surface,
        stateKey: slot.stateKey,
      }
    }
    case "icon": {
      const id = rowSlotId(row, state)
      if (id === undefined) return null
      const slot = resolveSlot(manifest, id, state)
      return {
        kind: "icon",
        id: row.id,
        group: slot.group,
        surface: slot.surface,
        stateKey: slot.stateKey,
        iconSize: slot.size,
      }
    }
  }
}

/** The kit descriptor for the current readings (the duplication proof). */
export function buildKitDescriptor(
  state: LayoutState,
  manifest: ConsumerManifest,
  hostOpen: Readonly<Record<string, boolean>> = {},
): DesktopBarDescriptor {
  const sections: Record<"start" | "center" | "end", DesktopBarItem[]> = {
    start: [],
    center: [],
    end: [],
  }
  for (const row of BAR_LAYOUT_TABLE) {
    const item = kitItem(row, state, manifest)
    if (item !== null) sections[row.section].push(item)
  }
  for (const slot of manifestOnlyTriggerSlots(manifest)) {
    const resolved = resolveSlot(manifest, slot.id, state)
    sections.end.push({
      kind: "icon",
      id: resolved.id,
      group: resolved.group,
      surface: resolved.surface,
      stateKey: resolved.stateKey,
      iconSize: resolved.size,
    })
  }

  return {
    schemaVersion: 1,
    sections,
    panel: {
      id: SETTINGS_PANEL_ID,
      title: "Connectivity",
      rows: buildPanelRows(state, manifest),
    },
    panels: buildPanelInventory(state, manifest),
    state: descriptorState(state, hostOpen),
  }
}
