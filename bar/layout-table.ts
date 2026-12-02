/**
 * The bar's ONE layout table (REQ-029; REQ-155).
 *
 * PLACEMENT and the live settings rows live here. The ICON ADDRESS of a slot,
 * the panel inventory and the emitted descriptor no longer live here: they are
 * the authored `icon-consumer.yaml` (doc 118 §4), resolved through
 * `bar/consumer-model.ts` and emitted by `bar/manifest-descriptor.ts`.
 *
 * A bar row names a manifest SLOT id, never a group/surface/state key. The
 * widget keeps its own state function; the manifest owns which group/surface
 * that state lands on. Adding, removing or reordering a bar widget is still a
 * table edit, but changing its glyph is a manifest edit.
 *
 * The table is PURE: no GTK, no AGS, no JSX, so it is unit-testable on a stock
 * runner.
 */

import type { IconSurface } from "ags-platform/ports/icon-source"
import type { BatteryReading } from "../domains/battery/read-model.ts"
import type { BarIndicatorState } from "../audio/presentation/bar-indicators.ts"
import {
  microphoneStateKey,
  volumeStateKey,
} from "../audio/presentation/bar-indicators.ts"
import type { NetworkReading } from "../lib/network-icon.ts"
import { bluetoothStateKey } from "../lib/bluetooth-icon.ts"
import { wifiSignalStateKey } from "../lib/wifi-signal.ts"

export type BarSection = "start" | "center" | "end"

/** The true size of a bar glyph when a slot does not override it. */
export const DEFAULT_BAR_ICON_SIZE = 28

/** The panel's true row-glyph size (DESIGN §1). */
export const PANEL_ICON_SIZE = 20

/** The settings surface the settings slot opens. */
export const SETTINGS_PANEL_ID = "settings-panel"

/**
 * The live readings a descriptor resolves against. The bar's read models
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
    /** The active player's shuffle flag (the `media` glyph). */
    readonly shuffle: boolean
    /** The active player's repeat mode (the `media` glyph). */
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

/**
 * One row of the single placement table.
 *
 * `id` is the layout/registry id (the id `kit/layout.ts` places and
 * `bar/bindings.ts` renders). `slot` is the manifest slot id, or — for the
 * app-content rows — the stable descriptor/workbench id. `present` is the
 * widget's own visibility rule; `text` carries the clock's current text.
 */
export interface BarLayoutRow {
  readonly id: string
  readonly section: BarSection
  readonly kind: "workspaces" | "clock" | "media" | "tray" | "recording" | "icon" | "audio" | "panel-opener"
  readonly slot?: string
  readonly target?: string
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
    present: (state) => state.audio.present,
  },
  {
    id: "audio-mic",
    section: "end",
    kind: "icon",
    slot: "bar-mic",
    present: (state) => state.audio.indicators.mic.live,
  },
  {
    id: "battery",
    section: "end",
    kind: "icon",
    slot: "bar-battery",
    present: (state) => state.battery.isPresent,
  },
  {
    id: "bluetooth",
    section: "end",
    kind: "icon",
    slot: "bar-bluetooth",
  },
  {
    id: "network",
    section: "end",
    kind: "icon",
    // One position, three families: the ACTIVE slot is chosen from the
    // reading (`networkSlotId`), so the manifest declares all three.
    slot: "bar-network",
  },
  {
    id: "btop",
    section: "end",
    kind: "icon",
    slot: "bar-btop",
  },
  {
    id: "thunderbird",
    section: "end",
    kind: "icon",
    slot: "bar-thunderbird",
  },
  {
    id: "settings",
    section: "end",
    kind: "panel-opener",
    slot: "bar-settings",
    target: SETTINGS_PANEL_ID,
  },
  {
    id: "power-menu",
    section: "end",
    kind: "icon",
    slot: "bar-power",
  },
]

/**
 * The settings-panel rows, in the real MainView order
 * (`settings-panel/views/MainView.tsx`: wifi, bluetooth, hyprmod, display,
 * sound). The glyph address is the one the live row draws; the emitted
 * descriptor's settings rows come from the manifest (phase 1) and this table
 * remains the live render list until phase 2.
 */
export interface PanelLayoutRow {
  readonly slot: string
  readonly group: string
  readonly surface: IconSurface
  readonly label: string
  readonly stateKey: (state: LayoutState) => string
  /** How the settings main view renders this row. */
  readonly section: "tile" | "mini" | "slider"
  /** The slider's lower bound (Display starts at 0). */
  readonly min?: number
  /** The row's own glyph size where the tile differs from the panel default. */
  readonly iconSize?: number
}

export const PANEL_LAYOUT_TABLE: readonly PanelLayoutRow[] = [
  {
    slot: "panel-wifi",
    group: "wifi",
    surface: "dark-glass",
    label: "Wi-Fi",
    section: "tile",
    stateKey: (state) => wifiSignalStateKey(state.panel.wifi.strength),
  },
  {
    slot: "panel-bluetooth",
    group: "bluetooth",
    surface: "dark-glass",
    label: "Bluetooth",
    section: "tile",
    stateKey: (state) => bluetoothStateKey(state.panel.bluetooth.powered),
  },
  {
    slot: "panel-hyprmod",
    group: "hyprmod",
    surface: "dark-glass",
    label: "Hyprmod",
    section: "mini",
    stateKey: () => "hyprmod",
  },
  {
    slot: "panel-display",
    group: "brightness",
    surface: "dark-glass",
    label: "Display",
    section: "slider",
    min: 0,
    iconSize: 16,
    stateKey: () => "default",
  },
  {
    slot: "panel-audio",
    group: "volume",
    surface: "dark-glass",
    label: "Sound",
    section: "slider",
    min: 0,
    iconSize: 17,
    stateKey: (state) =>
      volumeStateKey(state.panel.volume.muted, state.panel.volume.level),
  },
]

/** The volume state key for the settings Sound row (re-exported for tests). */
export { microphoneStateKey, volumeStateKey }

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
