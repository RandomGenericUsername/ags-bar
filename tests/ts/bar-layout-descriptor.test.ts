import assert from "node:assert/strict"
import { test } from "node:test"
import { DEFAULT_LAYOUT } from "../../bar/layout.default.ts"
import {
  BAR_LAYOUT_TABLE,
  DESCRIPTOR_VERSION,
  DEFAULT_BAR_ICON_SIZE,
  PANEL_ICON_SIZE,
  SETTINGS_PANEL_ID,
  buildBarDescriptor,
  buildDescriptor,
  buildPanelDescriptor,
  widgetIconByStateKey,
  widgetIconByVariant,
  widgetIconSize,
  type BarDescriptorEntry,
  type LayoutState,
} from "../../bar/layout-table.ts"

/**
 * REQ-029: the descriptor is the workbench contract AND the single-table proof.
 *
 * The rendered bar (`DEFAULT_LAYOUT`) and the emitted descriptor both derive
 * from `BAR_LAYOUT_TABLE`, so these tests pin the ordering, the conditional
 * rules, the current state keys and the real settings-panel rows.
 */

function sampleState(): LayoutState {
  return {
    clock: "20:14",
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

function withState(patch: (state: LayoutState) => LayoutState): LayoutState {
  return patch(sampleState())
}

function renderedIds(): string[] {
  return [
    ...(DEFAULT_LAYOUT.sections.start ?? []),
    ...(DEFAULT_LAYOUT.sections.center ?? []),
    ...(DEFAULT_LAYOUT.sections.end ?? []),
  ].map((entry) => entry.id)
}

function entryByKind(entries: readonly BarDescriptorEntry[], kind: string): BarDescriptorEntry {
  const entry = entries.find((candidate) => candidate.kind === kind)
  assert.ok(entry, `descriptor has no "${kind}" entry`)
  return entry
}

test("descriptor is versioned and carries bar + panel", () => {
  const descriptor = buildDescriptor(sampleState())
  assert.equal(DESCRIPTOR_VERSION, 1)
  assert.equal(descriptor.version, 1)
  assert.ok(Array.isArray(descriptor.bar))
  assert.equal(descriptor.panel.id, SETTINGS_PANEL_ID)
  assert.ok(descriptor.panel.rows.length > 0)
  // A config file is JSON by contract: the writer serialises this object.
  assert.equal(JSON.parse(JSON.stringify(descriptor)).version, 1)
})

test("the rendered layout and the bar descriptor derive from ONE table", () => {
  // The bar renders exactly the table's ids, section by section, in order.
  assert.deepEqual(renderedIds(), BAR_LAYOUT_TABLE.map((row) => row.id))
  assert.equal(new Set(renderedIds()).size, renderedIds().length)

  // With every conditional visible, the descriptor is the same rows, in the
  // same order, with the same kind/slot. No second list can drift.
  const entries = buildBarDescriptor(sampleState())
  assert.equal(entries.length, BAR_LAYOUT_TABLE.length)
  for (const [index, row] of BAR_LAYOUT_TABLE.entries()) {
    assert.equal(entries[index]?.kind, row.kind, `row ${row.id} kind`)
    if (row.slot !== undefined) {
      assert.equal(
        (entries[index] as { slot?: string }).slot,
        row.slot,
        `row ${row.id} slot`,
      )
    }
  }
})

test("the table preserves the real render order", () => {
  assert.deepEqual(BAR_LAYOUT_TABLE.map((row) => row.id), [
    "workspaces",
    "clock",
    "media-strip",
    "tray",
    "recording",
    "audio-output",
    "audio-mic",
    "battery",
    "bluetooth",
    "network",
    "btop",
    "thunderbird",
    "settings",
    "power-menu",
  ])
  assert.deepEqual(
    BAR_LAYOUT_TABLE.map((row) => row.section),
    [
      "start",
      "center",
      "end",
      "end",
      "end",
      "end",
      "end",
      "end",
      "end",
      "end",
      "end",
      "end",
      "end",
      "end",
    ],
  )
})

test("the wire shape matches the workbench contract", () => {
  const descriptor = buildDescriptor(sampleState())
  const bar = descriptor.bar

  assert.deepEqual(bar[0], { kind: "workspaces", inert: true })
  assert.deepEqual(bar[1], { kind: "clock", text: "20:14", inert: true })

  const battery = bar.find(
    (entry) => "slot" in entry && entry.slot === "bar-battery",
  ) as unknown as {
    slot: string
    group: string
    surface: string
    stateKey: string
    iconSize: number
  }
  assert.equal(battery.group, "battery")
  assert.equal(battery.surface, "wallpaper")
  assert.equal(battery.stateKey, "discharging-75")
  assert.equal(battery.iconSize, 36)

  const audio = entryByKind(bar, "audio")
  assert.deepEqual(audio, {
    kind: "audio",
    slot: "bar-audio",
    group: "volume",
    surface: "wallpaper",
    stateKey: "volume-medium",
  })

  const opener = entryByKind(bar, "panel-opener")
  assert.deepEqual(opener, {
    kind: "panel-opener",
    slot: "bar-settings",
    target: "settings-panel",
    group: "settings",
    surface: "wallpaper",
    stateKey: "default",
  })
})

test("conditional widgets appear only when the bar shows them", () => {
  const hidden = withState((state) => ({
    ...state,
    media: { enabled: false, playing: 0 },
    tray: { count: 0 },
    recording: { active: false },
    audio: { present: false, indicators: { ...state.audio.indicators, mic: { variant: "mic-on", live: false } } },
    battery: { ...state.battery, isPresent: false },
  }))
  const kinds = buildBarDescriptor(hidden).map((entry) => entry.kind)
  assert.ok(!kinds.includes("media"))
  assert.ok(!kinds.includes("tray"))
  assert.ok(!kinds.includes("recording"))
  assert.ok(!kinds.includes("audio"))
  // The unconditionally-mounted icons remain.
  for (const kind of ["workspaces", "clock", "icon", "panel-opener"]) {
    assert.ok(kinds.includes(kind as never), `missing ${kind}`)
  }
  const slots = buildBarDescriptor(hidden).flatMap((entry) =>
    "slot" in entry ? [entry.slot] : [],
  )
  assert.ok(!slots.includes("bar-mic"))
  assert.ok(!slots.includes("bar-battery"))

  // ...and each returns when its real condition holds.
  const shown = buildBarDescriptor(withState((state) => state))
  const shownSlots = shown.flatMap((entry) => ("slot" in entry ? [entry.slot] : []))
  for (const slot of ["bar-media", "bar-tray", "bar-recording", "bar-audio", "bar-mic", "bar-battery"]) {
    assert.ok(shownSlots.includes(slot), `missing ${slot}`)
  }
})

test("the clock text is the current text, not a constant", () => {
  const early = buildBarDescriptor(withState((state) => ({ ...state, clock: "09:05" })))
  const late = buildBarDescriptor(withState((state) => ({ ...state, clock: "20:14" })))
  assert.equal((entryByKind(early, "clock") as { text: string }).text, "09:05")
  assert.equal((entryByKind(late, "clock") as { text: string }).text, "20:14")
})

test("icon state keys are the CURRENT readings", () => {
  const charging = buildBarDescriptor(withState((state) => ({
    ...state,
    battery: { ...state.battery, percentage: 0.6, charging: true },
  })))
  const battery = charging.find(
    (entry) => "slot" in entry && entry.slot === "bar-battery",
  ) as { stateKey: string }
  assert.equal(battery.stateKey, "charging-50")

  const muted = buildBarDescriptor(withState((state) => ({
    ...state,
    audio: {
      ...state.audio,
      indicators: {
        ...state.audio.indicators,
        output: { variant: "muted", level: 0.2, muted: true },
      },
    },
  })))
  assert.equal((entryByKind(muted, "audio") as { stateKey: string }).stateKey, "volume-muted")

  const micOff = buildBarDescriptor(withState((state) => ({
    ...state,
    audio: {
      ...state.audio,
      indicators: {
        ...state.audio.indicators,
        mic: { variant: "mic-off", live: true },
      },
    },
  })))
  const mic = micOff.find((entry) => "slot" in entry && entry.slot === "bar-mic")
  assert.equal((mic as { stateKey: string }).stateKey, "microphone-mic-off")

  const offline = buildBarDescriptor(withState((state) => ({
    ...state,
    network: { wifi: { enabled: false, state: 30, strength: 0 }, wired: null, connectivity: 0 },
    bluetooth: { powered: false },
  })))
  const keys = new Map(
    offline.flatMap((entry) =>
      "slot" in entry && "stateKey" in entry ? [[entry.slot, entry.stateKey]] : [],
    ),
  )
  assert.equal(keys.get("bar-network"), "wifi-not-connected")
  assert.equal(keys.get("bar-bluetooth"), "bluetooth-off")
})

test("widget icon refs take their group/surface from the same table", () => {
  const batteryRef = widgetIconByStateKey("battery", () => "discharging-75")
  assert.equal(batteryRef.group, "battery")
  assert.equal(batteryRef.surface, "wallpaper")
  assert.equal(batteryRef.variant(undefined), "discharging-75")
  assert.equal(widgetIconSize("battery"), 36)
  assert.equal(widgetIconSize("network"), DEFAULT_BAR_ICON_SIZE)

  const settingsRef = widgetIconByVariant("settings", () => "default")
  assert.equal(settingsRef.group, "settings")
  assert.equal(settingsRef.surface, "wallpaper")

  // The descriptor row and the widget ref name the same address.
  const batteryEntry = buildBarDescriptor(sampleState()).find(
    (entry) => "slot" in entry && entry.slot === "bar-battery",
  ) as { group: string; surface: string }
  assert.equal(batteryEntry.group, batteryRef.group)
  assert.equal(batteryEntry.surface, batteryRef.surface)
})

test("the panel section is the real settings-panel MainView order", () => {
  const panel = buildPanelDescriptor(sampleState())
  assert.equal(panel.id, SETTINGS_PANEL_ID)
  assert.deepEqual(panel.rows.map((row) => row.label), [
    "Wi-Fi",
    "Bluetooth",
    "Hyprmod",
    "Display",
    "Sound",
  ])
  assert.deepEqual(panel.rows.map((row) => row.slot), [
    "panel-wifi",
    "panel-bluetooth",
    "panel-hyprmod",
    "panel-display",
    "panel-audio",
  ])
  for (const row of panel.rows) {
    assert.equal(row.kind, "row")
    assert.equal(row.surface, "dark-glass")
    assert.equal(row.iconSize, PANEL_ICON_SIZE)
    assert.notEqual(row.stateKey, "")
  }
})

test("panel rows carry current connectivity/audio state", () => {
  const rows = buildPanelDescriptor(sampleState()).rows
  const wifi = rows.find((row) => row.slot === "panel-wifi")
  assert.equal(wifi?.stateKey, "wifi-signal-full")
  assert.equal(wifi?.sub, "garuda-5G · 82%")
  assert.equal(rows.find((row) => row.slot === "panel-bluetooth")?.stateKey, "bluetooth")

  const off = buildPanelDescriptor(withState((state) => ({
    ...state,
    panel: {
      ...state.panel,
      wifi: { enabled: false, phase: "idle", connected: false, ssid: null, strength: 0 },
      bluetooth: { powered: false, connected: false, alias: null, name: null, battery: 0 },
      volume: { muted: true, level: 0.4 },
    },
  }))).rows
  assert.equal(off.find((row) => row.slot === "panel-wifi")?.stateKey, "wifi-off")
  assert.equal(off.find((row) => row.slot === "panel-wifi")?.sub, "Off")
  assert.equal(off.find((row) => row.slot === "panel-bluetooth")?.stateKey, "bluetooth-off")
  assert.equal(off.find((row) => row.slot === "panel-bluetooth")?.sub, "Off")
  assert.equal(off.find((row) => row.slot === "panel-audio")?.stateKey, "volume-muted")
  assert.equal(off.find((row) => row.slot === "panel-audio")?.sub, "Muted")
})
