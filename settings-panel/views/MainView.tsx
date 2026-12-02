import { With, createComputed } from "ags"
import { DesktopNodeView } from "ags-platform/kit/desktop/render"
import type { DesktopNode } from "ags-platform/kit/desktop/views"
import {
  ActionButton,
  IconToggle,
  PanelSection,
  SliderControl,
} from "ags-platform/kit/desktop/panels"
import type { IconSource, IconSurface } from "ags-platform/ports/icon-source"
import { CONSUMER_MANIFEST } from "../../bar/consumer"
import { settingsRows, type SettingsRowModel } from "../../bar/settings-rows"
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
 * The row list is derived from `icon-consumer.yaml` (`bar/settings-rows.ts`),
 * so the same authored manifest feeds the bar, this view and the emitted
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

function variantSource(
  group: string,
  surface: IconSurface,
  variant: string,
): IconSource | null {
  return fileSource(resolveVariant(group, surface, variant))
}

/** The live Wi-Fi tile: badge glyph follows the connected signal strength. */
function wifiModel(row: SettingsRowModel): TileModel {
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
      ? wifiSignalVariant(active.strength, row.surface)
      : "wifi"
  return {
    subtitle,
    active: wifiEnabled(),
    // The tile's ON glyph is the Wi-Fi signal badge (the live row's reading);
    // the manifest row names the radio group the OFF state draws, so both the
    // surface and the off glyph come from the same element.
    iconOn:
      variantSource("wifi", row.surface, key) ??
      variantSource("wifi", row.surface, "full-badge"),
    iconOff: variantSource(row.group, row.surface, "wifi-off"),
  }
}

function bluetoothModel(row: SettingsRowModel): TileModel {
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
    iconOn: variantSource(row.group, row.surface, "bluetooth-on-badge"),
    iconOff: variantSource(row.group, row.surface, "bluetooth-off-badge"),
  }
}

function tileNode(
  row: SettingsRowModel,
  model: TileModel,
  onToggle: () => void,
  onOpen: () => void,
): DesktopNode {
  return PanelSection({
    id: row.id,
    kind: "tile",
    title: row.label,
    subtitle: model.subtitle,
    elements: [
      IconToggle({
        id: `${row.id}-power`,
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

function miniNode(row: SettingsRowModel): DesktopNode {
  return PanelSection({
    id: `${row.id}-action`,
    kind: "plain",
    elements: [
      ActionButton({
        id: row.id,
        label: row.label,
        style: "mini",
        icon: variantSource(row.group, row.surface, row.variant ?? "default"),
        onActivate: () => {
          close()
          void launchScopedApp("hyprmod")
        },
      }),
    ],
  })
}

function sliderNode(row: SettingsRowModel): DesktopNode {
  if (row.id === "panel-display") {
    return PanelSection({
      id: `${row.id}-card`,
      kind: "card",
      title: row.label,
      elements: [
        SliderControl({
          id: `${row.id}-slider`,
          icon: variantSource(row.group, row.surface, row.variant ?? "default"),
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
    id: `${row.id}-card`,
    kind: "card",
    title: row.label,
    elements: [
      SliderControl({
        id: `${row.id}-slider`,
        icon: () =>
          fileSource(
            resolveVariant(row.group, row.surface, panelVolumeVariant()),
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

function SettingsRow({ row }: { row: SettingsRowModel }) {
  if (row.kind === "slider") return <DesktopNodeView node={sliderNode(row)} />
  if (row.kind === "mini") return <DesktopNodeView node={miniNode(row)} />

  if (row.id === "panel-wifi") {
    return (
      <With value={createComputed(() => wifiModel(row))}>
        {(model: TileModel) => (
          <DesktopNodeView
            node={tileNode(row, model, toggleWifi, () => show("wifi"))}
          />
        )}
      </With>
    )
  }

  return (
    <With value={createComputed(() => bluetoothModel(row))}>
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
      {settingsRows(CONSUMER_MANIFEST).map((row) => (
        <SettingsRow row={row} />
      ))}
    </box>
  )
}
