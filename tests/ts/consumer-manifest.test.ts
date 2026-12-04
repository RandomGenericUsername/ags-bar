import assert from "node:assert/strict"
import { test } from "node:test"
import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import {
  lintConsumerManifest,
  lintConsumerNames,
  readConsumerManifest,
  type ConsumerManifest,
} from "ags-platform/ports/consumer-manifest"
import { readIconGroup } from "ags-platform/ports/icon-manifest"
import {
  buildBarDescriptor,
  buildManifestDescriptor,
} from "../../bar/manifest-descriptor.ts"
import { manifestSlot } from "../../bar/consumer-model.ts"
import { sampleLayoutState } from "./fixtures/layout-state.ts"
import {
  CONSUMER_MANIFEST,
  CONSUMER_REGISTRY,
  iconsArtifact,
} from "./fixtures/consumer.ts"

/**
 * REQ-155: the consumer manifest is the ONE authored source.
 *
 * These are the app-side gates doc 118 §6 names:
 *  - the manifest id is the app, every shape rule holds (the fixture reader);
 *  - every slot/element group exists in the corpus and serves its surface
 *    (`lintConsumerManifest`);
 *  - every state/value/condition/action name is registered
 *    (`lintConsumerNames` over `consumer-registry.json`);
 *  - the emitted descriptor matches the manifest (the regen-equals gate);
 *  - the bundled `icons.json` is the pinned v1.5.0 projection.
 */

const HERE = dirname(fileURLToPath(import.meta.url))
const AGS = join(HERE, "..", "..")

function corpus(): Record<string, ReturnType<typeof readIconGroup>> {
  const artifact = iconsArtifact()
  const names = new Set<string>()
  for (const slot of CONSUMER_MANIFEST.slots) names.add(slot.group)
  for (const panel of CONSUMER_MANIFEST.panels) {
    for (const element of panel.elements) {
      const group = (element as { readonly group?: string }).group
      if (group !== undefined) names.add(group)
      if (element.kind === "disclosure") {
        for (const child of element.elements) {
          const childGroup = (child as { readonly group?: string }).group
          if (childGroup !== undefined) names.add(childGroup)
        }
      }
    }
  }
  const groups: Record<string, ReturnType<typeof readIconGroup>> = {}
  for (const name of names) groups[name] = readIconGroup(artifact[name], name)
  return groups
}

test("the manifest is the bar's, version 1, with unique ids", () => {
  assert.equal(CONSUMER_MANIFEST.version, 1)
  assert.equal(CONSUMER_MANIFEST.id, "bar")
  const ids = [
    ...CONSUMER_MANIFEST.slots.map((slot) => slot.id),
    ...CONSUMER_MANIFEST.panels.map((panel) => panel.id),
  ]
  assert.equal(new Set(ids).size, ids.length)
})

test("every slot and panel element binds a real corpus group/surface/style/variant", () => {
  const issues = lintConsumerManifest(CONSUMER_MANIFEST, corpus())
  assert.deepEqual(issues, [])
})

test("every code name the manifest uses is registered", () => {
  const issues = lintConsumerNames(CONSUMER_MANIFEST, CONSUMER_REGISTRY)
  assert.deepEqual(issues, [])
})

test("the three runtime Network slots share one visual spot", () => {
  const expected = ["bar-network", "bar-network-wifi-status", "bar-network-ethernet"]
  const network = CONSUMER_MANIFEST.slots.filter((slot) => slot.spot === "network")
  assert.deepEqual(network.map((slot) => slot.id), expected)

  // Every other slot remains its own place: no spot field at all.
  for (const slot of CONSUMER_MANIFEST.slots) {
    if (expected.includes(slot.id)) {
      assert.equal(slot.spot, "network", `${slot.id} spot`)
    } else {
      assert.equal("spot" in slot, false, `${slot.id} must not carry a spot`)
    }
  }
})

test("the platform reader accepts the built manifest's spot grouping", () => {
  const raw = JSON.parse(
    readFileSync(join(AGS, "icon-consumer.json"), "utf8"),
  ) as unknown
  const parsed = readConsumerManifest(raw)
  assert.deepEqual(
    parsed.slots.filter((slot) => slot.spot === "network").map((slot) => slot.id),
    ["bar-network", "bar-network-wifi-status", "bar-network-ethernet"],
  )
  assert.equal(Object.isFrozen(parsed.slots), true)
})

