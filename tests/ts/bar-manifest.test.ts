import assert from "node:assert/strict"
import { test } from "node:test"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import { BAR_MANIFEST } from "../../bar/bar-manifest.ts"
import { DEFAULT_LAYOUT } from "../../bar/layout.default.ts"
import { CONSUMER_MANIFEST } from "./fixtures/consumer.ts"

/**
 * The pure `bar-manifest` (spine AD-14; ags-bar-validation task 1.1).
 *
 * This suite importing the manifest under plain `node --test` IS the purity
 * check: `bar-manifest.ts` carries zero runtime imports, so a GJS/GTK/`ags`
 * edge introduced there fails here with a resolve error on a stock runner.
 *
 * Icon groups are no longer declared here (REQ-155): the authored
 * `icon-consumer.yaml` binds every glyph, and the install gate derives the
 * group set from it. These tests keep the CAPABILITY declarations honest.
 */

const HERE = dirname(fileURLToPath(import.meta.url))
const AGS = join(HERE, "..", "..")
const iconsJson = JSON.parse(readFileSync(join(AGS, "icons.json"), "utf8")) as Record<
  string,
  unknown
>

function defaultLayoutIds(): string[] {
  return [
    ...(DEFAULT_LAYOUT.sections.start ?? []),
    ...(DEFAULT_LAYOUT.sections.center ?? []),
    ...(DEFAULT_LAYOUT.sections.end ?? []),
  ].map((entry) => entry.id)
}

test("the manifest declares a unique non-empty id per capability", () => {
  const ids = BAR_MANIFEST.capabilities.map((c) => c.id)
  assert.ok(ids.length > 0)
  for (const id of ids) assert.notEqual(id, "")
  assert.equal(new Set(ids).size, ids.length)
})

test("every default-layout widget is a declared capability", () => {
  const ids = new Set(BAR_MANIFEST.capabilities.map((c) => c.id))
  for (const id of defaultLayoutIds()) {
    assert.ok(ids.has(id), `default layout id ${id} has no manifest capability`)
  }
})

test("no capability takes params today, and none repeats", () => {
  for (const capability of BAR_MANIFEST.capabilities) {
    assert.deepEqual(capability.params, [], `${capability.id} declares params`)
    assert.equal(capability.multi, false)
  }
})

test("icon groups are bound ONLY by the consumer manifest", () => {
  // A capability carries no icon address; the manifest's slots do.
  for (const capability of BAR_MANIFEST.capabilities) {
    assert.equal(
      Object.prototype.hasOwnProperty.call(capability, "iconGroup"),
      false,
      `${capability.id} still carries an iconGroup`,
    )
  }
  const bound = new Set(CONSUMER_MANIFEST.slots.map((slot) => slot.group))
  assert.ok(bound.size > 0)
  for (const group of bound) {
    assert.ok(
      iconsJson[group] !== undefined,
      `manifest slot group ${group} is not an icons.json group`,
    )
  }
})
