import assert from "node:assert/strict"
import { test } from "node:test"
import { loadRuntimeConsumerManifest } from "ags-platform/ports/consumer-runtime"
import { selectConsumerManifest } from "../../bar/consumer-runtime.ts"
import { resolveSlot } from "../../bar/consumer-model.ts"
import { CONSUMER_MANIFEST, CONSUMER_REGISTRY } from "./fixtures/consumer.ts"
import { sampleLayoutState } from "./fixtures/layout-state.ts"

/**
 * REQ-157: the runtime consumer-manifest selection.
 *
 * `bar/consumer.ts` asks the platform's runtime loader for the projection
 * provisioning/the bench write and falls back to the bundled
 * `icon-consumer.json`. These tests exercise the PURE selection half (the GLib
 * adapter is the platform unit's own test) plus the app-side registry guard:
 * runtime preferred, missing → bundled, invalid → bundled with a warning,
 * unregistered code names → bundled with a warning, and the selected manifest
 * still resolves the bar's slots.
 */

const BUNDLED = CONSUMER_MANIFEST

/** A runtime copy of the bundled manifest with one visible difference. */
function runtimeManifest(label = "Runtime panels"): Record<string, unknown> {
  const copy = JSON.parse(JSON.stringify(BUNDLED)) as Record<string, unknown>
  ;(copy.panels as { label: string }[])[0]!.label = label
  return copy
}

function load(data: unknown) {
  return loadRuntimeConsumerManifest(data, BUNDLED, "bar")
}

test("a valid runtime projection is preferred over the bundled manifest", () => {
  const selected = selectConsumerManifest(load(runtimeManifest()), BUNDLED, CONSUMER_REGISTRY)
  assert.equal(selected.source, "runtime")
  assert.equal(selected.issue, undefined)
  assert.equal(selected.warning, undefined)
  assert.equal(selected.manifest.panels[0]!.label, "Runtime panels")
})

test("a missing runtime projection falls back to the bundled manifest silently", () => {
  const warnings: string[] = []
  const selected = selectConsumerManifest(load(undefined), BUNDLED, CONSUMER_REGISTRY, (m) =>
    warnings.push(m),
  )
  assert.equal(selected.source, "bundled")
  assert.match(selected.issue ?? "", /missing/)
  assert.deepEqual(selected.manifest, BUNDLED)
  assert.deepEqual(warnings, [])
})

test("an invalid runtime projection falls back to the bundled manifest with a warning", () => {
  const warnings: string[] = []
  const selected = selectConsumerManifest(load({ version: 99 }), BUNDLED, CONSUMER_REGISTRY, (m) =>
    warnings.push(m),
  )
  assert.equal(selected.source, "bundled")
  assert.match(selected.issue ?? "", /runtime manifest is invalid/)
  assert.deepEqual(selected.manifest, BUNDLED)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0]!, /consumer "bar".*using the bundled manifest/)
})

test("a runtime projection naming an unregistered function falls back to bundled", () => {
  const runtime = runtimeManifest()
  ;(runtime.panels as { trigger: { open: string } }[])[0]!.trigger.open = "notRegisteredOpen"
  const warnings: string[] = []
  const selected = selectConsumerManifest(load(runtime), BUNDLED, CONSUMER_REGISTRY, (m) =>
    warnings.push(m),
  )
  assert.equal(selected.source, "bundled")
  assert.match(selected.issue ?? "", /unregistered function|unregistered functions/)
  assert.deepEqual(selected.manifest, BUNDLED)
  assert.equal(warnings.length, 1)
  assert.match(warnings[0]!, /notRegisteredOpen/)
})

test("the selected manifest still resolves the bar's slots", () => {
  const selected = selectConsumerManifest(load(runtimeManifest()), BUNDLED, CONSUMER_REGISTRY)
  const state = sampleLayoutState()
  const battery = resolveSlot(selected.manifest, "bar-battery", state)
  const audio = resolveSlot(selected.manifest, "bar-audio", state)

  assert.equal(battery.group, "battery")
  assert.equal(battery.surface, "wallpaper")
  assert.equal(audio.group, "volume")
  assert.equal(audio.surface, "wallpaper")
  // The selected manifest is the runtime copy, not the bundled fixture.
  assert.equal(selected.manifest.panels[0]!.label, "Runtime panels")
})
