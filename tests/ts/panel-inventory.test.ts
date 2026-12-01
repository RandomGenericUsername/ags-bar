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
  type DesktopState,
} from "ags-platform/kit/desktop/descriptor"
import {
  renderDesktopPanels,
  type DesktopPanelRender,
} from "ags-platform/kit/desktop/panels"
import { readDesktopValue, type DesktopNode } from "ags-platform/kit/desktop/views"
import { buildKitDescriptor } from "../../bar/kit-descriptor.ts"
import {
  APP_CONTENT_IDS,
  BAR_LAYOUT_TABLE,
  PANEL_LAYOUT_TABLE,
  PANEL_TABLE,
  buildDescriptor,
  panelDefinition,
  panelState,
  settingsMainSections,
  type LayoutState,
} from "../../bar/layout-table.ts"
import { sampleLayoutState } from "./fixtures/layout-state.ts"

/**
 * REQ-031: the bar's panels are ONE inventory (the bar table), rendered by the
 * platform kit and emitted in the descriptor.
 *
 * The no-duplication proof:
 *  - the panel table projects into a valid, JSON-serialisable descriptor;
 *  - every trigger node id names a real bar/control node or a declared
 *    app-content row;
 *  - the settings main view's sections are the settings row table, not a copy;
 *  - every panel renders through `renderDesktopPanels`, exactly once, with the
 *    declared icon slots in render order;
 *  - the live adapters import the kit and contain no panel chrome markup.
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

/** Every slot the panel's definition declares, in the renderer's order. */
function declaredSlots(panel: DesktopPanelDefinition): string[] {
  const out: string[] = []
  if (panel.header?.slot !== undefined) out.push(slotName(panel.header.slot))
  const controls = [
    ...(panel.header?.control === undefined ? [] : [panel.header.control]),
    ...(panel.header?.controls ?? []),
  ]
  for (const control of controls) out.push(...elementSlots(control))

  for (const section of panel.sections) {
    for (const element of section.elements) out.push(...elementSlots(element))
  }
  for (const element of panel.footer ?? []) out.push(...elementSlots(element))
  return out
}

function elementSlots(element: DesktopPanelElement): string[] {
  switch (element.kind) {
    case "row":
    case "audio":
    case "footer-row":
      return [slotName(element)]
    case "slider":
      return [slotName(element)]
    case "switch":
      return element.slot === undefined ? [] : [slotName(element.slot)]
    case "button":
    case "empty":
      return element.slot === undefined ? [] : [slotName(element.slot)]
    case "icon-toggle":
      return [slotName({ ...element, stateKey: element.value ? element.stateKey : element.offStateKey })]
    case "disclosure":
      return element.elements.flatMap((child) => elementSlots(child))
    default:
      return []
  }
}

function byId(panels: readonly DesktopPanelRender[]): Map<string, DesktopPanelRender> {
  return new Map(panels.map((panel) => [panel.id, panel]))
}

test("the panel table projects into a valid, JSON-serialisable descriptor", () => {
  const state = sampleLayoutState()
  const descriptor = buildKitDescriptor(state)
  assert.deepEqual(validateDesktopDescriptor(descriptor), [])

  // JSON round-trip: no functions, no class instances. (The state snapshot is
  // compared separately because `parse` normalises nothing but object order.)
  const parsed = parseDesktopDescriptor(clone(descriptor))
  assert.deepEqual(parsed.panels, descriptor.panels)
  assert.deepEqual(parsed.state, descriptor.state)

  assert.deepEqual(
    desktopPanels(descriptor).map((panel) => panel.id),
    PANEL_TABLE.map((row) => row.id),
  )
  assert.equal(PANEL_TABLE.length, 10)
})

