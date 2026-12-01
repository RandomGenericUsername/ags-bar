import type { LayoutState } from "../../../bar/layout-table.ts"

/**
 * One fully-populated `LayoutState` fixture shared by the descriptor and
 * desktop-kit suites. Every conditional row is present, both radio states are
 * on, one panel (the sound settings popover) is open, and the readings are the
 * ones the descriptor test asserts.
 */
export function sampleLayoutState(): LayoutState {
  return {
    clock: "20:14",
    date: "2026-11-30",
    workspaces: { count: 5, active: 1 },
    media: {
      enabled: true,
      playing: 1,
      title: "Blind Spot",
      artist: "Låpsley",
      shuffle: true,
      loop: "playlist",
    },
    tray: { count: 2 },
    recording: { active: true },
    battery: {
      percentage: 0.75,
      charging: false,
      isPresent: true,
      timeToFull: 0,
      timeToEmpty: 11_400,
    },
    audio: {
      present: true,
      indicators: {
        output: { variant: "medium", level: 0.6, muted: false },
        mic: { variant: "mic-on", live: true },
      },
    },
    network: {
      wifi: { enabled: true, state: 100, strength: 82 },
      wired: null,
      connectivity: 3,
    },
    bluetooth: { powered: true },
    panel: {
      wifi: {
        enabled: true,
        phase: "idle",
        connected: true,
        ssid: "garuda-5G",
        strength: 82,
        ip: "192.168.1.42",
        mac: "A4:83:E7:12:9C:04",
        nearby: 8,
      },
      bluetooth: {
        powered: true,
        connected: true,
        alias: "Garuda Buds",
        name: "Garuda Buds",
        battery: 76,
        address: "00:1A:7D:DA:71:13",
        paired: 3,
        nearby: 2,
      },
      volume: { muted: false, level: 0.6 },
      brightness: 64,
    },
    panels: {
      settingsOpen: true,
      wifiOpen: false,
      bluetoothOpen: false,
      batteryOpen: false,
      audioOpen: true,
      trayOpen: false,
      audioSettingsOpen: true,
      wifiSpeedtestOpen: false,
    },
    settingsView: "main",
    power: {
      activeProfile: "Balanced",
      mode: "Balanced",
      variants: ["Balanced", "Balanced++"],
    },
    speedtest: {
      runOnConnect: true,
      notifyOnTest: false,
      intervalMs: 900_000,
      lastDownMbps: 412,
      lastUpMbps: 38,
      latencyMs: 9,
      lastRunAtMs: 1_700_000_000_000,
    },
  }
}
