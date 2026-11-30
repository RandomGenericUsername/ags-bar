/**
 * The bar's ONE layout table (REQ-029).
 *
 * Placement, the icon address of each widget and the workbench descriptor all
 * derive from the rows below. `bar/layout.default.ts` builds the render layout
 * from this table; `bar/descriptor.ts` builds the emitted JSON from the same
 * rows. Adding, removing or reordering a bar widget is a table edit — there is
 * no second list the descriptor could drift away from.
 *
 * The table is PURE: no GTK, no AGS, no JSX. The icon helpers it exports are
 * the platform's pure `IconRef` constructors, and every state-key function is a
 * pure reading → key mapping, so the whole table is unit-testable on a stock
 * runner and the widgets consume the same metadata they render from.
 *
 * The descriptor is versioned (`version: 1`) and is the "as-is now" view:
 * conditional widgets (media strip, tray, recording, audio, mic, battery) are
 * present only when the bar is actually showing them, and every state key is
 * the CURRENT one.
 */

import {
  iconByStateKey,
  iconByVariant,
  type IconRef,
  type IconSurface,
} from "ags-platform/ports/icon-source"
import type { BatteryReading } from "../domains/battery/read-model.ts"
import type { BarIndicatorState } from "../audio/presentation/bar-indicators.ts"
import {
  microphoneStateKey,
  volumeStateKey,
} from "../audio/presentation/bar-indicators.ts"
import type { NetworkReading } from "../lib/network-icon.ts"
import { networkIconState } from "../lib/network-icon.ts"
import { batteryStateKey } from "../components/battery/battery-icon.ts"
import { bluetoothStateKey } from "../lib/bluetooth-icon.ts"
import { wifiSignalIconKey } from "../lib/wifi-signal.ts"

export type BarSection = "start" | "center" | "end"

/** The descriptor schema version this table emits. */
export const DESCRIPTOR_VERSION = 1

/** The true size of a bar glyph when a row does not override it. */
export const DEFAULT_BAR_ICON_SIZE = 28

/** The panel's true row-glyph size (DESIGN §1). */
export const PANEL_ICON_SIZE = 20

/** The settings surface the settings slot opens. */
export const SETTINGS_PANEL_ID = "settings-panel"

/**
 * The live readings the descriptor resolves against. The bar's read models
 * (battery/network/bluetooth/audio), the clock, the tray, the recording state
 * and the settings-panel service accessors are collected into this plain
 * snapshot — no widget or GTK object crosses the seam.
 */
export interface LayoutState {
  readonly clock: string
  /** The clock's date line (`%Y-%m-%d`), placed by the kit's `Clock`. */
  readonly date: string
  /**
   * The workspace indicator's count/active pair. The rendered bar reads this
   * live; the descriptor carries the same numbers so the workbench can draw the
   * real indicator instead of a placeholder.
   */
  readonly workspaces: { readonly count: number; readonly active: number }
  readonly media: { readonly enabled: boolean; readonly playing: number }
  readonly tray: { readonly count: number }
  readonly recording: { readonly active: boolean }
  readonly battery: BatteryReading
  readonly audio: { readonly present: boolean; readonly indicators: BarIndicatorState }
  readonly network: NetworkReading
  readonly bluetooth: { readonly powered: boolean }
  readonly panel: PanelState
}

/** The current settings-panel readings the descriptor rows are built from. */
export interface PanelState {
  readonly wifi: {
    readonly enabled: boolean
    readonly phase: string
    readonly connected: boolean
    readonly ssid: string | null
    readonly strength: number
  }
  readonly bluetooth: {
    readonly powered: boolean
    readonly connected: boolean
    readonly alias: string | null
    readonly name: string | null
    readonly battery: number
  }
  readonly volume: { readonly muted: boolean; readonly level: number }
}

/** One bar entry in the emitted descriptor (the workbench contract). */
export type BarDescriptorEntry =
  | { readonly kind: "workspaces"; readonly inert: true }
  | { readonly kind: "clock"; readonly text: string; readonly inert: true }
  | { readonly kind: "media"; readonly slot: string; readonly inert: true }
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
}

