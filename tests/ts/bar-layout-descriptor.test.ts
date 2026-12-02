import assert from "node:assert/strict"
import { test } from "node:test"
import { DEFAULT_LAYOUT } from "../../bar/layout.default.ts"
import { sampleLayoutState } from "./fixtures/layout-state.ts"
import { CONSUMER_MANIFEST } from "./fixtures/consumer.ts"
import {
  BAR_LAYOUT_TABLE,
  DEFAULT_BAR_ICON_SIZE,
  PANEL_ICON_SIZE,
  SETTINGS_PANEL_ID,
  type LayoutState,
} from "../../bar/layout-table.ts"
import {
  DESCRIPTOR_VERSION,
  MEDIA_STRIP_SLOTS,
  buildBarDescriptor,
  buildManifestDescriptor,
  buildPanelDescriptor,
  type BarDescriptorEntry,
} from "../../bar/manifest-descriptor.ts"
import { manifestSlot, slotIcon, slotSize } from "../../bar/consumer-model.ts"

/**
 * REQ-029 + REQ-155: the descriptor is the workbench contract AND the
 * regen-equals proof that it was emitted FROM `icon-consumer.yaml`.
 *
 * The rendered bar (`DEFAULT_LAYOUT`) and the emitted descriptor both derive
 * from `BAR_LAYOUT_TABLE` placement; every icon address comes from the
 * manifest's slots, never from the table. These tests pin the ordering, the
 * conditional rules, the current state keys, the real settings-panel rows and
 * the manifest round-trip.
 */

function sampleState(): LayoutState {
  return sampleLayoutState()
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
  const descriptor = buildManifestDescriptor(sampleState(), CONSUMER_MANIFEST)
  assert.equal(DESCRIPTOR_VERSION, 1)
  assert.equal(descriptor.version, 1)
  assert.ok(Array.isArray(descriptor.bar))
  assert.equal(descriptor.panel.id, SETTINGS_PANEL_ID)
  assert.ok(descriptor.panel.rows.length > 0)
  // A config file is JSON by contract: the writer serialises this object.
  assert.equal(JSON.parse(JSON.stringify(descriptor)).version, 1)
})

