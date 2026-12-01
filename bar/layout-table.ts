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
import type {
  DesktopCondition,
  DesktopConnectivityRow,
  DesktopPanelDefinition,
  DesktopPanelElement,
  DesktopPanelHeader,
  DesktopPanelSection,
  DesktopState,
} from "ags-platform/kit/desktop/descriptor"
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
import {
  POWER_MODES,
  formatBatteryTime,
  powerModeStateKey,
} from "../components/battery/presentation.ts"
import {
  headerSubtitle,
  qualityLabel,
} from "../components/wifi/panel-model.ts"
import { adapterLine, displayName } from "../components/bluetooth/panel-model.ts"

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
  readonly media: {
    readonly enabled: boolean
    readonly playing: number
    /** The current track/artist, so the tray/audio panels can be described. */
    readonly title: string
    readonly artist: string
    /** The active player's shuffle flag (the `media-controls` glyph). */
    readonly shuffle: boolean
    /** The active player's repeat mode (the `media-controls` glyph). */
    readonly loop: "none" | "track" | "playlist"
  }
  readonly tray: { readonly count: number }
  readonly recording: { readonly active: boolean }
  readonly battery: BatteryReading
  readonly audio: { readonly present: boolean; readonly indicators: BarIndicatorState }
  readonly network: NetworkReading
  readonly bluetooth: { readonly powered: boolean }
  readonly panel: PanelState
  /**
   * The open-state flags the panel descriptors' conditions read. The bar sets
   * one per surface while it is up; the descriptor's `state` mirrors them so
   * the workbench resolves the same visibility rules.
   */
  readonly panels: {
    readonly settingsOpen: boolean
    readonly wifiOpen: boolean
    readonly bluetoothOpen: boolean
    readonly batteryOpen: boolean
    readonly audioOpen: boolean
    readonly trayOpen: boolean
    readonly audioSettingsOpen: boolean
    readonly wifiSpeedtestOpen: boolean
  }
  /**
   * The settings-panel page currently on screen. The main view and its
   * Wi-Fi/Bluetooth sub-pages share one window, so their visibility is this
   * one state key (not a per-page open flag).
   */
  readonly settingsView: SettingsView
  /** The power daemon's active profile, for the battery popup's rails. */
  readonly power: {
    readonly activeProfile: string | null
    readonly mode: string | null
    readonly variants: readonly string[]
  }
  /** The speed-test configuration and last measurement. */
  readonly speedtest: {
    readonly runOnConnect: boolean
    readonly notifyOnTest: boolean
    readonly intervalMs: number
    readonly lastDownMbps: number | null
    readonly lastUpMbps: number | null
    readonly latencyMs: number | null
    readonly lastRunAtMs: number | null
  }
}

/** The current settings-panel readings the descriptor rows are built from. */
export interface PanelState {
  readonly wifi: {
    readonly enabled: boolean
    readonly phase: string
    readonly connected: boolean
    readonly ssid: string | null
    readonly strength: number
    readonly ip: string | null
    readonly mac: string | null
    readonly nearby: number
  }
  readonly bluetooth: {
    readonly powered: boolean
    readonly connected: boolean
    readonly alias: string | null
    readonly name: string | null
    readonly battery: number
    readonly address: string | null
    readonly paired: number
    readonly nearby: number
  }
  readonly volume: { readonly muted: boolean; readonly level: number }
  /** The display brightness reading (0..100), owned by the settings surface. */
  readonly brightness: number
}

/** The settings-panel page currently on screen (its `activeView` state). */
export type SettingsView = "main" | "wifi" | "bluetooth"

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
  /**
   * The full panel inventory (REQ-031): every settings page and popup the bar
   * can open, built from `PANEL_TABLE` below and emitted with the platform's
   * `DesktopPanelDefinition` shape so the workbench renders the real panels.
   */
  readonly panels: readonly DesktopPanelDefinition[]
  /** The declarative state the panels' conditions resolve against. */
  readonly state: DesktopState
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
  /**
   * How the settings main view (and the descriptor that mirrors it) renders
   * this row: a capability tile with a power toggle, a mini action tile, or a
   * card with a level slider. THIS IS THE ONE PLACE the mapping is declared.
   */
  readonly section: "tile" | "mini" | "slider"
  /** The `icon-toggle` off-state key (tile rows only). */
  readonly offStateKey?: string
  /** The live toggle value (tile rows only). */
  readonly active?: (state: LayoutState) => boolean
  /** The slider value 0..100 (slider rows only). */
  readonly value?: (state: LayoutState) => number
  /** The slider's lower bound (Display starts at 1, Sound at 0). */
  readonly min?: number
  /** The row's own glyph size where the tile differs from the panel default. */
  readonly iconSize?: number
}

