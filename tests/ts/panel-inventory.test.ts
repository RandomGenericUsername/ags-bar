import assert from "node:assert/strict"
import { test } from "node:test"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import {
  desktopPanelElements,
  desktopPanels,
  isDesktopVisible,
  parseDesktopDescriptor,
  validateDesktopDescriptor,
  type DesktopPanelDefinition,
  type DesktopPanelElement,
} from "ags-platform/kit/desktop/descriptor"
import {
  renderDesktopPanels,
  type DesktopPanelRender,
} from "ags-platform/kit/desktop/panels"
import { readDesktopValue, type DesktopNode } from "ags-platform/kit/desktop/views"
import { buildKitDescriptor } from "../../bar/kit-descriptor.ts"
import { buildManifestDescriptor, descriptorState } from "../../bar/manifest-descriptor.ts"
import { flattenElements } from "../../bar/consumer-model.ts"
import type { LayoutState } from "../../bar/layout-table.ts"
import { CONSUMER_MANIFEST } from "./fixtures/consumer.ts"
import { sampleLayoutState } from "./fixtures/layout-state.ts"

/**
 * REQ-031 + REQ-155: the bar's panels are ONE inventory — `icon-consumer.yaml`.
 *
 * The no-duplication proof:
 *  - the manifest panels project into a valid, JSON-serialisable descriptor;
 *  - every trigger names a manifest slot or element, and every parent resolves;
 *  - the descriptor state carries every registered condition by name;
 *  - every panel renders through `renderDesktopPanels`, exactly once, with the
 *    slots it declares;
 *  - the live panel adapters still use the kit and no panel chrome markup.
 */

const icons = (group: string, surface: string, stateKey: string) => ({
  kind: "name" as const,
  name: `${group}/${stateKey}@${surface}`,
})

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8")
}

function walk(node: DesktopNode): DesktopNode[] {
  const children: DesktopNode[] =
    node.kind === "box" || node.kind === "button"
      ? [...node.children]
      : node.kind === "centerbox"
        ? [...node.start, ...node.center, ...node.end]
        : node.kind === "scroll"
          ? [node.child]
          : []
  return [node, ...children.flatMap(walk)]
}

function imageNames(root: DesktopNode): string[] {
  return walk(root)
    .filter(
      (node): node is Extract<DesktopNode, { kind: "image" }> => node.kind === "image",
    )
    .map((node) => {
      const source = readDesktopValue(node.props.source)
      assert.ok(source !== null, `${node.nodeId ?? "image"} resolved to no icon`)
      return source.kind === "name" ? source.name : source.path
    })
}

const slotName = (slot: { group: string; surface: string; stateKey: string }): string =>
  `${slot.group}/${slot.stateKey}@${slot.surface}`

function elementSlots(element: DesktopPanelElement, state: Record<string, string | number | boolean>): string[] {
  if (element.visibleWhen !== undefined && !isDesktopVisible(element.visibleWhen, state)) {
    return []
  }
  switch (element.kind) {
    case "row":
    case "audio":
    case "footer-row":
    case "slider":
      return [slotName(element)]
    case "switch":
    case "button":
    case "empty":
      return element.slot === undefined ? [] : [slotName(element.slot)]
    case "disclosure":
      return element.elements.flatMap((child) => elementSlots(child, state))
    default:
      return []
  }
}

function declaredSlots(
  panel: DesktopPanelDefinition,
  state: Record<string, string | number | boolean>,
): string[] {
  const out: string[] = []
  for (const section of panel.sections) {
    for (const element of section.elements) out.push(...elementSlots(element, state))
  }
  return out
}

function byId(panels: readonly DesktopPanelRender[]): Map<string, DesktopPanelRender> {
  return new Map(panels.map((panel) => [panel.id, panel]))
}

test("the manifest panels project into a valid, JSON-serialisable descriptor", () => {
  const state = sampleLayoutState()
  const descriptor = buildKitDescriptor(state, CONSUMER_MANIFEST)
  assert.deepEqual(validateDesktopDescriptor(descriptor), [])

  const parsed = parseDesktopDescriptor(clone(descriptor))
  assert.deepEqual(parsed.panels, descriptor.panels)
  assert.deepEqual(parsed.state, descriptor.state)

  assert.deepEqual(
    desktopPanels(descriptor).map((panel) => panel.id),
    CONSUMER_MANIFEST.panels.map((panel) => panel.id),
  )
  assert.equal(CONSUMER_MANIFEST.panels.length, 10)
})

test("the workbench descriptor and the kit descriptor carry the same panels", () => {
  const state = sampleLayoutState()
  const workbench = buildManifestDescriptor(state, CONSUMER_MANIFEST)
  const kit = buildKitDescriptor(state, CONSUMER_MANIFEST)
  assert.deepEqual(workbench.panels, kit.panels)
  assert.deepEqual(workbench.state, kit.state)
  assert.deepEqual(workbench.panels.map((panel) => panel.id), [
    "panel-settings",
    "panel-settings-wifi",
    "panel-settings-bluetooth",
    "panel-wifi-popup",
    "panel-bluetooth-popup",
    "panel-battery-popup",
    "panel-audio",
    "panel-tray",
    "panel-audio-settings",
    "panel-wifi-speedtest",
  ])
})

