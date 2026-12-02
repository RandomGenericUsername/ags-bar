/**
 * The app's manifest binding (doc 118 §4; REQ-155).
 *
 * The AUTHORED source is `icon-consumer.yaml`; the build generates
 * `icon-consumer.json` from it (`make consumer`) and the app imports that JSON
 * — no YAML parser, no second reader. The platform validates the shape
 * (`readConsumerManifest`), lints the corpus facts against the bundled
 * `icons.json` (`lintConsumerManifest`, through the platform registry) and
 * lints every code name against `consumer-registry.json`
 * (`lintConsumerNames`).
 *
 * A SHAPE error is a build bug: the bundled file is gated, so it throws at
 * module load instead of half-rendering the bar. A CORPUS issue (a group the
 * deployed projection lacks) degrades: it is logged once and the runtime icon
 * chain blanks that glyph, exactly as REQ-153 specifies.
 */

import type { IconRef } from "ags-platform/ports/icon-source"
import type { IconGroup } from "ags-platform/ports/icon-source"
import {
  lintConsumerManifest,
  lintConsumerNames,
  readConsumerManifest,
  readConsumerRegistry,
} from "ags-platform/ports/consumer-manifest"
import { registryProvider } from "ags-platform/adapters/icon"
import manifestData from "../icon-consumer.json"
import registryData from "../consumer-registry.json"
import {
  flattenElements,
  manifestSlot,
  resolveSlot,
  slotIcon,
  slotSize,
  type ResolvedSlot,
} from "./consumer-model"
import type { LayoutState } from "./layout-table"

/** The validated manifest this build ships. */
export const CONSUMER_MANIFEST = readConsumerManifest(manifestData)

/** The build-time code registry this build ships. */
export const CONSUMER_REGISTRY = readConsumerRegistry(registryData)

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
