import assert from "node:assert/strict"
import { test } from "node:test"
import { CAPABILITIES } from "../../bar/capabilities.ts"
import {
  collectManifestUsages,
  deriveIconGroups,
} from "../../bar/icon-inventory.ts"
import { BAR_LAYOUT_TABLE } from "../../bar/layout-table.ts"
import { flattenElements, manifestSlot } from "../../bar/consumer-model.ts"
import { validateIcons } from "../../bar/validate.ts"
import { CONSUMER_MANIFEST, iconsArtifact } from "./fixtures/consumer.ts"

/**
 * REQ-155: the icon inventory is DERIVED from the authored consumer manifest.
 *
 * The manifest's slots + panel elements are the only binding source; the
 * install gate derives the group set from them and validates the bundled
 * `icons.json` against it. This suite pins that derivation to the v1.5.0
 * family model and keeps the retired vocabulary gone.
 */

const artifact = iconsArtifact()

test("the derived group set is the manifest walk, not a hand list", () => {
  const groups = deriveIconGroups(CONSUMER_MANIFEST, artifact).map((group) => group.name)
  for (const name of [
    "app-icons",
    "battery",
    "bluetooth",
    "bluetooth-signal",
    "brightness",
    "btop",
    "ethernet",
    "hyprmod",
    "info",
    "media",
    "microphone",
    "password",
    "power-menu",
    "settings",
    "thunderbird",
    "volume",
    "wifi",
    "wifi-radio",
    "wifi-status",
  ]) {
    assert.ok(groups.includes(name), `derived inventory omits ${name}`)
  }
  // The recording slot is drawn by the capture app, not the bar.
  assert.ok(!groups.includes("capture-tool"), "the bar must not claim capture-tool")
  // The retired families are gone from the manifest entirely.
  for (const retired of [
    "network",
    "settings-panel",
    "media-controls",
    "media-transport",
    "media-transport-panel",
  ]) {
    assert.ok(!groups.includes(retired), `${retired} is retired and must not be bound`)
    assert.equal(artifact[retired], undefined, `${retired} is not in the v1.5.0 corpus`)
  }
})

test("the derived inventory validates the real artifact", () => {
  const result = validateIcons(artifact, deriveIconGroups(CONSUMER_MANIFEST, artifact))
  assert.deepEqual(result.issues, [])
  assert.equal(result.ok, true)
})

test("every bar slot is a declared corpus group that serves its surface", () => {
  for (const slot of CONSUMER_MANIFEST.slots) {
    const group = artifact[slot.group] as
      | { surface?: string; serves?: readonly string[]; styles?: readonly string[] }
      | undefined
    assert.ok(group, `slot ${slot.id} names unknown group ${slot.group}`)
    const serves = group.serves ?? (group.surface === undefined ? [] : [group.surface])
    assert.ok(
      serves.includes(slot.surface),
      `slot ${slot.id} binds ${slot.group} on ${slot.surface}, group serves [${serves.join(", ")}]`,
    )
    if (slot.style !== undefined) {
      assert.ok(
        group.styles?.includes(slot.style),
        `slot ${slot.id} names style ${slot.style}, group declares [${group.styles?.join(", ")}]`,
      )
    }
  }
})

test("collectManifestUsages separates the bar band from the panels", () => {
  const usages = collectManifestUsages(CONSUMER_MANIFEST)
  const bar = new Set(usages.filter((usage) => usage.context === "bar").map((u) => u.group))
  const panel = new Set(usages.filter((usage) => usage.context === "panel").map((u) => u.group))
  // app-icons is dark-glass-only brand art: it is a bar-strip draw site.
  assert.ok(bar.has("app-icons"))
  assert.ok(panel.has("wifi"))
  assert.ok(panel.has("bluetooth-signal"))
  assert.ok(panel.has("password"))
  assert.ok(panel.has("info"))
})

test("every panel element with a glyph names a declared group", () => {
  for (const panel of CONSUMER_MANIFEST.panels) {
    for (const element of flattenElements(panel.elements)) {
      const group = (element as { readonly group?: string }).group
      if (group === undefined) continue
      assert.ok(artifact[group] !== undefined, `${panel.id}/${element.id} names ${group}`)
    }
  }
})

test("every icon-bearing bar row resolves to a declared manifest slot", () => {
  for (const row of BAR_LAYOUT_TABLE) {
    if (row.slot === undefined) continue
    if (row.kind === "tray" || row.kind === "recording") continue
    // The network row declares three slots and picks one from the reading.
    if (row.id === "network") {
      for (const id of ["bar-network", "bar-network-wifi-status", "bar-network-ethernet"]) {
        assert.ok(manifestSlot(CONSUMER_MANIFEST, id))
      }
      continue
    }
    assert.ok(manifestSlot(CONSUMER_MANIFEST, row.slot), `${row.id} -> ${row.slot}`)
  }
})

test("the five declared panel triggers resolve, and the in-panel ones are elements", () => {
  const slotIds = new Set(CONSUMER_MANIFEST.slots.map((slot) => slot.id))
  const elementIds = new Set(
    CONSUMER_MANIFEST.panels.flatMap((panel) =>
      flattenElements(panel.elements).map((element) => element.id),
    ),
  )
  for (const panel of CONSUMER_MANIFEST.panels) {
    assert.ok(
      slotIds.has(panel.trigger.slot) || elementIds.has(panel.trigger.slot),
      `${panel.id} trigger ${panel.trigger.slot} is neither a slot nor an element`,
    )
  }
  // The bar-level triggers are emitted slot ids; the popovers trigger from an
  // element inside their owner.
  assert.deepEqual(
    CONSUMER_MANIFEST.panels
      .map((panel) => panel.trigger.slot)
      .filter((id) => id.startsWith("bar-")),
    ["bar-settings", "bar-network", "bar-bluetooth", "bar-battery", "bar-audio", "bar-media"],
  )
  assert.ok(elementIds.has("panel-wifi"))
  assert.ok(elementIds.has("panel-bluetooth"))
  assert.ok(elementIds.has("panel-audio-gear"))
  assert.ok(elementIds.has("panel-wifi-popup-gear"))
})

test("the capability declarations carry no icon address any more", () => {
  for (const capability of CAPABILITIES) {
    assert.equal(
      Object.prototype.hasOwnProperty.call(capability, "iconGroup"),
      false,
      `${capability.id} still declares an iconGroup`,
    )
  }
  // The manifest's slot ids are unique (the platform reader already enforces
  // this; the assertion names the invariant for readers of this suite).
  const ids = CONSUMER_MANIFEST.slots.map((slot) => slot.id)
  assert.equal(new Set(ids).size, ids.length)
})
