import assert from "node:assert/strict"
import { test } from "node:test"
import {
  lintConsumerNames,
  readConsumerManifest,
  type ConsumerManifest,
} from "ags-platform/ports/consumer-manifest"
import {
  desktopPanelElements,
  isDesktopVisible,
} from "ags-platform/kit/desktop/descriptor"
import { renderDesktopPanels } from "ags-platform/kit/desktop/panels"
import { readDesktopValue, type DesktopNode } from "ags-platform/kit/desktop/views"
import {
  buildBarDescriptor,
  buildManifestDescriptor,
  descriptorState,
} from "../../bar/manifest-descriptor.ts"
import {
  derivedPanelOpenFlag,
  hostManagedOpenFlags,
  hostManagedPanels,
  isHostPanelOpen,
  isHostManagedPanel,
  manifestOnlyTriggerSlots,
  panelComponent,
  panelForTriggerSlot,
  validatePanelOpenFlags,
  withPanelOpen,
} from "../../bar/manifest-panels.ts"
import { settingsRows } from "../../bar/settings-rows.ts"
import { CONSUMER_MANIFEST, CONSUMER_REGISTRY } from "./fixtures/consumer.ts"
import {
  NEW_PANEL_ID,
  NEW_PANEL_OPEN,
  NEW_SLOT_ID,
  withNewPanel,
} from "./fixtures/new-panel.ts"
import { sampleLayoutState } from "./fixtures/layout-state.ts"

/**
 * REQ-156: phase 2 of the consumer manifest — the generic panel host.
 *
 * The fixture proves the bench promise: a new panel built only from standard
 * elements + a static slot needs NO code. The existing bar's bespoke panels
 * keep their components, and an unregistered state name still fails the lint.
 */

const icons = (group: string, surface: string, stateKey: string) => ({
  kind: "name" as const,
  name: `${group}/${stateKey}@${surface}`,
})

