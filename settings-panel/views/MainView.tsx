import { With, createComputed } from "ags"
import { DesktopNodeView } from "ags-platform/kit/desktop/render"
import type { DesktopNode } from "ags-platform/kit/desktop/views"
import {
  ActionButton,
  IconToggle,
  PanelSection,
  SliderControl,
} from "ags-platform/kit/desktop/panels"
import type { IconSource } from "ags-platform/ports/icon-source"
import { PANEL_ICON_SURFACE } from "../../lib/icon-surfaces"
import {
  PANEL_LAYOUT_TABLE,
  type LayoutState,
  type PanelLayoutRow,
} from "../../bar/layout-table"
import { resolveVariant } from "../../lib/icons"
import { launchScopedApp } from "../../lib/scopedLauncher"
import {
  connectState,
  toggleWifi,
  wifiEnabled,
  wifiNetworks,
} from "../../services/wifi-service"
import {
  bluetoothDevices,
  bluetoothPowered,
  setBluetoothPowered,
} from "../../services/bluetooth-service"
import { wifiSignalVariant } from "../../lib/wifi-signal"
import { brightness, attachBrightnessPoll, writeBrightness } from "../brightness"
import {
  panelMuted,
  panelVolume,
  panelVolumeVariant,
  setPanelVolume,
  togglePanelMute,
} from "../volume"
import { close, panelVisible, show } from "../state"

/**
 * The settings main view (REQ-031) — the platform kit's card stack.
 *
 * The row list is `PANEL_LAYOUT_TABLE`: the same table that feeds the emitted
 * descriptor. Each row is built with the kit's panel components
 * (`PanelSection`/`CapabilityTile`/`IconToggle`/`ActionButton`/`SliderControl`)
 * and mounted through the kit's ONE host adapter; the bar supplies live values
 * and handlers only. There is no local card, tile, glyph-button or slider
 * markup left here.
 *
 * The tile's live copy/value is passed through `<With>` so a subtitle change
 * (signal strength, battery percentage) rebuilds the tile node; the tile holds
 * no typed input, so rebuilding is behaviour-neutral. Sliders are built once
 * and stay live through the kit's accessor props (a drag is never remounted).
 */

/** One capability tile's live model. */
interface TileModel {
  subtitle: string
  active: boolean
  iconOn: IconSource | null
  iconOff: IconSource | null
}

function fileSource(path: string | null): IconSource | null {
  return path === null ? null : { kind: "file", path }
}

function variantSource(group: string, variant: string): IconSource | null {
  return fileSource(resolveVariant(group, PANEL_ICON_SURFACE, variant))
}

/** The live Wi-Fi tile: badge glyph follows the connected signal strength. */
function wifiModel(): TileModel {
  const active = wifiNetworks().find((network) => network.connected) ?? null
  const conn = connectState()
  const subtitle = (() => {
    if (!wifiEnabled()) return "Off"
    if (conn.phase === "preparing" || conn.phase === "activating") return "Connecting…"
    if (active) {
      return active.strength > 0 ? `${active.ssid} · ${active.strength}%` : active.ssid
    }
    return "Not connected"
  })()
  const key =
    active && active.strength > 0
      ? wifiSignalVariant(active.strength, PANEL_ICON_SURFACE)
      : "wifi"
  return {
    subtitle,
    active: wifiEnabled(),
    iconOn: variantSource("wifi", key) ?? variantSource("wifi", "full-badge"),
    iconOff: variantSource("wifi-radio", "wifi-off"),
  }
}

function bluetoothModel(): TileModel {
  const connected = bluetoothDevices().find((device) => device.connected) ?? null
  const subtitle = (() => {
    if (!bluetoothPowered()) return "Off"
    if (!connected) return "Not connected"
    const label = connected.alias || connected.name
    if (!label) return "Not connected"
    return connected.battery > 0 ? `${label} · ${connected.battery}%` : label
  })()
  return {
    subtitle,
    active: bluetoothPowered(),
    iconOn: variantSource("bluetooth", "bluetooth-on-badge"),
    iconOff: variantSource("bluetooth", "bluetooth-off-badge"),
  }
}

function tileNode(
  row: PanelLayoutRow,
  model: TileModel,
  onToggle: () => void,
  onOpen: () => void,
): DesktopNode {
  return PanelSection({
    id: row.slot,
    kind: "tile",
    title: row.label,
    subtitle: model.subtitle,
    elements: [
      IconToggle({
        id: `${row.slot}-power`,
        iconOn: model.iconOn,
        iconOff: model.iconOff,
        value: model.active,
        tooltip: `Toggle ${row.label}`,
        onToggle,
      }),
    ],
    onToggle: onOpen,
  })
}

function miniNode(row: PanelLayoutRow): DesktopNode {
  // The mini row's state key is a declared constant (`() => "hyprmod"`); the
  // table's signature still takes a state, and this row reads none of it.
  const state = undefined as unknown as LayoutState
  return PanelSection({
    id: `${row.slot}-action`,
    kind: "plain",
    elements: [
      ActionButton({
        id: row.slot,
        label: row.label,
        style: "mini",
        icon: variantSource(row.group, row.stateKey(state)),
        onActivate: () => {
          close()
          void launchScopedApp("hyprmod")
        },
      }),
    ],
  })
}

function sliderNode(row: PanelLayoutRow): DesktopNode {
  if (row.slot === "panel-display") {
    return PanelSection({
      id: `${row.slot}-card`,
      kind: "card",
      title: row.label,
      elements: [
        SliderControl({
          id: `${row.slot}-slider`,
          icon: variantSource("brightness", "default"),
          value: brightness,
          min: row.min ?? 1,
          max: 100,
          step: 1,
          iconSize: row.iconSize ?? 16,
          tooltip: "Brightness",
          onChange: writeBrightness,
        }),
      ],
    })
  }
  return PanelSection({
    id: `${row.slot}-card`,
    kind: "card",
    title: row.label,
    elements: [
      SliderControl({
        id: `${row.slot}-slider`,
        icon: () =>
          fileSource(
            resolveVariant("volume", PANEL_ICON_SURFACE, panelVolumeVariant()),
          ),
        value: panelVolume,
        min: row.min ?? 0,
        max: 100,
        step: 1,
        muted: panelMuted,
        iconSize: row.iconSize ?? 17,
        tooltip: "Toggle mute",
        onToggleMute: togglePanelMute,
        onChange: setPanelVolume,
      }),
    ],
  })
}

function SettingsRow({ row }: { row: PanelLayoutRow }) {
  if (row.section === "slider") return <DesktopNodeView node={sliderNode(row)} />
  if (row.section === "mini") return <DesktopNodeView node={miniNode(row)} />

  if (row.slot === "panel-wifi") {
    return (
      <With value={createComputed(wifiModel)}>
        {(model: TileModel) => (
          <DesktopNodeView
            node={tileNode(row, model, toggleWifi, () => show("wifi"))}
          />
        )}
      </With>
    )
  }

  return (
    <With value={createComputed(bluetoothModel)}>
      {(model: TileModel) => (
        <DesktopNodeView
          node={tileNode(
            row,
            model,
            () => void setBluetoothPowered(!bluetoothPowered()),
            () => show("bluetooth"),
          )}
        />
      )}
    </With>
  )
}

export function MainView() {
  // The Display card's poll runs only while the settings surface is on screen.
  attachBrightnessPoll(() => panelVisible())

  return (
    <box orientation={1} spacing={8}>
      {PANEL_LAYOUT_TABLE.map((row) => (
        <SettingsRow row={row} />
      ))}
    </box>
  )
}