test("the rendered layout and the bar descriptor derive from ONE placement table", () => {
  // The bar renders exactly the table's ids, section by section, in order.
  assert.deepEqual(renderedIds(), BAR_LAYOUT_TABLE.map((row) => row.id))
  assert.equal(new Set(renderedIds()).size, renderedIds().length)

  // With every conditional visible, the descriptor is the same rows, in the
  // same order, with the same kind/slot. No second list can drift.
  const entries = buildBarDescriptor(sampleState(), CONSUMER_MANIFEST)
  assert.equal(entries.length, BAR_LAYOUT_TABLE.length)
  for (const [index, row] of BAR_LAYOUT_TABLE.entries()) {
    assert.equal(entries[index]?.kind, row.kind, `row ${row.id} kind`)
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
})

test("EVERY bar icon address is a declared manifest slot (regen-equals)", () => {
  const entries = buildBarDescriptor(sampleState(), CONSUMER_MANIFEST)
  const declared = new Map(CONSUMER_MANIFEST.slots.map((slot) => [slot.id, slot]))
  for (const entry of entries) {
    if (!("slot" in entry) || entry.kind === "tray" || entry.kind === "recording") continue
    assert.ok(declared.has(entry.slot), `bar entry slot ${entry.slot} is not declared`)
    if (entry.kind === "media") {
      assert.deepEqual(
        entry.slots.map((slot) => slot.slot),
        [...MEDIA_STRIP_SLOTS],
      )
      for (const slot of entry.slots) {
        const declaredSlot = declared.get(slot.slot)
        assert.ok(declaredSlot, `media slot ${slot.slot} is not declared`)
        assert.equal(slot.group, declaredSlot.group)
        assert.equal(slot.surface, declaredSlot.surface)
      }
      continue
    }
    const declaredSlot = declared.get(entry.slot)
    assert.ok(declaredSlot)
    assert.equal((entry as { group: string }).group, declaredSlot.group)
    assert.equal((entry as { surface: string }).surface, declaredSlot.surface)
    const stateKey = (entry as { stateKey?: string }).stateKey
    if (stateKey !== undefined) {
      assert.notEqual(stateKey, "", `${entry.slot} emitted an empty state key`)
      if (declaredSlot.variant !== undefined) {
        assert.equal(stateKey, declaredSlot.variant)
      }
    }
  }
})

test("the wire shape matches the workbench contract", () => {
  const descriptor = buildManifestDescriptor(sampleState(), CONSUMER_MANIFEST)
  const bar = descriptor.bar

  assert.deepEqual(bar[0], { kind: "workspaces", count: 5, active: 1, inert: true })
  assert.deepEqual(bar[1], { kind: "clock", text: "20:14", date: "2026-11-30", inert: true })

  const media = bar.find((entry) => entry.kind === "media") as {
    slot: string
    slots: ReadonlyArray<{ group: string; surface: string; stateKey: string }>
  }
  assert.equal(media.slot, "bar-media")
  assert.deepEqual(
    media.slots.map((slot) => `${slot.group}/${slot.stateKey}@${slot.surface}`),
    [
      "app-icons/generic@dark-glass",
      "media/shuffle-active@wallpaper",
      "media/previous@wallpaper",
      "media/pause@wallpaper",
      "media/next@wallpaper",
      "media/repeat@wallpaper",
    ],
  )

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
    media: { ...state.media, enabled: false, playing: 0 },
    tray: { count: 0 },
    recording: { active: false },
    audio: { present: false, indicators: { ...state.audio.indicators, mic: { variant: "mic-on", live: false } } },
    battery: { ...state.battery, isPresent: false },
  }))
  const kinds = buildBarDescriptor(hidden, CONSUMER_MANIFEST).map((entry) => entry.kind)
  assert.ok(!kinds.includes("media"))
  assert.ok(!kinds.includes("tray"))
  assert.ok(!kinds.includes("recording"))
  assert.ok(!kinds.includes("audio"))
  // The unconditionally-mounted icons remain.
  for (const kind of ["workspaces", "clock", "icon", "panel-opener"]) {
    assert.ok(kinds.includes(kind as never), `missing ${kind}`)
  }
  const slots = buildBarDescriptor(hidden, CONSUMER_MANIFEST).flatMap((entry) =>
    "slot" in entry ? [entry.slot] : [],
  )
  assert.ok(!slots.includes("bar-mic"))
  assert.ok(!slots.includes("bar-battery"))

  // ...and each returns when its real condition holds.
  const shown = buildBarDescriptor(sampleState(), CONSUMER_MANIFEST)
  const shownSlots = shown.flatMap((entry) => ("slot" in entry ? [entry.slot] : []))
  for (const slot of ["bar-media", "bar-tray", "bar-recording", "bar-audio", "bar-mic", "bar-battery"]) {
    assert.ok(shownSlots.includes(slot), `missing ${slot}`)
  }
})

test("the clock text is the current text, not a constant", () => {
  const early = buildBarDescriptor(
    withState((state) => ({ ...state, clock: "09:05" })),
    CONSUMER_MANIFEST,
  )
  const late = buildBarDescriptor(
    withState((state) => ({ ...state, clock: "20:14" })),
    CONSUMER_MANIFEST,
  )
  assert.equal((entryByKind(early, "clock") as { text: string }).text, "09:05")
  assert.equal((entryByKind(late, "clock") as { text: string }).text, "20:14")
})

test("icon state keys are the CURRENT readings", () => {
  const charging = buildBarDescriptor(
    withState((state) => ({
      ...state,
      battery: { ...state.battery, percentage: 0.6, charging: true },
    })),
    CONSUMER_MANIFEST,
  )
  const battery = charging.find(
    (entry) => "slot" in entry && entry.slot === "bar-battery",
  ) as { stateKey: string }
  assert.equal(battery.stateKey, "charging-50")

  const muted = buildBarDescriptor(
    withState((state) => ({
      ...state,
      audio: {
        ...state.audio,
        indicators: {
          ...state.audio.indicators,
          output: { variant: "muted", level: 0.2, muted: true },
        },
      },
      // The descriptor resolves the shared volume key from the panel reading;
      // the live snapshot fills both from the same model (`descriptor.ts`).
      panel: { ...state.panel, volume: { muted: true, level: 0.2 } },
    })),
    CONSUMER_MANIFEST,
  )
  assert.equal((entryByKind(muted, "audio") as { stateKey: string }).stateKey, "volume-muted")

  const micOff = buildBarDescriptor(
    withState((state) => ({
      ...state,
      audio: {
        ...state.audio,
        indicators: {
          ...state.audio.indicators,
          mic: { variant: "mic-off", live: true },
        },
      },
    })),
    CONSUMER_MANIFEST,
  )
  const mic = micOff.find((entry) => "slot" in entry && entry.slot === "bar-mic")
  assert.equal((mic as { stateKey: string }).stateKey, "microphone-mic-off")

  const offline = buildBarDescriptor(
    withState((state) => ({
      ...state,
      network: { wifi: { enabled: false, state: 30, strength: 0 }, wired: null, connectivity: 0 },
      bluetooth: { powered: false },
    })),
    CONSUMER_MANIFEST,
  )
  const keys = new Map(
    offline.flatMap((entry) =>
      "slot" in entry && "stateKey" in entry ? [[entry.slot, entry.stateKey]] : [],
    ),
  )
  // The network position switches to its wifi-status family slot.
  assert.equal(keys.get("bar-network-wifi-status"), "not-connected")
  assert.equal(keys.get("bar-bluetooth"), "bluetooth-off")
})