/**
 * One row of the single table.
 *
 * `id` is the layout/registry id (the id `kit/layout.ts` places and
 * `bar/registry.ts` renders). `slot` is the stable descriptor/workbench id.
 * `stateKey` is the CURRENT icon state key; `present` is the widget's own
 * visibility rule; `text` carries the clock's current text.
 */
export interface BarLayoutRow {
  readonly id: string
  readonly section: BarSection
  readonly kind: BarDescriptorEntry["kind"]
  readonly slot?: string
  readonly iconGroup?: string
  readonly surface?: IconSurface
  readonly iconSize?: number
  readonly target?: string
  readonly stateKey?: (state: LayoutState) => string
  readonly present?: (state: LayoutState) => boolean
  readonly text?: (state: LayoutState) => string
}

/**
 * THE TABLE. Order is the real render order, section by section:
 *
 *   start  : workspaces
 *   center : clock
 *   end    : media-strip, tray, recording, audio-output, audio-mic, battery,
 *            bluetooth, network, btop, thunderbird, settings, power-menu
 *
 * This is the order `Bar.tsx` hardcoded before placement became data; the
 * media strip leads the end cluster (REQ-005) and the settings slot is the
 * panel opener.
 */
export const BAR_LAYOUT_TABLE: readonly BarLayoutRow[] = [
  {
    id: "workspaces",
    section: "start",
    kind: "workspaces",
  },
  {
    id: "clock",
    section: "center",
    kind: "clock",
    text: (state) => state.clock,
  },
  {
    id: "media-strip",
    section: "end",
    kind: "media",
    slot: "bar-media",
    present: (state) => state.media.enabled && state.media.playing > 0,
  },
  {
    id: "tray",
    section: "end",
    kind: "tray",
    slot: "bar-tray",
    present: (state) => state.tray.count > 0,
  },
  {
    id: "recording",
    section: "end",
    kind: "recording",
    slot: "bar-recording",
    present: (state) => state.recording.active,
  },
  {
    id: "audio-output",
    section: "end",
    kind: "audio",
    slot: "bar-audio",
    iconGroup: "volume",
    surface: "wallpaper",
    present: (state) => state.audio.present,
    stateKey: (state) =>
      volumeStateKey(state.audio.indicators.output.muted, state.audio.indicators.output.level),
  },
  {
    id: "audio-mic",
    section: "end",
    kind: "icon",
    slot: "bar-mic",
    iconGroup: "microphone",
    surface: "wallpaper",
    iconSize: DEFAULT_BAR_ICON_SIZE,
    present: (state) => state.audio.indicators.mic.live,
    stateKey: (state) => microphoneStateKey(state.audio.indicators.mic.variant),
  },
  {
    id: "battery",
    section: "end",
    kind: "icon",
    slot: "bar-battery",
    iconGroup: "battery",
    surface: "wallpaper",
    // The battery glyph is larger than the rest of the bar by design.
    iconSize: 36,
    present: (state) => state.battery.isPresent,
    stateKey: (state) => batteryStateKey(state.battery.percentage, state.battery.charging),
  },
  {
    id: "bluetooth",
    section: "end",
    kind: "icon",
    slot: "bar-bluetooth",
    iconGroup: "bluetooth",
    surface: "wallpaper",
    iconSize: DEFAULT_BAR_ICON_SIZE,
    stateKey: (state) => bluetoothStateKey(state.bluetooth.powered),
  },
  {
    id: "network",
    section: "end",
    kind: "icon",
    slot: "bar-network",
    iconGroup: "network",
    surface: "wallpaper",
    iconSize: DEFAULT_BAR_ICON_SIZE,
    stateKey: (state) => networkIconState(state.network),
  },
  {
    id: "btop",
    section: "end",
    kind: "icon",
    slot: "bar-btop",
    iconGroup: "btop",
    surface: "wallpaper",
    iconSize: DEFAULT_BAR_ICON_SIZE,
    stateKey: () => "btop",
  },
  {
    id: "thunderbird",
    section: "end",
    kind: "icon",
    slot: "bar-thunderbird",
    iconGroup: "thunderbird",
    surface: "wallpaper",
    iconSize: DEFAULT_BAR_ICON_SIZE,
    stateKey: () => "thunderbird",
  },
  {
    id: "settings",
    section: "end",
    kind: "panel-opener",
    slot: "bar-settings",
    target: SETTINGS_PANEL_ID,
    iconGroup: "settings",
    surface: "wallpaper",
    stateKey: () => "default",
  },
  {
    id: "power-menu",
    section: "end",
    kind: "icon",
    slot: "bar-power",
    iconGroup: "power-menu",
    surface: "wallpaper",
    iconSize: DEFAULT_BAR_ICON_SIZE,
    stateKey: () => "default",
  },
]

