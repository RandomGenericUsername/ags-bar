/**
 * The app's manifest binding (doc 118 §4; REQ-155; ags-platform v1.9.2).
 *
 * The AUTHORED source is `icon-consumer.yaml`; the build generates
 * `icon-consumer.json` from it (`make consumer`) and the app imports that JSON
 * — no YAML parser, no second reader. The platform's runtime loader reads the
 * live projection provisioning/the bench write under `XDG_DATA_HOME` and falls
 * back to that bundled JSON; the app then guards the loaded manifest's code
 * names against `consumer-registry.json` before using it. The platform lints
 * the corpus facts against the bundled `icons.json`
 * (`lintConsumerManifest`, through the platform registry).
 *
 * A SHAPE error in the BUNDLED file is a build bug: it throws at module load
 * instead of half-rendering the bar. A bad runtime projection degrades to the
 * bundled manifest with one warning. A CORPUS issue (a group the deployed
 * projection lacks) degrades: it is logged once and the runtime icon chain
 * blanks that glyph, exactly as REQ-153 specifies.
 */

import type { IconRef } from "ags-platform/ports/icon-source"
import type { IconGroup } from "ags-platform/ports/icon-source"
import {
  lintConsumerManifest,
  lintConsumerNames,
  readConsumerRegistry,
} from "ags-platform/ports/consumer-manifest"
import { registryProvider } from "ags-platform/adapters/icon"
import { loadRuntimeConsumerManifest } from "ags-platform/adapters/consumer-runtime"
import manifestData from "../icon-consumer.json"
import registryData from "../consumer-registry.json"
import { selectConsumerManifest } from "./consumer-runtime"
import {
  flattenElements,
  manifestSlot,
  resolveSlot,
  slotIcon,
  slotSize,
  type ResolvedSlot,
} from "./consumer-model"
import type { LayoutState } from "./layout-table"

/** The build-time code registry this build ships. */
export const CONSUMER_REGISTRY = readConsumerRegistry(registryData)

/**
 * The runtime projection when provisioning/the bench wrote one, else the
 * bundled manifest. A runtime manifest that names code this app does not
 * register falls back to the bundled copy (see `selectConsumerManifest`).
 */
export const CONSUMER_MANIFEST = selectConsumerManifest(
  loadRuntimeConsumerManifest("bar", manifestData),
  manifestData,
  CONSUMER_REGISTRY,
).manifest

function declaredGroups(): readonly string[] {
  const names = new Set<string>()
  for (const slot of CONSUMER_MANIFEST.slots) names.add(slot.group)
  for (const panel of CONSUMER_MANIFEST.panels) {
    for (const element of flattenElements(panel.elements)) {
      const group = (element as { readonly group?: string }).group
      if (group !== undefined) names.add(group)
    }
  }
  return [...names]
}

// Corpus lint against the bundled projection. Degrade (log), never crash.
const corpus: Record<string, IconGroup> = {}
for (const name of declaredGroups()) {
  const group = registryProvider.group(name)
  if (group !== null) corpus[name] = group
}
for (const issue of lintConsumerManifest(CONSUMER_MANIFEST, corpus)) {
  console.error(`ags-bar: icon-consumer.yaml: ${issue.where}: ${issue.message}`)
}
for (const issue of lintConsumerNames(CONSUMER_MANIFEST, CONSUMER_REGISTRY)) {
  console.error(`ags-bar: icon-consumer.yaml: ${issue.where}: ${issue.message}`)
}

/** The `IconRef` for a manifest slot (group/surface/size come from the slot). */
export function manifestSlotIcon<S>(
  id: string,
  stateKey?: (state: S) => string,
): IconRef<S> {
  return slotIcon(manifestSlot(CONSUMER_MANIFEST, id), stateKey)
}

/** The true render size of a manifest slot's glyph. */
export function manifestSlotSize(id: string): number {
  return slotSize(manifestSlot(CONSUMER_MANIFEST, id))
}

/** A slot's current address for the descriptor. */
export function manifestSlotResolved(id: string, state: LayoutState): ResolvedSlot {
  return resolveSlot(CONSUMER_MANIFEST, id, state)
}
