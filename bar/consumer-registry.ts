/**
 * The bar's consumer-registry: the ONE code seam the manifest names.
 *
 * `icon-consumer.yaml` names state/value/condition/action FUNCTIONS; this module
 * registers them by name. `scripts/gen-icon-consumer.mjs` writes the keys to
 * `consumer-registry.json`, and the tests run the platform's `lintConsumerNames`
 * over the manifest + registry — a typo is a test failure, not a blank glyph
 * (doc 118 §4).
 *
 * PURE: no GTK, no AGS, no I/O. Every function maps a `LayoutState` snapshot,
 * which is the same shape the descriptor emitter resolves against. Actions are
 * the one EMPTY bucket in this phase: the bar's panels still render from their
 * own components (phase 2 moves them onto the manifest and wires handlers).
 */

import type { LayoutState } from "./layout-table.ts"
import {
  microphoneStateKey,
  volumeStateKey,
} from "../audio/presentation/bar-indicators.ts"
import { batteryStateKey } from "../components/battery/battery-icon.ts"
import { formatBatteryTime } from "../components/battery/presentation.ts"
import { bluetoothStateKey } from "../lib/bluetooth-icon.ts"
import {
  mediaPlayStateKey,
  mediaRepeatStateKey,
  mediaShuffleStateKey,
} from "../lib/media-icons.ts"
import {
  networkEthernetStateKey,
  networkWifiStateKey,
  networkWifiStatusStateKey,
} from "../lib/network-icon.ts"
import { wifiRadioStateKey, wifiSignalStateKey } from "../lib/wifi-signal.ts"

/** A registered state function: snapshot → icon state key. */
export type StateFn = (state: LayoutState) => string

/** A registered value function: snapshot → the element's live value. */
export type ValueFn = (state: LayoutState) => string | number | boolean

/** A registered condition: snapshot → visibility. */
export type ConditionFn = (state: LayoutState) => boolean

/**
 * A registered action. EMPTY in phase 1: the live panels are still app
 * components, so their handlers are not yet addressed from the manifest. Phase
 * 2 (panel rendering from the manifest) fills this map; the artifact keeps the
 * bucket so the schema is stable.
 */
export type ActionFn = () => void

function percent(level: number): number {
  return Math.round(Math.max(0, Math.min(1, level)) * 100)
}

/** The state-key functions the manifest's `state` fields name. */
export const STATE_FNS: Readonly<Record<string, StateFn>> = Object.freeze({
  volumeStateKey: (s) => volumeStateKey(s.panel.volume.muted, s.panel.volume.level),
  microphoneStateKey: (s) => microphoneStateKey(s.audio.indicators.mic.variant),
  batteryStateKey: (s) => batteryStateKey(s.battery.percentage, s.battery.charging),
  bluetoothStateKey: (s) => bluetoothStateKey(s.bluetooth.powered),
  networkWifiStateKey: (s) => networkWifiStateKey(s.network),
  networkWifiStatusStateKey: (s) => networkWifiStatusStateKey(s.network),
  networkEthernetStateKey: (s) => networkEthernetStateKey(s.network),
  mediaPlayStateKey: (s) => mediaPlayStateKey(s.media.playing > 0),
  mediaShuffleStateKey: (s) => mediaShuffleStateKey(s.media.shuffle),
  mediaRepeatStateKey: (s) => mediaRepeatStateKey(s.media.loop),
  wifiSignalStateKey: (s) => wifiSignalStateKey(s.panel.wifi.strength),
  wifiRadioStateKey: (s) => wifiRadioStateKey(s.panel.wifi.enabled),
})

/**
 * The open-state flags a panel trigger/visibility reads. The app sets one per
 * surface while it is up (`LayoutState.panels`); the platform treats
 * `trigger.open` as a registered state, so they live in the states bucket.
 */
export const OPEN_FLAGS = Object.freeze([
  "settingsOpen",
  "wifiOpen",
  "bluetoothOpen",
  "batteryOpen",
  "audioOpen",
  "trayOpen",
  "audioSettingsOpen",
  "wifiSpeedtestOpen",
] as const)

