import type { LayoutState } from "../../../bar/layout-table.ts"

/**
 * One fully-populated `LayoutState` fixture shared by the descriptor and
 * desktop-kit suites. Every conditional row is present, both radio states are
 * on, and the readings are the ones the descriptor test asserts.
 */
export function sampleLayoutState(): LayoutState {
  return {
    clock: "20:14",
    date: "2026-11-30",
    workspaces: { count: 5, active: 1 },
    media: { enabled: true, playing: 1 },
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
      },
      bluetooth: {
        powered: true,
        connected: true,
        alias: "Garuda Buds",
        name: "Garuda Buds",
        battery: 0,
      },
      volume: { muted: false, level: 0.6 },
    },
  }
}
