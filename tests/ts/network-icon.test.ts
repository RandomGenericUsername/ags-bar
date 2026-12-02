import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  networkEthernetStateKey,
  networkLabel,
  networkSlotId,
  networkWifiStateKey,
  networkWifiStatusStateKey,
  type NetworkReading,
} from "../../lib/network-icon.ts"

/**
 * The network families mapping, pinned (dotfiles-assets v1.5.0).
 *
 * The retired `network` group is split into `wifi` (signal), `wifi-status`
 * (bar-only status) and `ethernet`. The bar has ONE network position, so
 * `networkSlotId` chooses which declared manifest slot it draws, and each
 * family owns its state-key function.
 */
function reading(overrides: Partial<NetworkReading> = {}): NetworkReading {
  return { wifi: null, wired: null, connectivity: 0, ...overrides }
}

function wifi(strength: number, connectivity = 0): NetworkReading {
  return reading({ wifi: { enabled: true, state: 100, strength }, connectivity })
}

describe("networkSlotId — the active family", () => {
  it("draws the wifi slot for an activated, online wifi link", () => {
    assert.equal(networkSlotId(wifi(90)), "bar-network")
    assert.equal(networkSlotId(wifi(90, 3)), "bar-network")
    // NONE(0) means the check is disabled, not "no internet".
    assert.equal(networkSlotId(wifi(90, 0)), "bar-network")
  })

  it("draws wifi-status for radio-off / not-activated / no-internet", () => {
    assert.equal(
      networkSlotId(reading({ wifi: { enabled: false, state: 100, strength: 90 } })),
      "bar-network-wifi-status",
    )
    assert.equal(
      networkSlotId(reading({ wifi: { enabled: true, state: 30, strength: 90 } })),
      "bar-network-wifi-status",
    )
    assert.equal(networkSlotId(wifi(90, 2)), "bar-network-wifi-status")
    assert.equal(networkSlotId(wifi(90, 1)), "bar-network-wifi-status")
  })

  it("draws the ethernet slot whenever a wired device is present", () => {
    assert.equal(networkSlotId(reading({ wired: { state: 100 } })), "bar-network-ethernet")
    assert.equal(networkSlotId(reading({ wired: { state: 30 } })), "bar-network-ethernet")
  })

  it("falls back to wifi-status with no device", () => {
    assert.equal(networkSlotId(reading()), "bar-network-wifi-status")
  })
})

describe("the per-family state keys", () => {
  it("wifi strength uses the one v1.5.0 ladder (75/50/25)", () => {
    assert.equal(networkWifiStateKey(wifi(90)), "full")
    assert.equal(networkWifiStateKey(wifi(75)), "full")
    assert.equal(networkWifiStateKey(wifi(50)), "high")
    assert.equal(networkWifiStateKey(wifi(25)), "medium")
    assert.equal(networkWifiStateKey(wifi(10)), "low")
  })

  it("wifi-status is no-internet / not-connected", () => {
    assert.equal(networkWifiStatusStateKey(wifi(90, 2)), "no-internet")
    assert.equal(networkWifiStatusStateKey(wifi(90, 1)), "no-internet")
    assert.equal(
      networkWifiStatusStateKey(reading({ wifi: { enabled: false, state: 100, strength: 90 } })),
      "not-connected",
    )
    assert.equal(networkWifiStatusStateKey(reading()), "not-connected")
  })

  it("ethernet is connected / no-internet / not-connected", () => {
    assert.equal(networkEthernetStateKey(reading({ wired: { state: 100 } })), "connected")
    assert.equal(
      networkEthernetStateKey(reading({ wired: { state: 100 }, connectivity: 2 })),
      "no-internet",
    )
    assert.equal(networkEthernetStateKey(reading({ wired: { state: 30 } })), "not-connected")
    assert.equal(networkEthernetStateKey(reading()), "not-connected")
  })
})

describe("networkLabel", () => {
  it("is empty on wifi, names ethernet, and says none", () => {
    assert.equal(networkLabel(wifi(90)), "")
    assert.equal(networkLabel(reading({ wired: { state: 100 } })), "Ethernet")
    assert.equal(networkLabel(reading()), "No network")
  })
})
