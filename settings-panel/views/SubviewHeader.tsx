import { With, createComputed } from "ags"
import { DesktopNodeView } from "ags-platform/kit/desktop/render"
import { PanelHeader } from "ags-platform/kit/desktop/panels"
import { SwitchControl } from "ags-platform/kit/desktop/views"
import { activeView, back } from "../state"
import {
  cancelWifiPrompt,
  wifiPromptSsid,
  wifiPromptVisible,
} from "../../components/wifi/WifiContent"
import { setWifiEnabled, wifiEnabled, wifiReady } from "../../services/wifi-service"
import {
  bluetoothPowered,
  bluetoothReady,
  setBluetoothPowered,
} from "../../services/bluetooth-service"

/**
 * The pinned settings subview header (REQ-031) — the platform kit's nav header.
 *
 * It stays OUTSIDE the panel's scrolled window: the header was moved there so
 * it never scrolls away, and that container rule is unchanged. The markup,
 * back affordance, title row and switch control are the kit's
 * (`PanelHeader` + `SwitchControl`), mounted through the kit's one host
 * adapter; the bar supplies the live title, readiness and intent.
 *
 * ECHO POLICY STAYS HERE. The kit's switch forwards every explicit
 * `notify::active`; a programmatic backend sync therefore arrives with the
 * backend's own value. Comparing against the live backend value (and ignoring
 * a match) is the same user-intent-only contract the retired `WifiSwitch`
 * widget implemented, so no write loops back into a second write.
 */

function onWifiBack(): void {
  // The Wi-Fi password prompt takes over the title with the target SSID, so
  // back must dismiss the prompt first and only then leave the subview.
  if (wifiPromptVisible()) cancelWifiPrompt()
  else back()
}

function wifiPowerSwitch() {
  return SwitchControl({
    id: "panel-settings-wifi-header-power",
    active: wifiEnabled,
    sensitive: wifiReady,
    onToggled: (value: boolean) => {
      if (value === wifiEnabled()) return
      void setWifiEnabled(value)
    },
  })
}

function bluetoothPowerSwitch() {
  return SwitchControl({
    id: "panel-settings-bluetooth-header-power",
    active: bluetoothPowered,
    sensitive: bluetoothReady,
    onToggled: (value: boolean) => {
      if (value === bluetoothPowered()) return
      void setBluetoothPowered(value)
    },
  })
}

export function SubviewHeader() {
  return (
    <box
      orientation={1}
      visible={createComputed(() => activeView() !== "main")}
    >
      <box visible={createComputed(() => activeView() === "wifi")}>
        <With value={createComputed(() => wifiPromptSsid() ?? "Wi-Fi")}>
          {(title: string) => (
            <DesktopNodeView
              node={PanelHeader({
                id: "settings-wifi-header",
                family: "settings",
                title,
                back: true,
                controls: [wifiPowerSwitch()],
                onBack: onWifiBack,
              })}
            />
          )}
        </With>
      </box>
      <box visible={createComputed(() => activeView() === "bluetooth")}>
        <DesktopNodeView
          node={PanelHeader({
            id: "settings-bluetooth-header",
            family: "settings",
            title: "Bluetooth",
            back: true,
            controls: [bluetoothPowerSwitch()],
            onBack: back,
          })}
        />
      </box>
    </box>
  )
}