test("widget icon refs take their group/surface from the manifest slot", () => {
  const batterySlot = manifestSlot(CONSUMER_MANIFEST, "bar-battery")
  const batteryRef = slotIcon<undefined>(batterySlot, () => "discharging-75")
  assert.equal(batteryRef.group, "battery")
  assert.equal(batteryRef.surface, "wallpaper")
  assert.equal(batteryRef.variant(undefined), "discharging-75")
  assert.equal(slotSize(batterySlot), 36)
  assert.equal(slotSize(manifestSlot(CONSUMER_MANIFEST, "bar-bluetooth")), DEFAULT_BAR_ICON_SIZE)

  const settingsRef = slotIcon<undefined>(manifestSlot(CONSUMER_MANIFEST, "bar-settings"))
  assert.equal(settingsRef.group, "settings")
  assert.equal(settingsRef.surface, "wallpaper")
  assert.equal(settingsRef.variant(undefined), "default")

  // The descriptor row and the widget ref name the same address.
  const batteryEntry = buildBarDescriptor(sampleState(), CONSUMER_MANIFEST).find(
    (entry) => "slot" in entry && entry.slot === "bar-battery",
  ) as { group: string; surface: string }
  assert.equal(batteryEntry.group, batteryRef.group)
  assert.equal(batteryEntry.surface, batteryRef.surface)
})

test("the panel section is the manifest's settings rows", () => {
  const panel = buildPanelDescriptor(sampleState(), CONSUMER_MANIFEST)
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
    "panel-sound",
  ])
  for (const row of panel.rows) {
    assert.equal(row.kind, "row")
    assert.equal(row.surface, "dark-glass")
    assert.equal(row.iconSize, PANEL_ICON_SIZE)
    assert.notEqual(row.stateKey, "")
  }
})

test("panel rows carry current connectivity/audio state", () => {
  const rows = buildPanelDescriptor(sampleState(), CONSUMER_MANIFEST).rows
  const wifi = rows.find((row) => row.slot === "panel-wifi")
  assert.equal(wifi?.group, "wifi-radio")
  assert.equal(wifi?.stateKey, "wifi")
  assert.equal(wifi?.sub, "garuda-5G · 82%")
  assert.equal(rows.find((row) => row.slot === "panel-bluetooth")?.stateKey, "bluetooth-on")

  const off = buildPanelDescriptor(
    withState((state) => ({
      ...state,
      panel: {
        ...state.panel,
        wifi: { ...state.panel.wifi, enabled: false, phase: "idle", connected: false, ssid: null, strength: 0 },
        bluetooth: { ...state.panel.bluetooth, powered: false, connected: false, alias: null, name: null, battery: 0 },
        volume: { muted: true, level: 0.4 },
      },
      bluetooth: { powered: false },
    })),
    CONSUMER_MANIFEST,
  ).rows
  assert.equal(off.find((row) => row.slot === "panel-wifi")?.stateKey, "wifi-off")
  assert.equal(off.find((row) => row.slot === "panel-wifi")?.sub, "Off")
  assert.equal(off.find((row) => row.slot === "panel-bluetooth")?.stateKey, "bluetooth-off")
  assert.equal(off.find((row) => row.slot === "panel-bluetooth")?.sub, "Off")
  assert.equal(off.find((row) => row.slot === "panel-sound")?.stateKey, "volume-muted")
  // The catalog's slider `value` is the numeric level; the old muted SUBTITLE
  // is a manifest gap (no subtitle field on `slider`) deferred to phase 2.
  assert.equal(off.find((row) => row.slot === "panel-sound")?.sub, "40")
})
