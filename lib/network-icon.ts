/**
 * Network → the v1.5.0 network FAMILIES, and the bar label. PURE.
 *
 * The retired `network` group is split (doc 118 §7): Wi-Fi signal is `wifi`,
 * Wi-Fi status is `wifi-status` (bar-only, bare), wired is `ethernet`. The bar
 * has ONE network position, so the slot the bar draws is chosen from the live
 * reading (`networkSlotId`) and each family owns its own state key. The
 * manifest declares all three slots; the app picks the active one.
 *
 * Extracted from `bar/widgets/network.tsx`, where the mapping lived inline in
 * the view. Kept pure so it is testable without a desktop (`make test`).
 */

import { wifiSignalLevel } from "./wifi-signal.ts"

/** NMConnectivityState: NONE=0, PORTAL=1, LIMITED=2, FULL=3. */
const CONNECTIVITY_PORTAL = 1
const CONNECTIVITY_LIMITED = 2

/** NMDeviceState: ACTIVATED=100; anything below means not associated/unplugged. */
const DEVICE_STATE_ACTIVATED = 100

/** The Astal fields this mapping reads, as a plain shape (no GJS import). */
export interface WifiReading {
  enabled?: boolean
  state?: number
  strength: number
}
export interface WiredReading {
  state?: number
}
export interface NetworkReading {
  wifi: WifiReading | null
  wired: WiredReading | null
  connectivity: number
}

/** The manifest slot ids the bar's one network position can draw. */
export const NETWORK_WIFI_SLOT = "bar-network"
export const NETWORK_WIFI_STATUS_SLOT = "bar-network-wifi-status"
export const NETWORK_ETHERNET_SLOT = "bar-network-ethernet"

export type NetworkSlotId =
  | typeof NETWORK_WIFI_SLOT
  | typeof NETWORK_WIFI_STATUS_SLOT
  | typeof NETWORK_ETHERNET_SLOT

// NONE (0) means the connectivity check is disabled, not "no internet", so only
// LIMITED/PORTAL count as no-internet.
function hasNoInternet(connectivity: number): boolean {
  return connectivity === CONNECTIVITY_LIMITED || connectivity === CONNECTIVITY_PORTAL
}

function wifiActivated(wifi: WifiReading): boolean {
  return wifi.enabled !== false && (wifi.state ?? 0) === DEVICE_STATE_ACTIVATED
}

/** Which of the three declared network slots the bar draws right now. */
export function networkSlotId(reading: NetworkReading): NetworkSlotId {
  const { wifi, wired, connectivity } = reading
  if (wifi) {
    if (!wifiActivated(wifi)) return NETWORK_WIFI_STATUS_SLOT
    return hasNoInternet(connectivity) ? NETWORK_WIFI_STATUS_SLOT : NETWORK_WIFI_SLOT
  }
  if (wired) return NETWORK_ETHERNET_SLOT
  return NETWORK_WIFI_STATUS_SLOT
}

/**
 * The `wifi` state key for a reading (only meaningful while the bar draws the
 * `bar-network` slot; a not-connected reading still answers a legal key so the
 * descriptor never emits an empty one).
 */
export function networkWifiStateKey(reading: NetworkReading): string {
  const strength = reading.wifi?.strength ?? 0
  return wifiSignalLevel(strength)
}

/** The `wifi-status` state key: `no-internet` / `not-connected`. */
export function networkWifiStatusStateKey(reading: NetworkReading): string {
  const { wifi, connectivity } = reading
  if (wifi && wifiActivated(wifi) && hasNoInternet(connectivity)) return "no-internet"
  return "not-connected"
}

/** The `ethernet` state key: `connected` / `no-internet` / `not-connected`. */
export function networkEthernetStateKey(reading: NetworkReading): string {
  const wired = reading.wired
  if (wired === null || (wired.state ?? 0) !== DEVICE_STATE_ACTIVATED) {
    return "not-connected"
  }
  return hasNoInternet(reading.connectivity) ? "no-internet" : "connected"
}

/** The bar label: empty on Wi-Fi (the glyph carries it), "Ethernet" on wired. */
export function networkLabel(reading: NetworkReading): string {
  if (reading.wifi) return ""
  if (reading.wired) return "Ethernet"
  return "No network"
}