/**
 * The settings-panel rows, in the real MainView order
 * (`settings-panel/views/MainView.tsx`: wifi, bluetooth, hyprmod, display,
 * sound). The glyph address is the one the real tile/control uses; the
 * slider-only cards (Display, Sound) are addressed by their section's art.
 */
export interface PanelLayoutRow {
  readonly slot: string
  readonly group: string
  readonly surface: IconSurface
  readonly label: string
  readonly stateKey: (state: LayoutState) => string
  readonly sub: (state: LayoutState) => string
}

export const PANEL_LAYOUT_TABLE: readonly PanelLayoutRow[] = [
  {
    slot: "panel-wifi",
    group: "settings-panel",
    surface: "dark-glass",
    label: "Wi-Fi",
    stateKey: (state) => {
      if (!state.panel.wifi.enabled) return "wifi-off"
      if (!state.panel.wifi.connected || state.panel.wifi.strength <= 0) return "wifi"
      return wifiSignalIconKey(state.panel.wifi.strength)
    },
    sub: (state) => {
      const wifi = state.panel.wifi
      if (!wifi.enabled) return "Off"
      if (wifi.phase === "preparing" || wifi.phase === "activating") return "Connecting…"
      if (!wifi.connected || wifi.ssid === null) return "Not connected"
      return wifi.strength > 0 ? `${wifi.ssid} · ${wifi.strength}%` : wifi.ssid
    },
  },
  {
    slot: "panel-bluetooth",
    group: "settings-panel",
    surface: "dark-glass",
    label: "Bluetooth",
    stateKey: (state) => (state.panel.bluetooth.powered ? "bluetooth" : "bluetooth-off"),
    sub: (state) => {
      const bt = state.panel.bluetooth
      if (!bt.powered) return "Off"
      if (!bt.connected) return "Not connected"
      const label = bt.alias || bt.name
      if (!label) return "Not connected"
      return bt.battery > 0 ? `${label} · ${bt.battery}%` : label
    },
  },
  {
    slot: "panel-hyprmod",
    group: "settings-panel",
    surface: "dark-glass",
    label: "Hyprmod",
    stateKey: () => "hyprmod",
    sub: () => "",
  },
  {
    slot: "panel-display",
    group: "brightness",
    surface: "dark-glass",
    label: "Display",
    stateKey: () => "default",
    sub: () => "Brightness",
  },
  {
    slot: "panel-audio",
    group: "volume",
    surface: "dark-glass",
    label: "Sound",
    stateKey: (state) => volumeStateKey(state.panel.volume.muted, state.panel.volume.level),
    sub: (state) =>
      state.panel.volume.muted ? "Muted" : `${Math.round(state.panel.volume.level * 100)}%`,
  },
]

const ROWS_BY_ID = new Map(BAR_LAYOUT_TABLE.map((row) => [row.id, row]))

/**
 * Rows whose content the platform kit cannot model. The media strip, the SNI
 * tray and the capture-process recording slot are app policy + foreign content,
 * not presentational bar items: they keep their own content renderer. Every
 * other row renders through the kit (see `bar/desktop.tsx`), and
 * `tests/ts/desktop-kit-usage.test.ts` pins this partition as exhaustive.
 *
 * `audio-mic` is kit-modeled (it is an icon slot) but the bar enriches it with
 * the live-recording dot; that badge is app content layered on the kit slot,
 * not a second bar-item implementation.
 */
export const APP_CONTENT_IDS: ReadonlySet<string> = new Set([
  "media-strip",
  "tray",
  "recording",
])

