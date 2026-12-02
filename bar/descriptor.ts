/**
 * The bar-layout descriptor emitter (REQ-029).
 *
 * The Icon Workbench may not import the bar (apps do not depend on apps), so
 * the bar writes its REAL layout as DATA to
 * `$XDG_STATE_HOME/ags/bar-layout.json`. The document is built FROM
 * `icon-consumer.yaml` plus the live readings (`bar/manifest-descriptor.ts`);
 * `BAR_LAYOUT_TABLE` supplies placement/order only. It carries the current
 * resolved state.
 *
 * The write is atomic (`./descriptor-write`). The document is refreshed while
 * the bar runs (reactive readings plus a one-minute clock heartbeat), so the
 * workbench opens on the "as-is now" view rather than the boot snapshot.
 *
 * This module is the APP binding (GLib/AGS); the table and writer are pure.
 */

import GLib from "gi://GLib?version=2.0"
import { createEffect, createState } from "ags"
import type { AudioPanelBinding } from "../audio/AudioPopup"
import { projectBarIndicators } from "../audio/presentation/bar-indicators"
import { domainEvents } from "ags-platform/adapters/event-bus"
import { preferences } from "ags-platform/adapters/preferences"
import { isTopBarControls } from "../domain/recording-presentation"
import { createBatteryReadModel } from "../domains/battery/astal"
import { createNetworkReadModel } from "../domains/network/astal"
import { createBluetoothReadModel } from "../domains/bluetooth/astal"
import {
  connectState,
  deviceInfo,
  wifiEnabled,
  wifiNetworks,
} from "../services/wifi-service"
import { getConfig, lastResult, lastRunAt } from "../services/speedtest-service"
import { powerProfiles, activeProfileIndex } from "../services/power-service"
import {
  activeProfileOf,
  profilesForMode,
  resolveMode,
} from "../components/battery/presentation"
import { brightness } from "../settings-panel/brightness"
import { activeView, panelVisible } from "../settings-panel/state"
import { wifiPopupVisible } from "../components/wifi/state"
import { settingsOpen as wifiSettingsOpen } from "../components/wifi/wifi-panel-state"
import { bluetoothPopupVisible } from "../components/bluetooth/state"
import { batteryPopupVisible } from "../components/battery/state"
import { popupVisible as audioVisible } from "../audio/ui-state"
import {
  settingsOpen as audioSettingsOpen,
  trayPopupVisible,
} from "../audio/panel-state"
import { mediaWidgetEnabled } from "../settings/state"
import { tray, visibleTrayItems } from "../lib/status-notifier"
import { formatClockTime, formatDate } from "./clock"
import { WORKSPACE_COUNT, focusedWorkspaceId } from "./widgets/workspaces"
import { recordingState } from "./widgets/recording"
import { type LayoutState } from "./layout-table"
import { buildManifestDescriptor } from "./manifest-descriptor"
import { hostOpenSnapshot } from "./manifest-panel-state"
import { CONSUMER_MANIFEST } from "./consumer"
import {
  atomicWriteJson,
  barLayoutPath,
  type AtomicFileSystem,
} from "./descriptor-write"

/** The refresh debounce: coalesce bursts (battery + Wi-Fi + audio, one frame). */
const WRITE_DEBOUNCE_MS = 200

/** The clock heartbeat: only the text changes while nothing else does. */
const CLOCK_HEARTBEAT_SECONDS = 60

/** The runtime `$XDG_STATE_HOME` (with the standard fallback). */
export function descriptorStateHome(): string {
  return GLib.getenv("XDG_STATE_HOME") || `${GLib.get_home_dir()}/.local/state`
}

/** The descriptor path: `$XDG_STATE_HOME/ags/bar-layout.json`. */
export function descriptorPath(): string {
  return barLayoutPath(descriptorStateHome())
}

/** The GLib implementation of the injected atomic-write seam. */
const glibFileSystem: AtomicFileSystem = {
  mkdirp(dir) {
    const status = GLib.mkdir_with_parents(dir, 0o755)
    if (status !== 0) throw new Error(`cannot create ${dir} (g_mkdir_with_parents=${status})`)
  },
  write(path, text) {
    if (!GLib.file_set_contents(path, text)) throw new Error(`cannot write ${path}`)
  },
  rename(from, to) {
    if (GLib.rename(from, to) !== 0) throw new Error(`cannot rename ${from} -> ${to}`)
  },
  remove(path) {
    GLib.unlink(path)
  },
}

/**
 * The live reading source. The descriptor emitter and the generic manifest
 * panel host share ONE snapshot function, so a manifest-only panel resolves the
 * same values the emitted descriptor carries (REQ-156).
 */
export interface BarStateSource {
  read(): LayoutState
}

/**
 * Build the live `LayoutState` source: the read models, the tray/recording
 * states and the one snapshot projection. Call once per app; the returned
 * `read()` is cheap and reactive when called inside an effect.
 */
export function createBarStateSource(audio: AudioPanelBinding): BarStateSource {
  const battery = createBatteryReadModel()
  const network = createNetworkReadModel()
  const bluetooth = createBluetoothReadModel()
  const controls = preferences.get("capture-tool", "recording_controls", "top-bar")

  const [trayCount, setTrayCount] = createState(visibleTrayItems().length)
  const [recording, setRecording] = createState<"idle" | "recording" | "paused">("idle")

  const refreshTray = (): void => setTrayCount(visibleTrayItems().length)
  tray.connect("item-added", refreshTray)
  tray.connect("item-removed", refreshTray)

  domainEvents.subscribe("capture.state", (_topic, payload) => {
    setRecording(recordingState(payload as Record<string, unknown>))
  })
  domainEvents.onRestart(() => setRecording("idle"))

  return {
    read: () =>
      snapshotReadings(audio, { battery, network, bluetooth }, trayCount(), recording(), controls),
  }
}