export const PANEL_LAYOUT_TABLE: readonly PanelLayoutRow[] = [
  {
    slot: "panel-wifi",
    group: "settings-panel",
    surface: "dark-glass",
    label: "Wi-Fi",
    section: "tile",
    offStateKey: "wifi-off",
    active: (state) => state.panel.wifi.enabled,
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
    section: "tile",
    offStateKey: "bluetooth-off",
    active: (state) => state.panel.bluetooth.powered,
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
    section: "mini",
    stateKey: () => "hyprmod",
    sub: () => "",
  },
  {
    slot: "panel-display",
    group: "brightness",
    surface: "dark-glass",
    label: "Display",
    section: "slider",
    min: 0,
    iconSize: 16,
    value: (state) => state.panel.brightness,
    stateKey: () => "default",
    sub: () => "Brightness",
  },
  {
    slot: "panel-audio",
    group: "volume",
    surface: "dark-glass",
    label: "Sound",
    section: "slider",
    min: 0,
    iconSize: 17,
    value: (state) => Math.round(state.panel.volume.level * 100),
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

// ---------------------------------------------------------------------------
// The media glyphs, from the player state (REQ-154)
//
// The live strip, the sound panel and the tray dropdown all render the SAME
// `TransportRow` (`audio/ui/controls.tsx`): an app tile (`app-icons`) and the
// shuffle | previous | play | next | repeat glyphs. The descriptor used to
// claim a phantom `media` group for these rows; the real address is the four
// corpus groups below, with state keys the active player actually emits.
// ---------------------------------------------------------------------------

/** The `media-transport-panel` state key for the current playback state. */
function mediaPlayKey(state: LayoutState): string {
  return state.media.playing > 0 ? "pause" : "play"
}

/** The `media-controls` shuffle state key. */
function mediaShuffleKey(state: LayoutState): string {
  return state.media.shuffle ? "shuffle-active" : "shuffle"
}

/** The `media-controls` repeat state key. */
function mediaRepeatKey(state: LayoutState): string {
  if (state.media.loop === "track") return "repeat-once"
  if (state.media.loop === "playlist") return "repeat"
  return "repeat-off"
}

/** The glyphs the bar's now-playing strip draws, in draw order. */
function mediaStripSlots(state: LayoutState): readonly BarMediaSlot[] {
  return [
    // AppTile resolves `app-icons` on the panel surface (`audio/ui/controls.tsx`).
    { slot: "bar-media-art", group: "app-icons", surface: "dark-glass", stateKey: "generic" },
    // TransportRow threads the strip's wallpaper surface.
    { slot: "bar-media-shuffle", group: "media-controls", surface: "wallpaper", stateKey: mediaShuffleKey(state) },
    { slot: "bar-media-previous", group: "media-transport", surface: "wallpaper", stateKey: "previous" },
    { slot: "bar-media-play", group: "media-transport-panel", surface: "wallpaper", stateKey: mediaPlayKey(state) },
    { slot: "bar-media-next", group: "media-transport", surface: "wallpaper", stateKey: "next" },
    { slot: "bar-media-repeat", group: "media-controls", surface: "wallpaper", stateKey: mediaRepeatKey(state) },
  ]
}

/**
 * The media rows a panel/tray section declares: the same app tile + transport
 * glyphs the live surfaces draw, on their dark-glass container surface.
 */
function mediaPanelRows(idPrefix: string, state: LayoutState): DesktopConnectivityRow[] {
  const trackTitle = state.media.title || "Nothing playing"
  return [
    {
      kind: "row",
      id: `${idPrefix}-art`,
      group: "app-icons",
      surface: PANEL_SURFACE,
      stateKey: "generic",
      iconSize: 30,
      title: trackTitle,
      subtitle: state.media.artist,
      chevron: false,
    },
    {
      kind: "row",
      id: `${idPrefix}-transport`,
      group: "media-transport-panel",
      surface: PANEL_SURFACE,
      stateKey: mediaPlayKey(state),
      iconSize: PANEL_ICON_SIZE,
      title: "Play / pause",
      chevron: false,
    },
    {
      kind: "row",
      id: `${idPrefix}-previous`,
      group: "media-transport",
      surface: PANEL_SURFACE,
      stateKey: "previous",
      iconSize: PANEL_ICON_SIZE,
      title: "Previous",
      chevron: false,
    },
    {
      kind: "row",
      id: `${idPrefix}-next`,
      group: "media-transport",
      surface: PANEL_SURFACE,
      stateKey: "next",
      iconSize: PANEL_ICON_SIZE,
      title: "Next",
      chevron: false,
    },
    {
      kind: "row",
      id: `${idPrefix}-shuffle`,
      group: "media-controls",
      surface: PANEL_SURFACE,
      stateKey: mediaShuffleKey(state),
      iconSize: PANEL_ICON_SIZE,
      title: "Shuffle",
      chevron: false,
    },
    {
      kind: "row",
      id: `${idPrefix}-repeat`,
      group: "media-controls",
      surface: PANEL_SURFACE,
      stateKey: mediaRepeatKey(state),
      iconSize: PANEL_ICON_SIZE,
      title: "Repeat",
      chevron: false,
    },
  ]
}

function describeRow(row: BarLayoutRow, state: LayoutState): BarDescriptorEntry | null {
  if (row.present !== undefined && !row.present(state)) return null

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
      return { kind: "media", slot: row.slot ?? "", slots: mediaStripSlots(state), inert: true }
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
    panels: buildPanelInventory(state),
    state: panelState(state),
  }
}

// ---------------------------------------------------------------------------
// The panel inventory (REQ-031)
//
// ONE table for every panel/popup the bar can open. The settings main view's
// rows are NOT repeated here: they are projected from `PANEL_LAYOUT_TABLE`
// above, so the rendered card stack, the settings descriptor and the panel
// inventory cannot drift. Everything below is PURE data (the kit's
// `DesktopPanelDefinition`), so `buildDescriptor` round-trips through JSON and
// `renderDesktopPanels` in the workbench draws the real panels.
// ---------------------------------------------------------------------------

/** The icon surface every bar panel paints on (the one glass surface). */
const PANEL_SURFACE: IconSurface = "dark-glass"

/**
 * One panel in the bar's inventory: identity, trigger, visibility and the
 * builders that turn a `LayoutState` into the kit's panel definition.
 */
export interface PanelTableRow {
  readonly id: string
  readonly title: string
  readonly family: DesktopPanelDefinition["family"]
  readonly role: DesktopPanelDefinition["role"]
  readonly class?: string
  readonly width?: number
  readonly keyboard?: boolean
  readonly scroll?: boolean
  /** The bar control (or in-panel control) that opens this panel. */
  readonly trigger: { readonly nodeId: string; readonly openStateKey?: string }
  /** The panel that owns this sub-page / in-panel popover. */
  readonly parent?: string
  readonly visibleWhen?: (state: LayoutState) => DesktopCondition
  readonly header?: (state: LayoutState) => DesktopPanelHeader
  readonly sections: (state: LayoutState) => readonly DesktopPanelSection[]
  readonly footer?: (state: LayoutState) => readonly DesktopPanelElement[]
}

const slot = (group: string, stateKey: string) => ({
  group,
  surface: PANEL_SURFACE,
  stateKey,
})

function openEquals(key: string): DesktopCondition {
  return { kind: "equals", key, value: true }
}

function pct(level: number): number {
  return Math.round(Math.max(0, Math.min(1, level)) * 100)
}

function wifiStateKey(state: LayoutState): string {
  const wifi = state.panel.wifi
  if (!wifi.enabled) return "wifi-off"
  if (!wifi.connected || wifi.strength <= 0) return "wifi"
  return wifiSignalIconKey(wifi.strength)
}

function wifiSubtitle(state: LayoutState): string {
  const wifi = state.panel.wifi
  const connecting =
    wifi.phase === "preparing" || wifi.phase === "activating" ? wifi.ssid : null
  return headerSubtitle({
    enabled: wifi.enabled,
    connectedSsid: wifi.connected ? wifi.ssid : null,
    connectingSsid: connecting,
    promptSsid: null,
    promptJoining: false,
    failure: wifi.phase === "failed" ? "Connection failed" : null,
    scanning: false,
  })
}

function bluetoothSubtitle(state: LayoutState): string {
  const bt = state.panel.bluetooth
  const name = bt.alias || bt.name
  if (!bt.powered) return "Bluetooth off"
  if (bt.connected && name !== null) return `Connected to ${name}`
  return "Not connected"
}

/** The settings main view: the card stack projected from `PANEL_LAYOUT_TABLE`. */
export function settingsMainSections(
  state: LayoutState,
): readonly DesktopPanelSection[] {
  return PANEL_LAYOUT_TABLE.map((row): DesktopPanelSection => {
    if (row.section === "tile") {
      return {
        id: row.slot,
        kind: "tile",
        title: row.label,
        subtitle: row.sub(state),
        elements: [
          {
            kind: "icon-toggle",
            id: `${row.slot}-power`,
            group: row.group,
            surface: row.surface,
            stateKey: row.stateKey(state),
            offStateKey: row.offStateKey ?? `${row.group}-off`,
            value: row.active?.(state) ?? false,
            tooltip: `Toggle ${row.label}`,
          },
        ],
      }
    }
    if (row.section === "mini") {
      return {
        id: `${row.slot}-action`,
        kind: "plain",
        elements: [
          {
            kind: "button",
            id: row.slot,
            label: row.label,
            style: "mini",
            slot: slot(row.group, row.stateKey(state)),
          },
        ],
      }
    }
    return {
      id: `${row.slot}-card`,
      kind: "card",
      title: row.label,
      elements: [
        {
          kind: "slider",
          id: `${row.slot}-slider`,
          group: row.group,
          surface: row.surface,
          stateKey: row.stateKey(state),
          value: row.value?.(state) ?? 0,
          min: row.min ?? 0,
          max: 100,
          step: 1,
          iconSize: row.iconSize ?? 16,
          tooltip: row.sub(state),
        },
      ],
    }
  })
}

function wifiPopupSections(state: LayoutState): DesktopPanelSection[] {
  const wifi = state.panel.wifi
  const connected = wifi.connected && wifi.ssid !== null
  const details: DesktopPanelElement[] = []
  if (wifi.ip !== null) {
    details.push({ kind: "detail", id: "panel-wifi-popup-ip", label: "IP", value: wifi.ip })
  }
  if (wifi.mac !== null) {
    details.push({ kind: "detail", id: "panel-wifi-popup-mac", label: "MAC", value: wifi.mac })
  }
  const known: DesktopPanelElement[] = connected
    ? [
        {
          kind: "row",
          id: "panel-wifi-popup-known-row",
          group: "settings-panel",
          surface: PANEL_SURFACE,
          stateKey: wifiStateKey(state),
          iconSize: 30,
          title: wifi.ssid ?? "",
          subtitle: "Saved",
          active: true,
          chevron: false,
        },
      ]
    : []
  return [
    {
      id: "panel-wifi-popup-connected",
      kind: "card",
      title: "Connected",
      elements: connected
        ? [
            {
              kind: "hero",
              id: "panel-wifi-popup-ssid",
              primary: wifi.ssid ?? "",
              secondary: `${qualityLabel(wifi.strength)} · Connected`,
            },
            ...details,
          ]
        : [
            {
              kind: "empty",
              id: "panel-wifi-popup-off",
              title: wifi.enabled ? "Not connected" : "Wi-Fi is off",
              body: wifi.enabled
                ? "Choose a network below to connect."
                : "Turn Wi-Fi on to see nearby networks and connect.",
              slot: slot("settings-panel", wifi.enabled ? "wifi" : "wifi-off"),
            },
          ],
    },
    {
      id: "panel-wifi-popup-known",
      kind: "list",
      title: "Known",
      elements: [
        ...known,
        {
          kind: "disclosure",
          id: "panel-wifi-popup-nearby",
          title: "Nearby",
          count: String(wifi.nearby),
          expanded: false,
          elements: [],
        },
      ],
    },
  ]
}

function bluetoothPopupSections(state: LayoutState): DesktopPanelSection[] {
  const bt = state.panel.bluetooth
  const name = displayName({ alias: bt.alias ?? "", name: bt.name ?? "" })
  const connected = bt.powered && bt.connected && name !== ""
  return [
    {
      id: "panel-bluetooth-popup-connected",
      kind: "list",
      title: "Connected",
      elements: connected
        ? [
            {
              kind: "row",
              id: "panel-bluetooth-popup-connected-row",
              group: "settings-panel",
              surface: PANEL_SURFACE,
              stateKey: "bluetooth-signal-full",
              iconSize: 30,
              title: name,
              subtitle: bt.battery > 0 ? `Connected · ${bt.battery}%` : "Connected",
              active: true,
              chevron: false,
            },
            ...(bt.battery > 0
              ? [
                  {
                    kind: "detail" as const,
                    id: "panel-bluetooth-popup-battery",
                    label: "Battery",
                    value: `${bt.battery}%`,
                  },
                ]
              : []),
          ]
        : [
            {
              kind: "empty",
              id: "panel-bluetooth-popup-off",
              title: bt.powered ? "Nothing connected" : "Bluetooth is off",
              body: bt.powered
                ? "Pair or connect a device from the lists below."
                : "Turn Bluetooth on to pair a device.",
              slot: slot("settings-panel", "bluetooth-off"),
            },
          ],
    },
    {
      id: "panel-bluetooth-popup-devices",
      kind: "list",
      title: "Paired",
      elements: [
        {
          kind: "section-header",
          id: "panel-bluetooth-popup-paired-count",
          title: "Devices",
          count: String(bt.paired),
        },
        {
          kind: "disclosure",
          id: "panel-bluetooth-popup-nearby",
          title: "Nearby",
          count: String(bt.nearby),
          expanded: false,
          elements: [],
        },
      ],
    },
  ]
}

function batteryHeader(state: LayoutState): DesktopPanelHeader {
  return {
    title: "Battery",
    reading: `${Math.round(state.battery.percentage * 100)}%`,
    slot: slot("battery", batteryStateKey(state.battery.percentage, state.battery.charging)),
  }
}

function batterySections(state: LayoutState): DesktopPanelSection[] {
  const time = formatBatteryTime(
    state.battery.charging ? state.battery.timeToFull : state.battery.timeToEmpty,
    state.battery.charging,
  )
  return [
    {
      id: "panel-battery-popup-hero",
      kind: "plain",
      elements: [
        {
          kind: "hero",
          id: "panel-battery-popup-remaining",
          variant: "battery",
          primary: time.primary,
          secondary: time.sub,
        },
        { kind: "divider", id: "panel-battery-popup-divider" },
        {
          kind: "section-header",
          id: "panel-battery-popup-mode-header",
          title: "POWER MODE",
        },
        // The live mode rail draws one glyph per declared mode
        // (`components/battery/BatteryContent.tsx` `ModeCell`), not a
        // text-only segment. The descriptor now carries the same glyph keys.
        ...POWER_MODES.map((mode) => ({
          kind: "row" as const,
          id: `panel-battery-popup-mode-${mode.glyph}`,
          group: "power-mode",
          surface: PANEL_SURFACE,
          stateKey: powerModeStateKey(mode),
          iconSize: 24,
          title: mode.mode,
          active: state.power.mode === mode.mode,
          chevron: false,
        })),
        {
          kind: "segmented",
          id: "panel-battery-popup-variant",
          variant: "variant",
          label: "VARIANT",
          options: state.power.variants.map((name) => ({
            id: name,
            label: name,
            active: state.power.activeProfile === name,
          })),
          visibleWhen: {
            kind: "not",
            condition: { kind: "equals", key: "powerVariantCount", value: 1 },
          },
        },
      ],
    },
  ]
}

function audioSections(state: LayoutState): DesktopPanelSection[] {
  const volume = state.panel.volume
  return [
    {
      id: "panel-audio-output",
      kind: "plain",
      elements: [
        { kind: "section-header", id: "panel-audio-output-header", title: "Output" },
        {
          kind: "hero",
          id: "panel-audio-output-level",
          variant: "audio",
          primary: String(volume.muted ? 0 : pct(volume.level)),
          secondary: volume.muted ? "Muted" : "%",
        },
        {
          kind: "slider",
          id: "panel-audio-output-slider",
          group: "volume",
          surface: PANEL_SURFACE,
          stateKey: volumeStateKey(volume.muted, volume.level),
          value: pct(volume.level),
          muted: volume.muted,
          iconSize: 17,
          tooltip: "Toggle mute",
        },
        {
          kind: "button",
          id: "panel-audio-gear",
          label: "Settings",
          style: "ghost",
          slot: slot("settings-panel", "settings"),
        },
      ],
    },
    {
      id: "panel-audio-deck",
      kind: "plain",
      elements: [
        {
          kind: "segmented",
          id: "panel-audio-deck-tabs",
          variant: "chip",
          options: [
            { id: "playing", label: "Playing", active: true },
            { id: "mixer", label: "Mixer" },
          ],
        },
        ...mediaPanelRows("panel-audio-track", state),
      ],
    },
    {
      id: "panel-audio-input",
      kind: "disclosure",
      title: "Input",
      subtitle: "Microphone",
      expanded: false,
      elements: [
        {
          kind: "slider",
          id: "panel-audio-input-slider",
          group: "microphone",
          surface: PANEL_SURFACE,
          stateKey: microphoneStateKey(state.audio.indicators.mic.variant),
          value: 0,
          iconSize: 17,
          tooltip: "Toggle mute",
        },
      ],
    },
  ]
}

function traySections(state: LayoutState): DesktopPanelSection[] {
  return [
    {
      id: "panel-tray-body",
      kind: "plain",
      elements: [
        { kind: "section-header", id: "panel-tray-caption", title: "Now playing" },
        ...mediaPanelRows("panel-tray-track", state),
        {
          kind: "disclosure",
          id: "panel-tray-players",
          title: "Players",
          count: String(state.media.playing),
          expanded: true,
          elements: [],
        },
      ],
    },
  ]
}

const SPEEDTEST_INTERVALS: ReadonlyArray<{ id: string; label: string; ms: number }> = [
  { id: "300000", label: "5m", ms: 5 * 60 * 1000 },
  { id: "900000", label: "15m", ms: 15 * 60 * 1000 },
  { id: "1800000", label: "30m", ms: 30 * 60 * 1000 },
  { id: "0", label: "Off", ms: 0 },
]

function speedtestSections(state: LayoutState): DesktopPanelSection[] {
  return [
    {
      id: "panel-wifi-speedtest-body",
      kind: "plain",
      elements: [
        {
          kind: "switch",
          id: "panel-wifi-speedtest-on-connect",
          label: "Auto-run on connect",
          value: state.speedtest.runOnConnect,
        },
        {
          kind: "switch",
          id: "panel-wifi-speedtest-notify",
          label: "Notify on each test",
          subtitle: "A card per run, in the notification stack",
          value: state.speedtest.notifyOnTest,
        },
        {
          kind: "segmented",
          id: "panel-wifi-speedtest-interval",
          variant: "chip",
          label: "Interval",
          options: SPEEDTEST_INTERVALS.map((entry) => ({
            id: entry.id,
            label: entry.label,
            active: entry.ms === state.speedtest.intervalMs,
          })),
        },
        {
          kind: "button",
          id: "panel-wifi-speedtest-run",
          label: "Run now",
          style: "primary",
        },
      ],
    },
  ]
}

/** THE PANEL INVENTORY: every panel the bar can open, in opening order. */
export const PANEL_TABLE: readonly PanelTableRow[] = [
  {
    id: "panel-settings",
    title: "Settings",
    family: "settings",
    role: "main",
    class: "settings-surface",
    width: 312,
    trigger: { nodeId: "bar-settings", openStateKey: "settingsOpen" },
    visibleWhen: () => openEquals("settingsOpen"),
    sections: settingsMainSections,
  },
  {
    id: "panel-settings-wifi",
    title: "Wi-Fi (settings page)",
    family: "settings",
    role: "page",
    parent: "panel-settings",
    class: "settings-surface",
    width: 312,
    keyboard: true,
    trigger: { nodeId: "panel-wifi", openStateKey: "settingsOpen" },
    visibleWhen: () => ({ kind: "equals", key: "activeView", value: "wifi" }),
    header: (state) => ({
      back: true,
      title: "Wi-Fi",
      controls: [
        {
          kind: "switch",
          id: "panel-settings-wifi-header-power",
          label: "Wi-Fi",
          value: state.panel.wifi.enabled,
        },
      ],
    }),
    sections: (state) => [
      {
        id: "panel-settings-wifi-list",
        kind: "list",
        title: "Known Networks",
        elements:
          state.panel.wifi.connected && state.panel.wifi.ssid !== null
            ? [
                {
                  kind: "row",
                  id: "panel-settings-wifi-known",
                  group: "settings-panel",
                  surface: PANEL_SURFACE,
                  stateKey: wifiStateKey(state),
                  iconSize: 30,
                  title: state.panel.wifi.ssid,
                  subtitle: "Saved",
                  chevron: true,
                  active: true,
                },
                ...(state.panel.wifi.ip !== null
                  ? [
                      {
                        kind: "detail" as const,
                        id: "panel-settings-wifi-ip",
                        label: "IP / iface",
                        value: state.panel.wifi.ip,
                      },
                    ]
                  : []),
              ]
            : [
                {
                  kind: "empty",
                  id: "panel-settings-wifi-empty",
                  title: state.panel.wifi.enabled ? "Not connected" : "Wi-Fi is off",
                  slot: slot("settings-panel", wifiStateKey(state)),
                },
              ],
      },
    ],
    footer: () => [
      {
        kind: "footer-row",
        id: "panel-settings-wifi-footer",
        group: "settings-panel",
        surface: PANEL_SURFACE,
        stateKey: "settings",
        title: "Wi-Fi Settings",
        note: "opens nm-connection-editor",
      },
    ],
  },
  {
    id: "panel-settings-bluetooth",
    title: "Bluetooth (settings page)",
    family: "settings",
    role: "page",
    parent: "panel-settings",
    class: "settings-surface",
    width: 312,
    trigger: { nodeId: "panel-bluetooth", openStateKey: "settingsOpen" },
    visibleWhen: () => ({ kind: "equals", key: "activeView", value: "bluetooth" }),
    header: (state) => ({
      back: true,
      title: "Bluetooth",
      controls: [
        {
          kind: "switch",
          id: "panel-settings-bluetooth-header-power",
          label: "Bluetooth",
          value: state.panel.bluetooth.powered,
        },
      ],
    }),
    sections: (state) => {
      const bt = state.panel.bluetooth
      const name = displayName({ alias: bt.alias ?? "", name: bt.name ?? "" })
      const connected = bt.powered && bt.connected && name !== ""
      return [
        {
          id: "panel-settings-bluetooth-list",
          kind: "list",
          title: "Connected",
          elements: connected
            ? [
                {
                  kind: "row",
                  id: "panel-settings-bluetooth-connected",
                  group: "settings-panel",
                  surface: PANEL_SURFACE,
                  stateKey: "bluetooth-signal-full",
                  iconSize: 30,
                  title: name,
                  subtitle: "Connected",
                  chevron: true,
                  active: true,
                },
              ]
            : [
                {
                  kind: "empty",
                  id: "panel-settings-bluetooth-empty",
                  title: bt.powered ? "Nothing connected" : "Bluetooth is off",
                  slot: slot("settings-panel", bt.powered ? "bluetooth" : "bluetooth-off"),
                },
              ],
        },
        {
          id: "panel-settings-bluetooth-disclosure",
          kind: "disclosure",
          title: "Nearby",
          count: String(bt.nearby),
          expanded: false,
          elements: [],
        },
      ]
    },
    footer: () => [
      {
        kind: "footer-row",
        id: "panel-settings-bluetooth-footer",
        group: "settings-panel",
        surface: PANEL_SURFACE,
        stateKey: "settings",
        title: "Bluetooth Settings",
        note: "opens blueman-manager",
      },
    ],
  },
  {
    id: "panel-wifi-popup",
    title: "Wi-Fi popup",
    family: "wifi",
    role: "popover",
    class: "wifi-panel",
    width: 352,
    scroll: true,
    keyboard: true,
    trigger: { nodeId: "bar-network", openStateKey: "wifiOpen" },
    header: (state) => ({
      title: "Wi-Fi",
      subtitle: wifiSubtitle(state),
      slot: slot("settings-panel", wifiStateKey(state)),
      controls: [
        {
          kind: "switch",
          id: "panel-wifi-popup-power",
          label: "Wi-Fi",
          value: state.panel.wifi.enabled,
        },
        {
          kind: "button",
          id: "panel-wifi-popup-gear",
          label: "Speed test settings",
          style: "ghost",
          slot: slot("settings-panel", "settings"),
        },
      ],
    }),
    sections: wifiPopupSections,
    footer: () => [
      {
        kind: "footer-row",
        id: "panel-wifi-popup-footer",
        group: "settings-panel",
        surface: PANEL_SURFACE,
        stateKey: "settings",
        title: "Network settings",
        note: "opens nm-connection-editor",
        hint: "Open",
      },
    ],
  },
  {
    id: "panel-bluetooth-popup",
    title: "Bluetooth popup",
    family: "bluetooth",
    role: "popover",
    class: "bt-panel",
    width: 352,
    scroll: true,
    trigger: { nodeId: "bar-bluetooth", openStateKey: "bluetoothOpen" },
    header: (state) => ({
      title: "Bluetooth",
      subtitle: bluetoothSubtitle(state),
      slot: slot("settings-panel", state.panel.bluetooth.powered ? "bluetooth" : "bluetooth-off"),
      controls: [
        {
          kind: "switch",
          id: "panel-bluetooth-popup-power",
          label: "Bluetooth",
          value: state.panel.bluetooth.powered,
        },
      ],
    }),
    sections: bluetoothPopupSections,
    footer: (state) => [
      {
        kind: "footer-row",
        id: "panel-bluetooth-popup-footer",
        group: "settings-panel",
        surface: PANEL_SURFACE,
        stateKey: "settings",
        title: "Bluetooth Settings",
        note: `opens Blueman${state.panel.bluetooth.address === null ? "" : ` (${adapterLine(state.panel.bluetooth.address)})`}`,
      },
    ],
  },
  {
    id: "panel-battery-popup",
    title: "Battery popup",
    family: "battery",
    role: "popover",
    width: 312,
    trigger: { nodeId: "bar-battery", openStateKey: "batteryOpen" },
    visibleWhen: () => ({ kind: "equals", key: "batteryPresent", value: true }),
    header: batteryHeader,
    sections: batterySections,
    footer: () => [
      {
        kind: "footer-row",
        id: "panel-battery-popup-footer",
        group: "settings-panel",
        surface: PANEL_SURFACE,
        stateKey: "settings",
        title: "Power Options",
        note: "opens power-options-gtk",
      },
    ],
  },
  {
    id: "panel-audio",
    title: "Sound panel",
    family: "audio",
    role: "popover",
    class: "audio-panel",
    width: 352,
    scroll: true,
    trigger: { nodeId: "bar-audio", openStateKey: "audioOpen" },
    sections: audioSections,
  },
  {
    id: "panel-tray",
    title: "Now playing",
    family: "tray",
    role: "popover",
    class: "audio-tray",
    width: 300,
    trigger: { nodeId: "bar-media", openStateKey: "trayOpen" },
    sections: traySections,
    footer: () => [
      {
        kind: "button",
        id: "panel-tray-open",
        label: "Open sound panel",
        style: "primary",
        slot: slot("volume", "volume-medium"),
      },
    ],
  },
  {
    id: "panel-audio-settings",
    title: "Sound settings",
    family: "audio",
    role: "popover",
    parent: "panel-audio",
    class: "audio-settings",
    width: 280,
    trigger: { nodeId: "panel-audio-gear", openStateKey: "audioSettingsOpen" },
    visibleWhen: () => openEquals("audioSettingsOpen"),
    sections: (state) => [
      {
        id: "panel-audio-settings-body",
        kind: "plain",
        elements: [
          { kind: "section-header", id: "panel-audio-settings-header", title: "Settings" },
          {
            kind: "switch",
            id: "panel-audio-settings-media",
            label: "Bar media widget",
            subtitle: "Show the now-playing strip in the top bar.",
            value: state.media.enabled,
          },
        ],
      },
    ],
  },
  {
    id: "panel-wifi-speedtest",
    title: "Speed test settings",
    family: "wifi",
    role: "popover",
    parent: "panel-wifi-popup",
    class: "wifi-panel",
    width: 280,
    trigger: { nodeId: "panel-wifi-popup-gear", openStateKey: "wifiSpeedtestOpen" },
    visibleWhen: () => openEquals("wifiSpeedtestOpen"),
    header: () => ({ title: "Speed test" }),
    sections: speedtestSections,
  },
]

const PANEL_ROWS_BY_ID = new Map(PANEL_TABLE.map((row) => [row.id, row]))

/** One panel table row by id. Throws on an unknown id (a table bug). */
export function panelTableRow(id: string): PanelTableRow {
  const row = PANEL_ROWS_BY_ID.get(id)
  if (row === undefined) throw new Error(`no panel table row "${id}"`)
  return row
}

/** Build one panel's kit definition from the table and the current state. */
export function panelDefinition(
  row: PanelTableRow,
  state: LayoutState,
): DesktopPanelDefinition {
  return {
    id: row.id,
    title: row.title,
    family: row.family,
    role: row.role,
    ...(row.class === undefined ? {} : { class: row.class }),
    ...(row.width === undefined ? {} : { width: row.width }),
    ...(row.keyboard === undefined ? {} : { keyboard: row.keyboard }),
    ...(row.scroll === undefined ? {} : { scroll: row.scroll }),
    ...(row.parent === undefined ? {} : { parent: row.parent }),
    trigger: {
      nodeId: row.trigger.nodeId,
      ...(row.trigger.openStateKey === undefined
        ? {}
        : { openStateKey: row.trigger.openStateKey }),
    },
    ...(row.visibleWhen === undefined ? {} : { visibleWhen: row.visibleWhen(state) }),
    ...(row.header === undefined ? {} : { header: row.header(state) }),
    sections: row.sections(state),
    ...(row.footer === undefined ? {} : { footer: row.footer(state) }),
  }
}

/** Every panel definition, in inventory order. */
export function buildPanelInventory(
  state: LayoutState,
): readonly DesktopPanelDefinition[] {
  return PANEL_TABLE.map((row) => panelDefinition(row, state))
}

/** The declarative state snapshot the panel conditions resolve against. */
export function panelState(state: LayoutState): DesktopState {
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