test("spot is a slot grouping only; the code registry is unchanged", () => {
  const registry = readFileSync(join(AGS, "consumer-registry.json"), "utf8")
  assert.doesNotMatch(registry, /"spot"/)
  assert.deepEqual(
    Object.keys(CONSUMER_REGISTRY).sort(),
    ["actions", "conditions", "states", "values"],
  )
})

test("the registry declares the four buckets and every trigger open flag", () => {
  assert.deepEqual(
    Object.keys(CONSUMER_REGISTRY).sort(),
    ["actions", "conditions", "states", "values"],
  )
  const states = new Set(CONSUMER_REGISTRY.states)
  for (const panel of CONSUMER_MANIFEST.panels) {
    assert.ok(states.has(panel.trigger.open), `${panel.id} trigger ${panel.trigger.open}`)
  }
  const conditions = new Set(CONSUMER_REGISTRY.conditions)
  for (const panel of CONSUMER_MANIFEST.panels) {
    if (panel.visibleWhen === undefined) continue
    assert.ok(conditions.has(panel.visibleWhen), `${panel.id} visibleWhen ${panel.visibleWhen}`)
  }
})

test("THE REGEN-EQUALS GATE: the emitted descriptor matches the manifest", () => {
  const state = sampleLayoutState()
  const descriptor = buildManifestDescriptor(state, CONSUMER_MANIFEST)

  // Bar entries: every address is the manifest slot's address.
  for (const entry of buildBarDescriptor(state, CONSUMER_MANIFEST)) {
    if (!("slot" in entry) || entry.kind === "tray" || entry.kind === "recording") continue
    if (entry.kind === "media") {
      for (const mediaSlot of entry.slots) {
        const slot = manifestSlot(CONSUMER_MANIFEST, mediaSlot.slot)
        assert.equal(mediaSlot.group, slot.group, `${slot.id} group`)
        assert.equal(mediaSlot.surface, slot.surface, `${slot.id} surface`)
      }
      continue
    }
    const slot = manifestSlot(CONSUMER_MANIFEST, entry.slot)
    assert.equal(entry.group, slot.group, `${slot.id} group`)
    assert.equal(entry.surface, slot.surface, `${slot.id} surface`)
    if (slot.variant !== undefined) {
      assert.equal((entry as { stateKey: string }).stateKey, slot.variant, `${slot.id} variant`)
    }
  }

  // Panels: one descriptor panel per manifest panel, same order and ids.
  assert.deepEqual(
    descriptor.panels.map((panel) => panel.id),
    CONSUMER_MANIFEST.panels.map((panel) => panel.id),
  )
  for (const [index, panel] of descriptor.panels.entries()) {
    const source = CONSUMER_MANIFEST.panels[index]!
    assert.equal(panel.trigger?.nodeId, source.trigger.slot)
    assert.equal(panel.trigger?.openStateKey, source.trigger.open)
    assert.equal(panel.parent, source.parent)
  }

  // Settings rows: the descriptor's top-level panel is the manifest's rows.
  const settingsRows = CONSUMER_MANIFEST.panels
    .find((panel) => panel.id === "panel-settings")!
    .elements.filter((element) => element.kind === "row" || element.kind === "slider" || element.kind === "button")
    .map((element) => element.id)
  assert.deepEqual(descriptor.panel.rows.map((row) => row.slot), settingsRows)
})

test("the bundled icons.json is the pinned v1.5.0 projection (28,173 bytes)", () => {
  const bytes = readFileSync(join(AGS, "icons.json"))
  assert.equal(bytes.length, 28173)
  assert.equal(
    createHash("sha256").update(bytes).digest("hex"),
    "fb91d5890e72ac1ed852445dba2526149ac7feb55827735128c66cc21506d76a",
  )
})

test("the manifest is the only authored file: no legacy declaration remains", () => {
  for (const gone of ["icon-consumers.yaml", "bar/bar-manifest.generated.ts"]) {
    assert.throws(() => readFileSync(join(AGS, gone)), `${gone} must be deleted`)
  }
  // The generated JSON is the app's import and is derived from the YAML by
  // `make consumer`; the YAML itself is shipped in the tag.
  assert.ok(readFileSync(join(AGS, "icon-consumer.yaml"), "utf8").includes("version: 1"))
  const manifest = JSON.parse(
    readFileSync(join(AGS, "icon-consumer.json"), "utf8"),
  ) as ConsumerManifest
  assert.deepEqual(manifest, JSON.parse(JSON.stringify(CONSUMER_MANIFEST)))
})