/**
 * Start the live emitter: one snapshot at startup, then a debounced rewrite
 * whenever any reading the descriptor carries moves (plus the clock heartbeat).
 * The returned source is shared with the generic manifest panel host.
 */
export function startBarLayoutEmitter(audio: AudioPanelBinding): BarStateSource {
  const state = createBarStateSource(audio)

  let pending: number | null = null
  const write = (): void => {
    pending = null
    try {
      atomicWriteJson(
        descriptorPath(),
        buildManifestDescriptor(state.read(), CONSUMER_MANIFEST, hostOpenSnapshot()),
        glibFileSystem,
      )
    } catch (error) {
      // Best effort: a descriptor failure must never take the bar down.
      console.error(`ags-bar: bar-layout.json not written: ${String(error)}`)
    }
  }
  const schedule = (): void => {
    if (pending !== null) return
    pending = GLib.timeout_add(GLib.PRIORITY_DEFAULT, WRITE_DEBOUNCE_MS, () => {
      write()
      return false
    })
  }

  // The reactive half: reading these accessors subscribes the effect to every
  // reading the descriptor carries, including the generic host's open flags.
  createEffect(() => {
    state.read()
    hostOpenSnapshot()
    schedule()
  })

  // The clock text is not a state the effect should rewrite the file for every
  // second; one heartbeat per minute keeps it current.
  GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, CLOCK_HEARTBEAT_SECONDS, () => {
    schedule()
    return true
  })

  return state
}

interface ReadModels {
  readonly battery: ReturnType<typeof createBatteryReadModel>
  readonly network: ReturnType<typeof createNetworkReadModel>
  readonly bluetooth: ReturnType<typeof createBluetoothReadModel>
}

/** Read every live source once and project it into the descriptor's shape. */
function snapshotReadings(
  audio: AudioPanelBinding,
  models: ReadModels,
  trayCount: number,
  recording: "idle" | "recording" | "paused",
  controls: () => unknown,
): LayoutState {
  const model = audio.model()
  const indicators = projectBarIndicators(model)
  const battery = models.battery()
  const network = models.network()
  const bluetooth = models.bluetooth()
  const wifi = connectState()
  const networks = wifiNetworks()
  const activeWifi = networks.find((entry) => entry.connected) ?? null
  const connectedDevice = bluetooth.devices.find((device) => device.connected) ?? null
  const info = deviceInfo()
  const track = model.playingRows[0] ?? null
  const config = getConfig()
  const result = lastResult()
  const activePower = activeProfileOf(powerProfiles(), activeProfileIndex())
  const activeMode =
    activePower === null ? null : resolveMode(activePower.profile.tier).mode
  const variants =
    activePower === null
      ? []
      : profilesForMode(resolveMode(activePower.profile.tier), powerProfiles()).map(
          (entry) => entry.profile.name,
        )

  return {
    clock: formatClockTime(),
    date: formatDate(),
    workspaces: { count: WORKSPACE_COUNT, active: focusedWorkspaceId() },
    media: {
      enabled: mediaWidgetEnabled(),
      playing: model.playingRows.length,
      title: track?.title || track?.appName || "",
      artist: track?.artist ?? "",
      shuffle: track?.shuffle ?? false,
      loop: track?.loop ?? "none",
    },
    tray: { count: trayCount },
    recording: { active: recording !== "idle" && isTopBarControls(controls()) },
    battery,
    audio: { present: model.preferredOutput !== null, indicators },
    network,
    bluetooth: { powered: bluetooth.powered },
    panel: {
      wifi: {
        enabled: wifiEnabled(),
        phase: wifi.phase,
        connected: activeWifi !== null,
        ssid: activeWifi?.ssid ?? null,
        strength: activeWifi?.strength ?? 0,
        ip: info.ip ?? null,
        mac: info.mac ?? null,
        nearby: networks.filter((entry) => !entry.connected && !entry.saved).length,
      },
      bluetooth: {
        powered: bluetooth.powered,
        connected: connectedDevice !== null,
        alias: connectedDevice?.alias ?? null,
        name: connectedDevice?.name ?? null,
        battery: connectedDevice?.battery ?? 0,
        address: bluetooth.adapterAddress === "" ? null : bluetooth.adapterAddress,
        paired: bluetooth.devices.filter((device) => device.paired).length,
        nearby: bluetooth.devices.filter((device) => !device.paired).length,
      },
      volume: { muted: indicators.output.muted, level: indicators.output.level },
      brightness: brightness(),
    },
    panels: {
      settingsOpen: panelVisible(),
      wifiOpen: wifiPopupVisible(),
      bluetoothOpen: bluetoothPopupVisible(),
      batteryOpen: batteryPopupVisible(),
      audioOpen: audioVisible(),
      trayOpen: trayPopupVisible(),
      audioSettingsOpen: audioSettingsOpen(),
      wifiSpeedtestOpen: wifiSettingsOpen(),
    },
    settingsView: activeView(),
    power: {
      activeProfile: activePower?.profile.name ?? null,
      mode: activeMode,
      variants,
    },
    speedtest: {
      runOnConnect: config.run_on_connect,
      notifyOnTest: config.notify_on_test,
      intervalMs: config.interval_ms,
      lastDownMbps: result?.down_mbps ?? null,
      lastUpMbps: result?.up_mbps ?? null,
      latencyMs: result?.latency_ms ?? null,
      lastRunAtMs: lastRunAt(),
    },
  }
}
