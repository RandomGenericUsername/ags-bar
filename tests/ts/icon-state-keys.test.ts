import assert from "node:assert/strict"
import { test } from "node:test"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import {
  iconByStateKey,
  resolveIconSource,
  type IconSurface,
} from "ags-platform/ports/icon-source"
import { createManifestIconProvider } from "ags-platform/ports/icon-provider"
import {
  BAR_ICON_SURFACE,
  PANEL_ICON_SURFACE,
} from "../../lib/icon-surfaces.ts"
import {
  volumeStateKey,
  microphoneStateKey,
} from "../../audio/presentation/bar-indicators.ts"
import {
  POWER_MODES,
  UNLISTED_MODE,
  powerModeStateKey,
} from "../../components/battery/presentation.ts"
import { batteryStateKey } from "../../components/battery/battery-icon.ts"

/**
 * The uniform icon contract, surface-aware (spine AD-7; doc 101 §7; REQ-149).
 *
 * Code emits the pair (surface, state key); the manifest's `bar_mappings.states`
 * maps the key to a variant; the runtime's surface picks the drawing and bakes
 * its ink into the artifact. This suite is PURE (no GTK, no `ags`) and resolves
 * through the REAL committed manifest — the same artifact provisioning installs
 * and the runtime emits — so it also pins the AD-21 single-manifest claim: every
 * key the migrated call sites emit names a variant that actually exists, and a
 * key that does not blanks rather than throws.
 */

const HERE = dirname(fileURLToPath(import.meta.url))
const AGS = join(HERE, "..", "..")
const manifest = JSON.parse(readFileSync(join(AGS, "icons.json"), "utf8")) as Record<
  string,
  unknown
>

/** The manifest-backed provider, over a stable artifact prefix. */
const provider = createManifestIconProvider(manifest, {
  dir: "/icons",
  exists: () => true,
})

interface ManifestGroup {
  variants: Array<{ name: string; output: string }>
  bar_mappings?: { states: Record<string, string> }
}

/** The group entry for `name`, or null when the key is not a group (e.g. the reserved version). */
function group(name: string): ManifestGroup | null {
  const value = manifest[name]
  return value !== null && typeof value === "object" ? (value as ManifestGroup) : null
}

test("the manifest carries the schema_major 2 version alongside its groups", () => {
  assert.equal(manifest.schemaVersion, 2)
})

test("volumeStateKey emits the volume group's state keys", () => {
  assert.equal(volumeStateKey(false, 0.9), "volume-max")
  assert.equal(volumeStateKey(false, 0.3), "volume-low")
  assert.equal(volumeStateKey(true, 0.9), "volume-muted")
  assert.equal(volumeStateKey(false, 0), "volume-muted")
})

test("microphoneStateKey emits the microphone group's state keys", () => {
  assert.equal(microphoneStateKey("mic-on"), "microphone-mic-on")
  assert.equal(microphoneStateKey("mic-off"), "microphone-mic-off")
})

test("powerModeStateKey emits the power-mode group's state keys", () => {
  assert.equal(powerModeStateKey(POWER_MODES[0]), "power-mode-powersave")
  assert.equal(powerModeStateKey(POWER_MODES[1]), "power-mode-balanced")
  assert.equal(powerModeStateKey(POWER_MODES[2]), "power-mode-performance")
  assert.equal(powerModeStateKey(UNLISTED_MODE), "power-mode-unknown")
})

test("each migrated state key resolves through the real manifest to its surface's art", () => {
  const cases: Array<[string, string, IconSurface, string]> = [
    // group, state key, surface, artifact
    ["volume", "volume-medium", BAR_ICON_SURFACE, "volume-medium@wallpaper.svg"],
    ["volume", "volume-medium", PANEL_ICON_SURFACE, "volume-medium@dark-glass.svg"],
    ["microphone", "microphone-mic-off", BAR_ICON_SURFACE, "microphone-mic-off@wallpaper.svg"],
    ["microphone", "microphone-mic-off", PANEL_ICON_SURFACE, "microphone-mic-off@dark-glass.svg"],
    // `power-mode` is a panel-only group: dark glass is its only served surface.
    ["power-mode", "power-mode-powersave", PANEL_ICON_SURFACE, "power-mode-powersave.svg"],
  ]
  for (const [groupName, key, surface, artifact] of cases) {
    const ref = iconByStateKey(groupName, surface, () => key)
    assert.deepEqual(
      resolveIconSource(provider, ref, undefined),
      { kind: "file", path: `/icons/${artifact}` },
      `${groupName}/${key} on ${surface} should resolve to ${artifact}`,
    )
  }
})

test("the battery panel's state key resolves on the panel surface", () => {
  const key = batteryStateKey(0.42, true)
  const ref = iconByStateKey("battery", PANEL_ICON_SURFACE, () => key)
  assert.deepEqual(resolveIconSource(provider, ref, undefined), {
    kind: "file",
    path: "/icons/battery-25-charging@dark-glass.svg",
  })
})

test("an unknown state key blanks, never throws", () => {
  const unknown = iconByStateKey("volume", BAR_ICON_SURFACE, () => "volume-does-not-exist")
  assert.equal(resolveIconSource(provider, unknown, undefined), null)

  // The undeclared power tier's key is deliberately absent: it blanks.
  const unlisted = iconByStateKey(
    "power-mode",
    PANEL_ICON_SURFACE,
    () => powerModeStateKey(UNLISTED_MODE),
  )
  assert.equal(resolveIconSource(provider, unlisted, undefined), null)
})

test("a surface the group does not serve blanks LOUDLY, never borrows another surface's art", () => {
  // `wifi-status` is a wallpaper-only BAR-ONLY family (doc 118 §7: a panel row
  // asking for it has no legal drawing; the ref is wrong, not the manifest).
  const ref = iconByStateKey("wifi-status", PANEL_ICON_SURFACE, () => "no-internet")
  assert.equal(resolveIconSource(provider, ref, undefined), null)
})

test("every declared state key names a variant that exists in its group", () => {
  for (const name of [
    "volume",
    "microphone",
    "power-mode",
    "battery",
    "wifi",
    "wifi-status",
    "ethernet",
    "bluetooth",
  ]) {
    const g = group(name)
    assert.ok(g?.bar_mappings, `${name} must declare bar_mappings`)
    const variantNames = new Set(g.variants.map((v) => v.name))
    for (const [key, variant] of Object.entries(g.bar_mappings.states)) {
      assert.ok(
        variantNames.has(variant),
        `${name}: state key ${key} maps to missing variant ${variant}`,
      )
    }
  }
})
