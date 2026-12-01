// GENERATED FILE — do not edit by hand.
//
// Produced by `node scripts/gen-bar-manifest.mjs` (REQ-154). The generator
// walks `bar/layout-table.ts` + `bar/capabilities.ts` and the bundled
// `icons.json`; `node scripts/gen-bar-manifest.mjs --check` fails when this
// file or `icon-consumers.yaml` drifts. Regenerate both together.
import type { IconGroupDecl } from "./bar-manifest.ts"

export const ICON_GROUPS: readonly IconGroupDecl[] = [
  { name: "app-icons", states: [] },
  {
    name: "battery",
    states: [
      "charging-0",
      "charging-100",
      "charging-25",
      "charging-50",
      "charging-75",
      "discharging-0",
      "discharging-100",
      "discharging-25",
      "discharging-50",
      "discharging-75",
      "plugged",
    ],
  },
  {
    name: "bluetooth",
    states: [
      "bluetooth-off",
      "bluetooth-on",
    ],
  },
  { name: "brightness", states: [] },
  { name: "btop", states: [] },
  { name: "media-controls", states: [] },
  { name: "media-transport", states: [] },
  { name: "media-transport-panel", states: [] },
  {
    name: "microphone",
    states: [
      "microphone-mic-off",
      "microphone-mic-on",
    ],
  },
  {
    name: "network",
    states: [
      "ethernet-connected",
      "ethernet-no-internet",
      "ethernet-not-connected",
      "wifi-full",
      "wifi-high",
      "wifi-low",
      "wifi-medium",
      "wifi-no-internet",
      "wifi-not-connected",
    ],
  },
  {
    name: "power-menu",
    states: [
      "default",
    ],
  },
  {
    name: "power-mode",
    states: [
      "power-mode-balanced",
      "power-mode-performance",
      "power-mode-powersave",
    ],
  },
  {
    name: "settings",
    states: [
      "default",
    ],
  },
  { name: "settings-panel", states: [] },
  { name: "thunderbird", states: [] },
  { name: "tray", states: [] },
  {
    name: "volume",
    states: [
      "volume-low",
      "volume-lowest",
      "volume-max",
      "volume-medium",
      "volume-muted",
    ],
  },
]
