import assert from "node:assert/strict"
import { test } from "node:test"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import { readIconConsumerDeclaration } from "ags-platform/ports/icon-consumers"
import { CAPABILITIES } from "../../bar/capabilities.ts"
import {
  deriveConsumerDeclaration,
  deriveIconGroups,
  renderConsumerYaml,
  renderIconGroupModule,
} from "../../bar/icon-inventory.ts"
import { BAR_MANIFEST } from "../../bar/bar-manifest.ts"
import { BAR_LAYOUT_TABLE, PANEL_TABLE } from "../../bar/layout-table.ts"
import { validateIcons } from "../../bar/validate.ts"

/**
 * REQ-154: the bar manifest and its consumer declaration are DERIVED, not
 * hand-listed. This suite pins the derivation against the committed artifacts:
 * the two generated files must byte-equal a fresh walk, the consumer
 * declaration must pass the platform shape reader, and the dead/phantom
 * vocabulary must stay gone.
 */

const HERE = dirname(fileURLToPath(import.meta.url))
const AGS = join(HERE, "..", "..")
const artifact = JSON.parse(readFileSync(join(AGS, "icons.json"), "utf8")) as Record<
  string,
  unknown
>

test("the derived group set is the table/capability walk, not a hand list", () => {
  const groups = deriveIconGroups(CAPABILITIES, artifact).map((group) => group.name)
  // Groups the old hand list omitted and REQ-154 adds.
  for (const name of [
    "brightness",
    "app-icons",
    "media-transport",
    "media-transport-panel",
    "power-mode",
  ]) {
    assert.ok(groups.includes(name), `derived manifest omits ${name}`)
  }
  // The recording slot is drawn by the capture app, not the bar.
  assert.ok(!groups.includes("capture-tool"), "the bar must not claim capture-tool")
  // The hand list's drift is gone.
  assert.ok(!groups.includes("media"), "the phantom media group is gone")
})

test("the committed generated manifest is a fresh walk", () => {
  const groups = deriveIconGroups(CAPABILITIES, artifact)
  const text = readFileSync(join(AGS, "bar/bar-manifest.generated.ts"), "utf8")
  assert.equal(text, renderIconGroupModule(groups))
  assert.deepEqual(
    BAR_MANIFEST.iconGroups.map((group) => group.name),
    groups.map((group) => group.name),
  )
})

test("the derived manifest validates the real artifact", () => {
  const groups = deriveIconGroups(CAPABILITIES, artifact)
  const result = validateIcons(artifact, groups)
  assert.deepEqual(result.issues, [])
  assert.equal(result.ok, true)
})

test("the dead settings-panel signal variants are not in the bar input set", () => {
  const groups = deriveIconGroups(CAPABILITIES, artifact)
  const settingsPanel = groups.find((group) => group.name === "settings-panel")
  assert.ok(settingsPanel !== undefined)
  assert.deepEqual(settingsPanel.states, [])
  for (const dead of ["signal-low", "signal-medium", "signal-good", "signal-high"]) {
    assert.ok(
      !groups.some((group) => group.states.includes(dead)),
      `${dead} must stay corpus-only`,
    )
  }
})

test("the committed consumer declaration is a fresh walk and passes the platform reader", () => {
  const declaration = deriveConsumerDeclaration(CAPABILITIES, artifact)
  const text = readFileSync(join(AGS, "icon-consumers.yaml"), "utf8")
  assert.equal(text, renderConsumerYaml(declaration))

  const parsed = readIconConsumerDeclaration(declaration, "bar")
  assert.equal(parsed.id, "bar")
  assert.deepEqual(parsed.surfaces, ["dark-glass", "wallpaper"])
  assert.deepEqual(parsed.groups, declaration.groups)
  assert.deepEqual(
    parsed.categories.map((category) => category.label),
    ["Bar", "Panels"],
  )
})

test("the bar category is every wallpaper group the strip draws", () => {
  const declaration = deriveConsumerDeclaration(CAPABILITIES, artifact)
  const bar = declaration.categories.find((category) => category.label === "Bar")
  assert.ok(bar !== undefined)
  assert.equal(bar.context, "bar")
  assert.deepEqual(bar.groups, [
    "battery",
    "bluetooth",
    "btop",
    "media-controls",
    "media-transport",
    "media-transport-panel",
    "microphone",
    "network",
    "power-menu",
    "settings",
    "thunderbird",
    "tray",
    "volume",
  ])
  // app-icons is dark-glass-only and is declared by the Panels category.
  assert.ok(!bar.groups.includes("app-icons"))
})

test("the panels category opens from the six emitted slot ids", () => {
  const declaration = deriveConsumerDeclaration(CAPABILITIES, artifact)
  const panels = declaration.categories.find((category) => category.label === "Panels")
  assert.ok(panels !== undefined)
  assert.equal(panels.context, "panel")
  assert.deepEqual(panels.opens_from, [
    "bar-settings",
    "bar-network",
    "bar-bluetooth",
    "bar-battery",
    "bar-audio",
    "bar-media",
  ])
  for (const name of ["app-icons", "brightness", "power-mode", "settings-panel"]) {
    assert.ok(panels.groups.includes(name), `panels category omits ${name}`)
  }
})

test("every bar-level panel trigger is an emitted slot id", () => {
  const slotById = new Map(
    BAR_LAYOUT_TABLE.flatMap((row) =>
      row.slot === undefined ? [] : [[row.id, row.slot] as const],
    ),
  )
  const pairs: ReadonlyArray<readonly [string, string]> = [
    ["settings", "bar-settings"],
    ["network", "bar-network"],
    ["bluetooth", "bar-bluetooth"],
    ["battery", "bar-battery"],
    ["audio-output", "bar-audio"],
    ["media-strip", "bar-media"],
  ]
  for (const [layoutId, slot] of pairs) {
    assert.equal(slotById.get(layoutId), slot, `${layoutId} must emit slot ${slot}`)
  }

  const triggers = PANEL_TABLE.map((row) => row.trigger.nodeId).filter((id) =>
    id.startsWith("bar-"),
  )
  assert.deepEqual(triggers, pairs.map(([, slot]) => slot))
  for (const [oldId] of pairs) {
    // The OLD layout id is not a trigger any more.
    assert.ok(
      !PANEL_TABLE.some((row) => row.trigger.nodeId === oldId),
      `stale trigger ${oldId}`,
    )
  }
})