test("every panel trigger names a manifest slot or element, and parents resolve", () => {
  const descriptor = buildKitDescriptor(sampleLayoutState(), CONSUMER_MANIFEST)
  const slotIds = new Set(CONSUMER_MANIFEST.slots.map((slot) => slot.id))
  const elementIds = new Set(
    CONSUMER_MANIFEST.panels.flatMap((panel) =>
      flattenElements(panel.elements).map((element) => element.id),
    ),
  )
  const panelIds = new Set(CONSUMER_MANIFEST.panels.map((panel) => panel.id))

  for (const panel of desktopPanels(descriptor)) {
    const trigger = panel.trigger?.nodeId
    assert.ok(trigger !== undefined, `${panel.id} declares no trigger`)
    assert.ok(
      slotIds.has(trigger) || elementIds.has(trigger),
      `${panel.id} trigger "${trigger}" resolves to no slot or element`,
    )
    if (panel.trigger?.openStateKey !== undefined) {
      assert.ok(
        panel.trigger.openStateKey in (descriptor.state ?? {}),
        `${panel.id} trigger state key is missing from the state snapshot`,
      )
    }
    if (panel.parent !== undefined) {
      assert.ok(panelIds.has(panel.parent), `${panel.id} parent "${panel.parent}" is not a panel`)
    }
  }
})

test("the descriptor state carries every registered condition by name", () => {
  const state = sampleLayoutState()
  const emitted = descriptorState(state)
  assert.deepEqual(emitted, buildKitDescriptor(state, CONSUMER_MANIFEST).state)
  // The legacy kit keys survive…
  assert.equal(emitted.settingsOpen, state.panels.settingsOpen)
  assert.equal(emitted.activeView, state.settingsView)
  assert.equal(emitted.wifiEnabled, state.panel.wifi.enabled)
  assert.equal(emitted.batteryPresent, state.battery.isPresent)
  // …and every manifest panel visibility resolves against this same snapshot.
  for (const panel of CONSUMER_MANIFEST.panels) {
    if (panel.visibleWhen === undefined) continue
    assert.ok(
      panel.visibleWhen in emitted,
      `visibleWhen ${panel.visibleWhen} is missing from the state snapshot`,
    )
  }
})

test("conditionals resolve against the live state", () => {
  const closedBase = sampleLayoutState()
  const closed: LayoutState = {
    ...closedBase,
    panels: { ...closedBase.panels, audioSettingsOpen: false, wifiSpeedtestOpen: false },
  }
  const closedPanels = byId(
    renderDesktopPanels(buildKitDescriptor(closed, CONSUMER_MANIFEST), { icons, inert: true }),
  )
  assert.equal(closedPanels.get("panel-audio-settings")?.node.props.visible, false)
  assert.equal(closedPanels.get("panel-wifi-speedtest")?.node.props.visible, false)
  assert.equal(closedPanels.get("panel-settings")?.node.props.visible, true)

  const open = sampleLayoutState()
  const openPanels = byId(
    renderDesktopPanels(buildKitDescriptor(open, CONSUMER_MANIFEST), { icons, inert: true }),
  )
  assert.equal(openPanels.get("panel-audio-settings")?.node.props.visible, true)

  // No battery reading -> the battery popup is not offered.
  const noBatteryBase = sampleLayoutState()
  const noBattery: LayoutState = {
    ...noBatteryBase,
    battery: { ...noBatteryBase.battery, isPresent: false },
  }
  const noBatteryDescriptor = buildKitDescriptor(noBattery, CONSUMER_MANIFEST)
  const batteryPanel = desktopPanels(noBatteryDescriptor).find(
    (panel) => panel.id === "panel-battery-popup",
  )
  assert.ok(batteryPanel !== undefined)
  assert.equal(isDesktopVisible(batteryPanel.visibleWhen, noBatteryDescriptor.state), false)
})

test("every panel renders once through the kit with its declared slots", () => {
  const state = sampleLayoutState()
  const descriptor = buildKitDescriptor(state, CONSUMER_MANIFEST)
  const rendered = renderDesktopPanels(descriptor, { icons, inert: true })
  assert.equal(rendered.length, CONSUMER_MANIFEST.panels.length)
  assert.equal(
    new Set(rendered.map((panel) => panel.id)).size,
    CONSUMER_MANIFEST.panels.length,
  )

  const renderedById = byId(rendered)
  for (const panel of desktopPanels(descriptor)) {
    const view = renderedById.get(panel.id)
    assert.ok(view !== undefined, `${panel.id} did not render`)
    assert.equal(view.triggerNodeId, panel.trigger?.nodeId ?? null)
    assert.equal(view.parent, panel.parent ?? null)
    assert.deepEqual(
      imageNames(view.node),
      declaredSlots(panel, descriptor.state ?? {}),
      `${panel.id} rendered different slots than it declares`,
    )
  }

  // Inert mode strips every handler (the workbench path).
  for (const view of rendered) {
    for (const node of walk(view.node)) {
      if (node.kind === "button") assert.equal(node.props.onClicked, undefined)
      if (node.kind === "switch") assert.equal(node.props.onToggled, undefined)
      if (node.kind === "slider") assert.equal(node.props.onChange, undefined)
    }
  }
})