/** The value functions the manifest's `value` fields name. */
export const VALUE_FNS: Readonly<Record<string, ValueFn>> = Object.freeze({
  brightnessPercent: (s) => s.panel.brightness,
  volumePercent: (s) => percent(s.panel.volume.level),
  volumeLevel: (s) =>
    s.panel.volume.muted ? "Muted" : String(percent(s.panel.volume.level)),
  micPercent: () => 0,
  mediaEnabled: (s) => s.media.enabled,
  wifiSsid: (s) => s.panel.wifi.ssid ?? "",
  wifiRowSubtitle: (s) => {
    const wifi = s.panel.wifi
    if (!wifi.enabled) return "Off"
    if (wifi.phase === "preparing" || wifi.phase === "activating") return "Connecting…"
    if (!wifi.connected || wifi.ssid === null) return "Not connected"
    return wifi.strength > 0 ? `${wifi.ssid} · ${wifi.strength}%` : wifi.ssid
  },
  wifiSavedSubtitle: (s) => (s.panel.wifi.connected ? "Saved" : ""),
  bluetoothRowSubtitle: (s) => {
    const bt = s.panel.bluetooth
    if (!bt.powered) return "Off"
    if (!bt.connected) return "Not connected"
    const label = bt.alias || bt.name
    if (!label) return "Not connected"
    return bt.battery > 0 ? `${label} · ${bt.battery}%` : label
  },
  bluetoothDeviceName: (s) => s.panel.bluetooth.alias || s.panel.bluetooth.name || "",
  bluetoothConnectedSubtitle: (s) =>
    s.panel.bluetooth.battery > 0 ? `Connected · ${s.panel.bluetooth.battery}%` : "Connected",
  batteryRemaining: (s) => {
    const time = formatBatteryTime(
      s.battery.charging ? s.battery.timeToFull : s.battery.timeToEmpty,
      s.battery.charging,
    )
    return time.primary !== "" ? time.primary : time.sub
  },
  speedtestRunOnConnect: (s) => s.speedtest.runOnConnect,
  speedtestNotify: (s) => s.speedtest.notifyOnTest,
  speedtestInterval: (s) => String(s.speedtest.intervalMs),
  powerVariant: (s) => s.power.activeProfile ?? "",
})

/** The condition functions the manifest's `visibleWhen`/`condition` fields name. */
export const CONDITION_FNS: Readonly<Record<string, ConditionFn>> = Object.freeze({
  settingsOpen: (s) => s.panels.settingsOpen,
  wifiOpen: (s) => s.panels.wifiOpen,
  bluetoothOpen: (s) => s.panels.bluetoothOpen,
  batteryOpen: (s) => s.panels.batteryOpen,
  audioOpen: (s) => s.panels.audioOpen,
  trayOpen: (s) => s.panels.trayOpen,
  audioSettingsOpen: (s) => s.panels.audioSettingsOpen,
  wifiSpeedtestOpen: (s) => s.panels.wifiSpeedtestOpen,
  wifiConnected: (s) => s.panel.wifi.connected && s.panel.wifi.ssid !== null,
  wifiDisconnected: (s) => !(s.panel.wifi.connected && s.panel.wifi.ssid !== null),
  wifiDisabled: (s) => !s.panel.wifi.enabled,
  bluetoothConnected: (s) => s.panel.bluetooth.powered && s.panel.bluetooth.connected,
  bluetoothDisconnected: (s) =>
    !(s.panel.bluetooth.powered && s.panel.bluetooth.connected),
  bluetoothDisabled: (s) => !s.panel.bluetooth.powered,
  batteryPresent: (s) => s.battery.isPresent,
  wifiPageVisible: (s) => s.settingsView === "wifi" && s.panels.settingsOpen,
  bluetoothPageVisible: (s) => s.settingsView === "bluetooth" && s.panels.settingsOpen,
})

/** The action handlers (phase 2; see the type note above). */
export const ACTION_FNS: Readonly<Record<string, ActionFn>> = Object.freeze({})

/** Resolve a registered state function by manifest name. Throws on a typo. */
export function stateFn(name: string): StateFn {
  const fn = STATE_FNS[name]
  if (fn === undefined) throw new Error(`no registered state function "${name}"`)
  return fn
}

/** Resolve a registered value function by manifest name. Throws on a typo. */
export function valueFn(name: string): ValueFn {
  const fn = VALUE_FNS[name]
  if (fn === undefined) throw new Error(`no registered value function "${name}"`)
  return fn
}

/** Resolve a registered condition by manifest name. Throws on a typo. */
export function conditionFn(name: string): ConditionFn {
  const fn = CONDITION_FNS[name]
  if (fn === undefined) throw new Error(`no registered condition "${name}"`)
  return fn
}

/** Resolve a registered action by manifest name. Throws on a typo. */
export function actionFn(name: string): ActionFn {
  const fn = ACTION_FNS[name]
  if (fn === undefined) throw new Error(`no registered action "${name}"`)
  return fn
}