function walk(node: DesktopNode): DesktopNode[] {
  const children: DesktopNode[] =
    node.kind === "centerbox"
      ? [...node.start, ...node.center, ...node.end]
      : node.kind === "box" || node.kind === "button"
        ? [...node.children]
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

function panel(manifest: ConsumerManifest, id: string) {
  const found = manifest.panels.find((entry) => entry.id === id)
  assert.ok(found !== undefined, `${id} missing from the manifest`)
  return found
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

test("a new standard panel + static slot needs no code", () => {
  const manifest = withNewPanel(CONSUMER_MANIFEST)
  const quick = panel(manifest, NEW_PANEL_ID)

  assert.equal(derivedPanelOpenFlag(NEW_PANEL_ID), NEW_PANEL_OPEN)
  assert.equal(quick.trigger.open, NEW_PANEL_OPEN)
  assert.equal(isHostManagedPanel(quick), true)
  assert.deepEqual(validatePanelOpenFlags(manifest), [])
  assert.deepEqual(hostManagedOpenFlags(manifest), [NEW_PANEL_OPEN])

  // It is a host-owned panel, while the app's existing overlays are not.
  assert.deepEqual(
    hostManagedPanels(manifest).map((entry) => entry.id),
    [NEW_PANEL_ID],
  )
  assert.equal(isHostManagedPanel(panel(manifest, "panel-settings")), false)

  // The trigger slot has no placement row, so the host draws a bar item for it.
  const slots = manifestOnlyTriggerSlots(manifest)
  assert.deepEqual(slots.map((slot) => slot.id), [NEW_SLOT_ID])
  assert.equal(panelForTriggerSlot(manifest, NEW_SLOT_ID)?.id, NEW_PANEL_ID)

  // No component: the generic kit renderer owns it.
  assert.equal(panelComponent(quick), undefined)
})

test("a manifest-only panel opens and closes through the host reducer", () => {
  const closed = withPanelOpen({}, NEW_PANEL_ID, false)
  assert.equal(isHostPanelOpen(closed, NEW_PANEL_ID), false)

  const open = withPanelOpen(closed, NEW_PANEL_ID, true)
  assert.equal(isHostPanelOpen(open, NEW_PANEL_ID), true)
  assert.notEqual(open, closed, "open must produce a new map")

  // Opening an already-open panel is a no-op (same reference).
  assert.equal(withPanelOpen(open, NEW_PANEL_ID, true), open)

  const closedAgain = withPanelOpen(open, NEW_PANEL_ID, false)
  assert.equal(isHostPanelOpen(closedAgain, NEW_PANEL_ID), false)
})

test("the descriptor emits the new panel and its trigger state", () => {
  const manifest = withNewPanel(CONSUMER_MANIFEST)
  const state = sampleLayoutState()
  const openFlag = { [NEW_PANEL_OPEN]: true }
  const descriptor = buildManifestDescriptor(state, manifest, openFlag)

  const emitted = descriptor.panels.find((entry) => entry.id === NEW_PANEL_ID)
  assert.ok(emitted !== undefined, "the new panel did not reach the descriptor")
  assert.equal(emitted.trigger?.nodeId, NEW_SLOT_ID)
  assert.equal(emitted.trigger?.openStateKey, NEW_PANEL_OPEN)
  assert.equal(descriptor.state[NEW_PANEL_OPEN], true)
  assert.equal(isDesktopVisible(emitted.visibleWhen, descriptor.state), true)

  // The bar descriptor carries the trigger slot as a generic icon item.
  const barEntry = buildBarDescriptor(state, manifest).find(
    (entry) => "slot" in entry && entry.slot === NEW_SLOT_ID,
  )
  assert.ok(barEntry !== undefined, "the new slot is not in the bar descriptor")

  // The standard renderer produces the panel and its static slot.
  const rendered = renderDesktopPanels(descriptor, { icons, inert: true })
  const view = rendered.find((entry) => entry.id === NEW_PANEL_ID)
  assert.ok(view !== undefined, "the new panel did not render")
  // Both the row and the footer-row carry the declared static slot.
  assert.deepEqual(imageNames(view.node), [
    "settings/default@dark-glass",
    "settings/default@dark-glass",
  ])

  // Every standard element reaches the descriptor (nothing is bespoke).
  assert.deepEqual(
    desktopPanelElements(emitted).map((element) => element.id),
    ["panel-quick-header", "panel-quick-settings", "panel-quick-footer"],
  )
})

test("the descriptor state resolver merges the host open flags", () => {
  const state = sampleLayoutState()
  assert.equal(descriptorState(state, { [NEW_PANEL_OPEN]: true })[NEW_PANEL_OPEN], true)
  assert.equal(descriptorState(state, {})[NEW_PANEL_OPEN], undefined)
})

test("a state slot with an unregistered name still fails the manifest lint", () => {
  const draft = clone(CONSUMER_MANIFEST) as unknown as {
    slots: Array<Record<string, unknown>>
    panels: Array<Record<string, unknown>>
  }
  draft.slots.push({
    id: "bar-quick-state",
    group: "btop",
    surface: "wallpaper",
    state: "notRegisteredStateKey",
  })
  draft.panels.push({
    id: "panel-quick-state",
    label: "Quick state",
    trigger: { slot: "bar-quick-state", open: "panel-quick-stateOpen" },
    elements: [
      {
        kind: "row",
        id: "panel-quick-state-row",
        group: "settings",
        surface: "dark-glass",
        variant: "default",
        text: "State",
      },
    ],
  })
  const manifest = readConsumerManifest(draft)
  const issues = lintConsumerNames(manifest, CONSUMER_REGISTRY)
  assert.ok(
    issues.some((issue) => issue.message.includes("notRegisteredStateKey")),
    "an unregistered state name must be a lint failure",
  )
})

test("a manifest-only panel with a typo'd open flag is a lint failure", () => {
  const manifest = withNewPanel(CONSUMER_MANIFEST)
  const draft = clone(manifest) as unknown as {
    panels: Array<{ id: string; trigger: { slot: string; open: string } }>
  }
  const quick = draft.panels.find((entry) => entry.id === NEW_PANEL_ID)
  assert.ok(quick !== undefined)
  quick.trigger.open = "panel-quickOpenTypo"

  const issues = validatePanelOpenFlags(readConsumerManifest(draft))
  assert.equal(issues.length, 1)
  assert.match(issues[0]!.message, /panel-quickOpen/)
})

test("the settings main view derives its rows from the manifest", () => {
  const rows = settingsRows(CONSUMER_MANIFEST)
  assert.deepEqual(
    rows.map((row) => [row.id, row.kind, row.group, row.surface]),
    [
      ["panel-wifi", "tile", "wifi-radio", "dark-glass"],
      ["panel-bluetooth", "tile", "bluetooth", "dark-glass"],
      ["panel-hyprmod", "mini", "hyprmod", "dark-glass"],
      ["panel-display", "slider", "brightness", "dark-glass"],
      ["panel-sound", "slider", "volume", "dark-glass"],
    ],
  )
  assert.deepEqual(
    rows.filter((row) => row.kind === "slider").map((row) => [row.label, row.iconSize]),
    [
      ["Display", 16],
      ["Sound", 17],
    ],
  )
})

test("bespoke panels still route to their declared component", () => {
  assert.equal(panelComponent(panel(CONSUMER_MANIFEST, "panel-audio")), "transport-deck")
  assert.equal(panelComponent(panel(CONSUMER_MANIFEST, "panel-tray")), "transport-deck")
  assert.equal(
    panelComponent(panel(CONSUMER_MANIFEST, "panel-wifi-popup")),
    "wifi-network-list",
  )
  assert.equal(
    panelComponent(panel(CONSUMER_MANIFEST, "panel-bluetooth-popup")),
    "bluetooth-device-list",
  )
  // The shipped manifest's open flags are all valid.
  assert.deepEqual(validatePanelOpenFlags(CONSUMER_MANIFEST), [])
})
