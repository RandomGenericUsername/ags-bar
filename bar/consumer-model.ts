/**
 * The manifest model: slot lookup + the descriptor emission, PURE.
 *
 * The app loads `icon-consumer.json` (built from the authored
 * `icon-consumer.yaml`) and hands the parsed `ConsumerManifest` here. Keeping
 * the reads in pure functions means the trim tests, the regen-equals gate and
 * the icon inventory all resolve the SAME slots the live widgets do, with no
 * GLib/AGS import (doc 118 §5).
 *
 * A slot is the ONLY place an icon is bound. `slotIcon` turns a slot into the
 * platform `IconRef` the runtime resolves; the widget keeps its own state
 * function (the manifest carries the NAME, the code the function).
 */

import {
  iconByStateKey,
  iconByVariant,
  type IconRef,
} from "ags-platform/ports/icon-source"
import type {
  ConsumerElement,
  ConsumerManifest,
  ConsumerPanel,
  ConsumerSlot,
} from "ags-platform/ports/consumer-manifest"
import {
  stateFn,
  valueFn,
} from "./consumer-registry.ts"
import type { LayoutState } from "./layout-table.ts"

/** The default bar glyph size when a slot does not declare one. */
export const DEFAULT_SLOT_SIZE = 28

/** A manifest slot by id. Throws on an unknown id (a manifest/app bug). */
export function manifestSlot(manifest: ConsumerManifest, id: string): ConsumerSlot {
  const slot = manifest.slots.find((entry) => entry.id === id)
  if (slot === undefined) throw new Error(`no manifest slot "${id}"`)
  return slot
}

/** A manifest panel by id. Throws on an unknown id (a manifest/app bug). */
export function manifestPanel(manifest: ConsumerManifest, id: string): ConsumerPanel {
  const panel = manifest.panels.find((entry) => entry.id === id)
  if (panel === undefined) throw new Error(`no manifest panel "${id}"`)
  return panel
}

/** Every element of a panel, disclosures flattened (document order). */
export function flattenElements(
  elements: readonly ConsumerElement[],
): readonly ConsumerElement[] {
  const all: ConsumerElement[] = []
  for (const element of elements) {
    all.push(element)
    if (element.kind === "disclosure") all.push(...flattenElements(element.elements))
  }
  return all
}

/**
 * The `IconRef` for a slot. A literal `variant` slot needs no state function; a
 * `state` slot takes the widget's own function (which the manifest names in the
 * registry). Group and surface come from the MANIFEST, never from the call site.
 */
export function slotIcon<S>(
  slot: ConsumerSlot,
  stateKey?: (state: S) => string,
): IconRef<S> {
  if (slot.variant !== undefined) {
    return iconByVariant(slot.group, slot.surface, () => slot.variant as string)
  }
  if (stateKey === undefined) {
    throw new Error(`manifest slot "${slot.id}" is a state slot and needs its state function`)
  }
  return iconByStateKey(slot.group, slot.surface, stateKey)
}

/** The true render size of a slot's glyph. */
export function slotSize(slot: ConsumerSlot): number {
  return slot.size ?? DEFAULT_SLOT_SIZE
}

/** A slot's binding resolved against a live snapshot (descriptor + bench). */
export interface ResolvedSlot {
  readonly id: string
  readonly group: string
  readonly surface: ConsumerSlot["surface"]
  readonly stateKey: string
  readonly size: number
  readonly style?: string
}

/**
 * Resolve one slot's CURRENT icon address. The state key comes from the
 * registered state function named by the manifest; a literal-variant slot
 * answers the literal. This is the one place the descriptor and the icon
 * inventory read a slot.
 */
export function resolveSlot(
  manifest: ConsumerManifest,
  id: string,
  state: LayoutState,
): ResolvedSlot {
  const slot = manifestSlot(manifest, id)
  const stateKey =
    slot.variant !== undefined ? slot.variant : stateFn(slot.state)(state)
  return {
    id: slot.id,
    group: slot.group,
    surface: slot.surface,
    stateKey,
    size: slotSize(slot),
    ...(slot.style === undefined ? {} : { style: slot.style }),
  }
}

/** A resolved slot for an ELEMENT's inline binding (no slot reference). */
export interface ResolvedBinding {
  readonly id: string
  readonly group?: string
  readonly surface?: ConsumerSlot["surface"]
  readonly stateKey?: string
  readonly style?: string
  readonly varies?: boolean
}

/**
 * The icon address of an element: either a `slot` reference (resolved through
 * the manifest) or the element's own inline binding. `undefined` when the
 * element carries no glyph.
 */
export function resolveElementBinding(
  manifest: ConsumerManifest,
  element: ConsumerElement,
  state: LayoutState,
): ResolvedBinding | undefined {
  const binding = element as unknown as {
    readonly group?: string
    readonly surface?: ConsumerSlot["surface"]
    readonly state?: string
    readonly variant?: string
    readonly slot?: string
  }
  if (binding.slot !== undefined) {
    const slot = resolveSlot(manifest, binding.slot, state)
    return {
      id: element.id,
      group: slot.group,
      surface: slot.surface,
      stateKey: slot.stateKey,
      ...(slot.style === undefined ? {} : { style: slot.style }),
    }
  }
  if (binding.group === undefined || binding.surface === undefined) return undefined
  const stateKey =
    binding.variant !== undefined
      ? binding.variant
      : binding.state === undefined
        ? undefined
        : stateFn(binding.state)(state)
  return {
    id: element.id,
    group: binding.group,
    surface: binding.surface,
    ...(stateKey === undefined ? {} : { stateKey }),
    ...(binding.state === undefined ? {} : { varies: true }),
  }
}

/** Resolve an element's `value` function (never invents a value). */
export function elementValue(
  element: ConsumerElement,
  state: LayoutState,
): string | number | boolean | undefined {
  const value = (element as { readonly value?: string }).value
  return value === undefined ? undefined : valueFn(value)(state)
}
