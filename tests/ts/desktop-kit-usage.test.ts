import assert from "node:assert/strict"
import { test } from "node:test"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"

import {
  desktopBarItems,
  parseDesktopDescriptor,
  validateDesktopDescriptor,
  type DesktopBarDescriptor,
} from "ags-platform/kit/desktop/descriptor"
import {
  readDesktopValue,
  renderDesktopBar,
  type DesktopNode,
} from "ags-platform/kit/desktop/views"
import { buildKitDescriptor } from "../../bar/kit-descriptor.ts"
import { buildBarDescriptor } from "../../bar/manifest-descriptor.ts"
import {
  APP_CONTENT_IDS,
  BAR_LAYOUT_TABLE,
  DEFAULT_BAR_ICON_SIZE,
  isKitModeledRow,
} from "../../bar/layout-table.ts"
import { manifestSlot } from "../../bar/consumer-model.ts"
import { CONSUMER_MANIFEST } from "./fixtures/consumer.ts"
import { DEFAULT_LAYOUT } from "../../bar/layout.default.ts"
import { barItemClass, barItemIdFromClasses } from "../../bar/pointer.ts"
import { sampleLayoutState } from "./fixtures/layout-state.ts"

/**
 * REQ-030: the bar renders from the shared desktop kit.
 *
 * These assertions are the no-duplication proof:
 *  - the table projects into the platform's `DesktopBarDescriptor`, validates
 *    and round-trips through JSON;
 *  - `renderDesktopBar` (the kit's ONE descriptor path, the same one the icon
 *    workbench uses) renders every kit-modeled row in table order, at the
 *    table's icon addresses and sizes;
 *  - the rendered layout, the table and the workbench descriptor agree;
 *  - the live adapter imports and calls the kit components, and no binding file
 *    contains presentational markup.
 */

/** A deterministic resolver: the name encodes the slot address. */
const icons = (group: string, surface: string, stateKey: string) => ({
  kind: "name" as const,
  name: `${group}/${stateKey}@${surface}`,
})

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function walk(node: DesktopNode): DesktopNode[] {
  const children: DesktopNode[] =
    node.kind === "centerbox"
      ? [...node.start, ...node.center, ...node.end]
      : node.kind === "box" || node.kind === "button"
        ? [...node.children]
        : []
  return [node, ...children.flatMap(walk)]
}

function barItemIds(descriptor: DesktopBarDescriptor): string[] {
  return desktopBarItems(descriptor).map(({ item }) => item.id)
}

function read(relative: string): string {
  return readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8")
}