/** Whether a table row renders through the shared desktop kit. */
export function isKitModeledRow(row: BarLayoutRow): boolean {
  return !APP_CONTENT_IDS.has(row.id)
}

/** One row by registry/layout id. Throws on an unknown id (a table bug). */
export function barLayoutRow(id: string): BarLayoutRow {
  const row = ROWS_BY_ID.get(id)
  if (row === undefined) throw new Error(`no bar layout row "${id}"`)
  return row
}

/**
 * The widget-side icon ref for a state-key row. The group/surface come from
 * THE TABLE, so the rendered glyph and the descriptor cannot name different
 * sources.
 */
export function widgetIconByStateKey<S>(
  id: string,
  stateKey: (state: S) => string,
): IconRef<S> {
  const row = barLayoutRow(id)
  if (row.iconGroup === undefined || row.surface === undefined) {
    throw new Error(`bar layout row "${id}" has no icon group/surface`)
  }
  return iconByStateKey(row.iconGroup, row.surface, stateKey)
}

/** The widget-side icon ref for a direct-variant row. */
export function widgetIconByVariant<S>(
  id: string,
  variant: (state: S) => string,
): IconRef<S> {
  const row = barLayoutRow(id)
  if (row.iconGroup === undefined || row.surface === undefined) {
    throw new Error(`bar layout row "${id}" has no icon group/surface`)
  }
  return iconByVariant(row.iconGroup, row.surface, variant)
}

/** The true render size of a row's glyph. */
export function widgetIconSize(id: string): number {
  return barLayoutRow(id).iconSize ?? DEFAULT_BAR_ICON_SIZE
}

function describeRow(row: BarLayoutRow, state: LayoutState): BarDescriptorEntry | null {
  if (row.present !== undefined && !row.present(state)) return null

  switch (row.kind) {
    case "workspaces":
      return { kind: "workspaces", inert: true }
    case "clock":
      return { kind: "clock", text: row.text?.(state) ?? "", inert: true }
    case "media":
    case "tray":
    case "recording":
      return { kind: row.kind, slot: row.slot ?? "", inert: true }
    case "audio":
      return {
        kind: "audio",
        slot: row.slot ?? "",
        group: row.iconGroup ?? "",
        surface: row.surface ?? "wallpaper",
        stateKey: row.stateKey?.(state) ?? "",
      }
    case "panel-opener":
      return {
        kind: "panel-opener",
        slot: row.slot ?? "",
        target: row.target ?? "",
        group: row.iconGroup ?? "",
        surface: row.surface ?? "wallpaper",
        stateKey: row.stateKey?.(state) ?? "",
      }
    case "icon":
      return {
        kind: "icon",
        slot: row.slot ?? "",
        group: row.iconGroup ?? "",
        surface: row.surface ?? "wallpaper",
        stateKey: row.stateKey?.(state) ?? "",
        iconSize: row.iconSize ?? DEFAULT_BAR_ICON_SIZE,
      }
  }
}

/** The bar section in render order, with conditionals resolved. */
export function buildBarDescriptor(state: LayoutState): BarDescriptorEntry[] {
  const entries: BarDescriptorEntry[] = []
  for (const row of BAR_LAYOUT_TABLE) {
    const entry = describeRow(row, state)
    if (entry !== null) entries.push(entry)
  }
  return entries
}

/** The settings panel in its real MainView order. */
export function buildPanelDescriptor(
  state: LayoutState,
): BarLayoutDescriptor["panel"] {
  return {
    id: SETTINGS_PANEL_ID,
    rows: PANEL_LAYOUT_TABLE.map((row) => ({
      kind: "row",
      slot: row.slot,
      group: row.group,
      surface: row.surface,
      stateKey: row.stateKey(state),
      iconSize: PANEL_ICON_SIZE,
      label: row.label,
      sub: row.sub(state),
    })),
  }
}

/** The whole versioned descriptor for the current readings. */
export function buildDescriptor(state: LayoutState): BarLayoutDescriptor {
  return {
    version: DESCRIPTOR_VERSION,
    bar: buildBarDescriptor(state),
    panel: buildPanelDescriptor(state),
  }
}
