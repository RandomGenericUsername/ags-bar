/**
 * The settings main-view row model, derived from the manifest (REQ-156).
 *
 * The settings surface was the last live consumer of `PANEL_LAYOUT_TABLE`: a
 * second row list that could disagree with `icon-consumer.yaml`. This module
 * maps the manifest's `panel-settings` elements to the small model MainView
 * renders (tile / mini / slider), so the groups, surfaces, variants, labels and
 * sizes come from the ONE authored manifest. The interactive policy (the Wi-Fi
 * power switch, the live brightness/volume writes) stays in MainView.
 *
 * PURE: no AGS/GTK; the stock-runner suite checks the mapping.
 */

import type {
  ConsumerElement,
  ConsumerManifest,
} from "ags-platform/ports/consumer-manifest"
import type { IconSurface } from "ags-platform/ports/icon-source"
import { flattenElements, manifestPanel, manifestSlot } from "./consumer-model.ts"

/** How the settings main view renders one manifest element. */
export type SettingsRowKind = "tile" | "mini" | "slider"

/** One row in the live MainView order (the manifest's element order). */
export interface SettingsRowModel {
  readonly id: string
  readonly kind: SettingsRowKind
  readonly group: string
  readonly surface: IconSurface
  /** A literal variant, when the manifest names one. */
  readonly variant?: string
  readonly label: string
  readonly min?: number
  readonly iconSize?: number
}

function elementAddress(
  manifest: ConsumerManifest,
  element: ConsumerElement,
): { group: string; surface: IconSurface; variant?: string } | undefined {
  const binding = element as unknown as {
    readonly slot?: string
    readonly group?: string
    readonly surface?: IconSurface
    readonly variant?: string
  }
  if (binding.slot !== undefined) {
    const slot = manifestSlot(manifest, binding.slot)
    return {
      group: slot.group,
      surface: slot.surface,
      ...(slot.variant === undefined ? {} : { variant: slot.variant }),
    }
  }
  if (binding.group === undefined || binding.surface === undefined) return undefined
  return {
    group: binding.group,
    surface: binding.surface,
    ...(binding.variant === undefined ? {} : { variant: binding.variant }),
  }
}

/** The settings panel's standard rows, in manifest order. */
export function settingsRows(
  manifest: ConsumerManifest,
  panelId = "panel-settings",
): readonly SettingsRowModel[] {
  const rows: SettingsRowModel[] = []
  for (const element of flattenElements(manifestPanel(manifest, panelId).elements)) {
    const address = elementAddress(manifest, element)
    if (address === undefined) continue
    const text = (element as { readonly text?: string }).text ?? element.id
    const size = (element as { readonly size?: number }).size
    if (element.kind === "row") {
      rows.push({
        id: element.id,
        kind: "tile",
        ...address,
        label: text,
        ...(size === undefined ? {} : { iconSize: size }),
      })
    } else if (element.kind === "button") {
      rows.push({
        id: element.id,
        kind: "mini",
        ...address,
        label: text,
        ...(size === undefined ? {} : { iconSize: size }),
      })
    } else if (element.kind === "slider") {
      rows.push({
        id: element.id,
        kind: "slider",
        ...address,
        label: text,
        min: 0,
        ...(size === undefined ? {} : { iconSize: size }),
      })
    }
  }
  return rows
}