test("the table projects into a valid, JSON-serialisable kit descriptor", () => {
  const descriptor = buildKitDescriptor(sampleLayoutState(), CONSUMER_MANIFEST)
  assert.deepEqual(validateDesktopDescriptor(descriptor), [])
  assert.deepEqual(parseDesktopDescriptor(clone(descriptor)), descriptor)

  // Order is the table's start → center → end order, kit-modeled rows only.
  assert.deepEqual(barItemIds(descriptor), [
    "workspaces",
    "clock",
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

  // The three app-content rows are absent by design, not by accident.
  for (const id of APP_CONTENT_IDS) {
    assert.equal(barItemIds(descriptor).includes(id), false, `${id} must not be a kit item`)
  }
})

test("every table row is either kit-modeled or explicitly app content", () => {
  const ids = BAR_LAYOUT_TABLE.map((row) => row.id)
  const partitioned = BAR_LAYOUT_TABLE.filter(
    (row) => isKitModeledRow(row) || APP_CONTENT_IDS.has(row.id),
  )
  assert.deepEqual(
    partitioned.map((row) => row.id),
    ids,
    "a row must be rendered by the kit or declared app content",
  )
  assert.equal(APP_CONTENT_IDS.size, 3)

  // The rendered layout (repo default = the table) == kit descriptor + app rows.
  const renderedIds = [
    ...(DEFAULT_LAYOUT.sections.start ?? []),
    ...(DEFAULT_LAYOUT.sections.center ?? []),
    ...(DEFAULT_LAYOUT.sections.end ?? []),
  ].map((entry) => entry.id)
  const kitIds = new Set(barItemIds(buildKitDescriptor(sampleLayoutState(), CONSUMER_MANIFEST)))
  const projected = ids.filter((id) => kitIds.has(id) || APP_CONTENT_IDS.has(id))
  assert.deepEqual(projected, renderedIds)
})

test("renderDesktopBar renders every kit row in table order", () => {
  const state = sampleLayoutState()
  const descriptor = buildKitDescriptor(state, CONSUMER_MANIFEST)
  const view = renderDesktopBar(descriptor, { icons })
  const nodes = walk(view.bar)

  const order = nodes
    .map((node) => node.nodeId)
    .filter((id): id is string => id !== undefined && !id.includes(":") && !id.startsWith("bar"))
  assert.deepEqual(order, barItemIds(descriptor))

  // Every declared item reached a component exactly once.
  for (const { item } of desktopBarItems(descriptor)) {
    assert.equal(order.filter((id) => id === item.id).length, 1, `${item.id} rendered once`)
  }

  // The metrics are the kit's, not the bar's copy.
  assert.equal(view.metrics.barHeight, 48)
  assert.equal(view.metrics.panelWidth, 340)
  assert.equal(view.metrics.panelRowHeight, 44)

  // Battery is the table's 36px exception; every other bar glyph is 28px.
  const images = nodes.filter((node) => node.kind === "image")
  for (const image of images) {
    if (image.nodeId === "battery:image") assert.equal(image.props.pixelSize, 36)
  }
  const nonBattery = images.filter((image) => image.nodeId !== "battery:image")
  for (const image of nonBattery) {
    assert.equal(image.props.pixelSize, DEFAULT_BAR_ICON_SIZE, `${image.nodeId} size`)
  }
})

test("the rendered kit layout agrees with the table's icon addresses", () => {
  const state = sampleLayoutState()
  const descriptor = buildKitDescriptor(state, CONSUMER_MANIFEST)
  const view = renderDesktopBar(descriptor, { icons })

  const sourceName = (node: Extract<DesktopNode, { kind: "image" }>): string => {
    const source = readDesktopValue(node.props.source)
    assert.ok(source !== null && source.kind === "name", "fixture resolver returns names")
    return source.kind === "name" ? source.name : ""
  }

  const barNames = walk(view.bar)
    .filter((node): node is Extract<DesktopNode, { kind: "image" }> => node.kind === "image")
    .map(sourceName)
  const panelNames = walk(view.panel)
    .filter((node): node is Extract<DesktopNode, { kind: "image" }> => node.kind === "image")
    .map(sourceName)

  const expectedBar: string[] = []
  for (const { item } of desktopBarItems(descriptor)) {
    if ("group" in item) expectedBar.push(`${item.group}/${item.stateKey}@${item.surface}`)
  }
  const expectedPanel = descriptor.panel.rows.map(
    (row) => `${row.group}/${row.stateKey}@${row.surface}`,
  )

  assert.deepEqual(barNames, expectedBar)
  assert.deepEqual(panelNames, expectedPanel)

  // The manifest slot declares the same address for the battery row.
  const battery = manifestSlot(CONSUMER_MANIFEST, "bar-battery")
  assert.equal(battery.group, "battery")
  assert.equal(battery.surface, "wallpaper")
  assert.equal(battery.size, 36)
})

test("the kit descriptor and the workbench descriptor carry the same rows", () => {
  const state = sampleLayoutState()
  const kit = buildKitDescriptor(state, CONSUMER_MANIFEST)
  const presentRows = BAR_LAYOUT_TABLE.filter(
    (row) => row.present === undefined || row.present(state),
  )
  const workbench = buildBarDescriptor(state, CONSUMER_MANIFEST)
  const kitRows = presentRows.filter(isKitModeledRow)

  assert.equal(workbench.length, presentRows.length)
  assert.deepEqual(
    desktopBarItems(kit).map(({ item }) => item.id),
    kitRows.map((row) => row.id),
  )

  for (const [index, row] of kitRows.entries()) {
    const item = desktopBarItems(kit)[index]!.item
    const entry = workbench[presentRows.indexOf(row)]!
    assert.equal(item.kind, entry.kind, `${row.id} kind`)
    if (
      "slot" in entry &&
      "group" in entry &&
      "surface" in entry &&
      "stateKey" in entry &&
      "group" in item
    ) {
      assert.equal(entry.slot, row.slot, `${row.id} slot`)
      assert.equal(item.group, entry.group, `${row.id} group`)
      assert.equal(item.surface, entry.surface, `${row.id} surface`)
      assert.equal(item.stateKey, entry.stateKey, `${row.id} state key`)
    }
  }

  // The panel rows are the same table too (settings MainView order). The
  // legacy connectivity section prefixes its ids so they cannot collide with
  // the full panel inventory's settings-main section ids (REQ-031).
  assert.deepEqual(
    kit.panel.rows.map((row) => row.id),
    ["panel-wifi", "panel-bluetooth", "panel-hyprmod", "panel-display", "panel-sound"].map(
      (slot) => `connectivity-${slot}`,
    ),
  )
})

test("the kit's inert mode strips every handler (the workbench path)", () => {
  const descriptor = buildKitDescriptor(sampleLayoutState(), CONSUMER_MANIFEST)
  const inert = renderDesktopBar(descriptor, { icons, inert: true })
  const buttons = [...walk(inert.bar), ...walk(inert.panel)].filter(
    (node): node is Extract<DesktopNode, { kind: "button" }> => node.kind === "button",
  )
  assert.ok(buttons.length > 0)
  for (const button of buttons) {
    assert.equal(button.props.onClicked, undefined, `${button.nodeId} must be inert`)
    assert.equal(button.props.sensitive, false)
  }
  const sliders = walk(inert.panel).filter(
    (node): node is Extract<DesktopNode, { kind: "slider" }> => node.kind === "slider",
  )
  for (const slider of sliders) assert.equal(slider.props.onChange, undefined)
})

test("the live adapter imports the kit and re-implements no bar-item markup", () => {
  const adapter = read("../../bar/desktop.tsx")
  for (const component of ["WorkspaceIndicator", "Clock", "IconSlot", "PanelOpener"]) {
    assert.match(adapter, new RegExp(`\\b${component}\\b`), `adapter must use the kit's ${component}`)
  }
  assert.match(adapter, /from "ags-platform\/kit\/desktop\/views"/)
  assert.match(adapter, /from "ags-platform\/kit\/desktop\/render"/)
  assert.doesNotMatch(adapter, /<(button|image|label|slider)\b/, "no local widget markup")

  // Every kit-modeled binding is data only: no JSX, no pixel/class markup.
  // A glyph SIZE is manifest data (`manifestSlotSize`) — the battery's 36px
  // exception lives in the slot, not in the widget.
  for (const file of [
    "../../bar/widgets/battery.ts",
    "../../bar/widgets/bluetooth.ts",
    "../../bar/widgets/network.ts",
    "../../bar/widgets/launchers.ts",
  ]) {
    const source = read(file)
    assert.doesNotMatch(source, /<(button|image|label|box|slider)\b/, `${file} has no markup`)
    assert.doesNotMatch(source, /pixel_Size|pixelSize:\s*\d/, `${file} does not hardcode glyph size`)
    assert.doesNotMatch(source, /\bclass=/, `${file} does not set widget classes`)
  }
  assert.match(read("../../bar/widgets/battery.ts"), /manifestSlotSize\("bar-battery"\)/)

  // The retired per-item presentational files and dispatcher are gone.
  for (const gone of [
    "../../bar/registry.ts",
    "../../bar/widgets/workspaces.tsx",
    "../../bar/widgets/clock.tsx",
    "../../bar/widgets/battery.tsx",
    "../../bar/widgets/bluetooth.tsx",
    "../../bar/widgets/network-descriptor.tsx",
    "../../bar/widgets/btop.tsx",
    "../../bar/widgets/thunderbird.tsx",
    "../../bar/widgets/settings.tsx",
    "../../bar/widgets/power-menu.tsx",
  ]) {
    assert.throws(() => read(gone), `${gone} must be deleted`)
  }
})

test("the pointer bridge tags kit items and decodes their ids", () => {
  assert.equal(barItemClass("battery"), "bar-item-battery")
  assert.equal(barItemIdFromClasses(["widget", "battery-widget", "bar-item-battery"]), "battery")
  assert.equal(barItemIdFromClasses(["widget", "battery-widget"]), null)
  assert.equal(barItemIdFromClasses(["bar-item-"]), null)
})
