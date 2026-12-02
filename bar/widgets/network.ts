/**
 * Network bar item (REQ-030).
 *
 * The kit's `IconSlot` renders the glyph/label/button; this file owns the read
 * model, the pure state-key/label mapping, the speed-test/open highlight and
 * the two app gestures (right-click `wifi-tui`).
 */

import { createComputed } from "ags"
import { launchScopedApp } from "../../lib/scopedLauncher"
import { overlays } from "../../kit/overlay"
import { resolveIcon } from "../../lib/icons"
import { manifestSlotIcon } from "../consumer"
import { isRunning as speedTestRunning } from "../../services/speedtest-service"
import { createNetworkReadModel } from "../../domains/network/astal"
import { wifiPopupVisible } from "../../components/wifi/state"
import {
  networkEthernetStateKey,
  networkLabel,
  networkSlotId,
  networkWifiStateKey,
  networkWifiStatusStateKey,
  type NetworkReading,
} from "../../lib/network-icon"
import type { BarItemBinding } from "../items"

// One position, three declared manifest slots: the reading selects the family.
const wifiIcon = manifestSlotIcon("bar-network", networkWifiStateKey)
const wifiStatusIcon = manifestSlotIcon("bar-network-wifi-status", networkWifiStatusStateKey)
const ethernetIcon = manifestSlotIcon("bar-network-ethernet", networkEthernetStateKey)

function activeNetworkIcon(reading: NetworkReading) {
  switch (networkSlotId(reading)) {
    case "bar-network-ethernet":
      return ethernetIcon
    case "bar-network-wifi-status":
      return wifiStatusIcon
    case "bar-network":
      return wifiIcon
  }
}

export function createNetworkBinding(pointerX: () => number | null): BarItemBinding {
  const reading = createNetworkReadModel()
  const source = createComputed(() => {
    const current = reading()
    return resolveIcon(activeNetworkIcon(current), current)
  })
  const label = () => {
    const text = networkLabel(reading())
    return text === "" ? null : text
  }

  return {
    className: "network-widget",
    icon: source,
    label,
    tooltip: () => "Wi-Fi",
    stateClass: () => {
      const classes = [
        speedTestRunning() ? "speedtesting" : "",
        wifiPopupVisible() ? "wifi-open" : "",
      ].filter(Boolean)
      return classes.length > 0 ? classes.join(" ") : null
    },
    activate: () => overlays.toggle("wifi", pointerX()),
    secondary: () => {
      void launchScopedApp("wifi-tui")
    },
  }
}