test("the live panels import the kit and keep no local chrome markup", () => {
  const main = read("../../settings-panel/views/MainView.tsx")
  const header = read("../../settings-panel/views/SubviewHeader.tsx")
  const battery = read("../../components/battery/BatteryContent.tsx")
  const audio = read("../../audio/AudioPopup.tsx")
  const speedtest = read("../../components/wifi/WifiSpeedTestSettings.tsx")

  for (const source of [main, header, battery, audio, speedtest]) {
    assert.match(source, /ags-platform\/kit\/desktop\/(panels|render)/)
  }
  for (const component of [
    "PanelSection",
    "IconToggle",
    "SliderControl",
    "ActionButton",
  ]) {
    assert.match(main, new RegExp(`\\b${component}\\b`), `MainView must use ${component}`)
  }
  for (const component of ["PanelHeader", "SwitchControl"]) {
    assert.match(header, new RegExp(`\\b${component}\\b`), `SubviewHeader must use ${component}`)
  }
  for (const component of ["PanelHeader", "Hero", "Divider", "SectionHeader", "SegmentedControl", "FooterRow"]) {
    assert.match(battery, new RegExp(`\\b${component}\\b`), `BatteryContent must use ${component}`)
  }
  for (const component of ["PanelFrame", "PanelSection", "SectionHeader", "SwitchRow"]) {
    assert.match(audio, new RegExp(`\\b${component}\\b`), `the sound settings must use ${component}`)
  }
  assert.match(speedtest, /\bSwitchRow\b/)

  // The chrome classes the kit owns must not be re-written by these files.
  for (const owned of [
    'class="settings-card"',
    'class="settings-nav-header"',
    'class="settings-section-label"',
    'class="settings-icon-toggle',
    'class="settings-slider"',
    'class="settings-tile"',
    'class="settings-mini"',
    'class="battery-hero"',
    'class="settings-wifi-settings-row"',
  ]) {
    assert.ok(!main.includes(owned), `MainView still writes ${owned}`)
    assert.ok(!header.includes(owned), `SubviewHeader still writes ${owned}`)
    assert.ok(!battery.includes(owned), `BatteryContent still writes ${owned}`)
  }

  // The retired copies are gone.
  for (const gone of [
    "../../settings-panel/primitives.tsx",
    "../../settings-panel/controls/wifi.tsx",
    "../../settings-panel/controls/bluetooth.tsx",
    "../../settings-panel/controls/hyprmod.tsx",
    "../../settings-panel/controls/brightness.tsx",
    "../../settings-panel/controls/volume.tsx",
    "../../components/primitives/IconToggle.tsx",
    "../../components/primitives/WifiSwitch.tsx",
    "../../components/primitives/LevelSlider.tsx",
    "../../components/sliders/BrightnessSlider.tsx",
    "../../components/sliders/VolumeSlider.tsx",
  ]) {
    assert.throws(() => read(gone), `${gone} must be deleted`)
  }
})

test("the manifest is the only panel inventory the descriptor can emit", () => {
  const state = sampleLayoutState()
  const descriptor = buildKitDescriptor(state, CONSUMER_MANIFEST)
  assert.deepEqual(
    (descriptor.panels ?? []).map((panel) => panel.id),
    CONSUMER_MANIFEST.panels.map((panel) => panel.id),
  )
  // Every manifest element id appears in the descriptor except the bespoke
  // `component` references and the bare `icon` kind (not in the kit's union).
  const projected = new Set(
    desktopPanels(descriptor).flatMap((panel) =>
      desktopPanelElements(panel).map((element) => element.id),
    ),
  )
  for (const panel of CONSUMER_MANIFEST.panels) {
    for (const element of flattenElements(panel.elements)) {
      if (element.kind === "component" || element.kind === "icon") continue
      assert.ok(
        projected.has(element.id),
        `${panel.id}/${element.id} did not reach the descriptor`,
      )
    }
  }
  // Every panel element id is unique across the whole descriptor.
  const ids = new Set<string>()
  for (const panel of desktopPanels(descriptor)) {
    for (const element of desktopPanelElements(panel)) {
      assert.ok(!ids.has(element.id), `duplicate panel element id "${element.id}"`)
      ids.add(element.id)
    }
  }
})