test("the workbench descriptor and the kit descriptor carry the same panels", () => {
  const state = sampleLayoutState()
  const workbench = buildDescriptor(state)
  const kit = buildKitDescriptor(state)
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

test("every panel trigger names a real bar/control node or a declared app row", () => {
  const descriptor = buildKitDescriptor(sampleLayoutState())
  // Emitted bar ids are the layout ids AND the stable descriptor slot ids
  // (REQ-154: triggers name the slot, e.g. `bar-network`, not `network`).
  const barIds = new Set([
    ...BAR_LAYOUT_TABLE.map((row) => row.id),
    ...BAR_LAYOUT_TABLE.flatMap((row) => (row.slot === undefined ? [] : [row.slot])),
  ])
  const renderedIds = new Set<string>()
  for (const panel of desktopPanels(descriptor)) {
    for (const element of desktopPanelElements(panel)) renderedIds.add(element.id)
    for (const section of panel.sections) renderedIds.add(section.id)
    const controls = [
      ...(panel.header?.control === undefined ? [] : [panel.header.control]),
      ...(panel.header?.controls ?? []),
    ]
    for (const control of controls) renderedIds.add(control.id)
  }

  for (const panel of desktopPanels(descriptor)) {
    const trigger = panel.trigger?.nodeId
    assert.ok(trigger !== undefined, `${panel.id} declares no trigger`)
    assert.ok(
      barIds.has(trigger) || renderedIds.has(trigger) || APP_CONTENT_IDS.has(trigger),
      `${panel.id} trigger "${trigger}" resolves to no bar item, control or app row`,
    )
    if (panel.trigger?.openStateKey !== undefined) {
      assert.ok(
        panel.trigger.openStateKey in (descriptor.state ?? {}),
        `${panel.id} trigger state key is missing from the state snapshot`,
      )
    }
  }

  // In-panel popovers hang off the panel that owns them.
  for (const panel of desktopPanels(descriptor)) {
    if (panel.parent === undefined) continue
    assert.ok(
      desktopPanels(descriptor).some((candidate) => candidate.id === panel.parent),
      `${panel.id} parent "${panel.parent}" is not a panel`,
    )
  }
})

test("the settings main view is the settings row table, not a second list", () => {
  const state = sampleLayoutState()
  const sections = settingsMainSections(state)
  assert.deepEqual(
    sections.map((section) => section.id),
    PANEL_LAYOUT_TABLE.map((row) =>
      row.section === "tile"
        ? row.slot
        : row.section === "mini"
          ? `${row.slot}-action`
          : `${row.slot}-card`,
    ),
  )
  assert.deepEqual(
    sections.map((section) => section.kind),
    PANEL_LAYOUT_TABLE.map((row) =>
      row.section === "tile" ? "tile" : row.section === "slider" ? "card" : "plain",
    ),
  )

  const panel = desktopPanels(buildKitDescriptor(state)).find(
    (entry) => entry.id === "panel-settings",
  )
  assert.ok(panel !== undefined)
  assert.deepEqual(panel.sections, sections)

  for (const [index, row] of PANEL_LAYOUT_TABLE.entries()) {
    const section = sections[index]
    if (row.section === "tile") {
      assert.equal(section.title, row.label)
      assert.equal(section.subtitle, row.sub(state))
      const toggle = section.elements[0]
      assert.equal(toggle.kind, "icon-toggle")
      if (toggle.kind === "icon-toggle") {
        assert.equal(toggle.stateKey, row.stateKey(state))
        assert.equal(toggle.offStateKey, row.offStateKey)
        assert.equal(toggle.value, row.active?.(state))
      }
    } else if (row.section === "slider") {
      const slider = section.elements[0]
      assert.equal(slider.kind, "slider")
      if (slider.kind === "slider") {
        assert.equal(slider.id, `${row.slot}-slider`)
        assert.equal(slider.value, row.value?.(state))
        assert.equal(slider.min, row.min)
        assert.equal(slider.group, row.group)
        assert.equal(slider.surface, row.surface)
      }
    }
  }
})

test("the descriptor state is the live open/visibility snapshot", () => {
  const state = sampleLayoutState()
  assert.deepEqual(panelState(state), buildKitDescriptor(state).state)
  const expected: DesktopState = {
    settingsOpen: state.panels.settingsOpen,
    wifiOpen: state.panels.wifiOpen,
    bluetoothOpen: state.panels.bluetoothOpen,
    batteryOpen: state.panels.batteryOpen,
    audioOpen: state.panels.audioOpen,
    trayOpen: state.panels.trayOpen,
    audioSettingsOpen: state.panels.audioSettingsOpen,
    wifiSpeedtestOpen: state.panels.wifiSpeedtestOpen,
    activeView: state.settingsView,
    wifiEnabled: state.panel.wifi.enabled,
    bluetoothPowered: state.panel.bluetooth.powered,
    batteryPresent: state.battery.isPresent,
    powerVariantCount: state.power.variants.length,
  }
  assert.deepEqual(panelState(state), expected)
})

test("conditionals resolve against the live state", () => {
  const closedBase = sampleLayoutState()
  const closed: LayoutState = {
    ...closedBase,
    panels: { ...closedBase.panels, audioSettingsOpen: false, wifiSpeedtestOpen: false },
  }
  const closedDescriptor = buildKitDescriptor(closed)
  const closedPanels = byId(
    renderDesktopPanels(closedDescriptor, { icons, inert: true }),
  )
  assert.equal(closedPanels.get("panel-audio-settings")?.node.props.visible, false)
  assert.equal(closedPanels.get("panel-wifi-speedtest")?.node.props.visible, false)
  assert.equal(closedPanels.get("panel-settings")?.node.props.visible, true)

  const open = sampleLayoutState()
  const openPanels = byId(renderDesktopPanels(buildKitDescriptor(open), { icons, inert: true }))
  assert.equal(openPanels.get("panel-audio-settings")?.node.props.visible, true)

  // No battery reading -> the battery popup is not offered.
  const noBatteryBase = sampleLayoutState()
  const noBattery: LayoutState = {
    ...noBatteryBase,
    battery: { ...noBatteryBase.battery, isPresent: false },
  }
  const batteryPanel = desktopPanels(buildKitDescriptor(noBattery)).find(
    (panel) => panel.id === "panel-battery-popup",
  )
  assert.ok(batteryPanel !== undefined)
  assert.equal(
    isDesktopVisible(batteryPanel.visibleWhen, buildKitDescriptor(noBattery).state),
    false,
  )
})

test("every panel renders once through the kit with its declared slots", () => {
  const state = sampleLayoutState()
  const descriptor = buildKitDescriptor(state)
  const rendered = renderDesktopPanels(descriptor, { icons, inert: true })
  assert.equal(rendered.length, PANEL_TABLE.length)
  assert.equal(new Set(rendered.map((panel) => panel.id)).size, PANEL_TABLE.length)

  const renderedById = byId(rendered)
  for (const panel of desktopPanels(descriptor)) {
    const view = renderedById.get(panel.id)
    assert.ok(view !== undefined, `${panel.id} did not render`)
    assert.equal(view.triggerNodeId, panel.trigger?.nodeId ?? null)
    assert.equal(view.parent, panel.parent ?? null)
    assert.deepEqual(
      imageNames(view.node),
      declaredSlots(panel),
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

test("the panel table is the only inventory the descriptor can emit", () => {
  const state = sampleLayoutState()
  const descriptor = buildKitDescriptor(state)
  // One definition per table row, byte-identical to the table's projection.
  assert.deepEqual(
    descriptor.panels,
    PANEL_TABLE.map((row) => panelDefinition(row, state)),
  )
  // Every panel element id is unique across the whole descriptor.
  const ids = new Set<string>()
  for (const panel of desktopPanels(descriptor)) {
    for (const element of desktopPanelElements(panel)) {
      assert.ok(!ids.has(element.id), `duplicate panel element id "${element.id}"`)
      ids.add(element.id)
    }
  }
})
