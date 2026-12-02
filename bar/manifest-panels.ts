/**
 * The manifest panel model (REQ-156; doc 118 §4.5).
 *
 * Phase 1 (`REQ-155`) made `icon-consumer.yaml` the authored source of the bar
 * strip and the descriptor. This module is the PURE half of phase 2: it decides
 * which manifest panels the generic host owns, what open flag a manifest-only
 * panel uses, which slots need a generic bar item, and how a bespoke panel is
 * routed to its `component` renderer.
 *
 * A panel is MANIFEST-ONLY when its trigger's `open` flag is not one of the
 * app's existing overlay flags (`OPEN_FLAGS`). Its flag is derived from the
 * panel id (`<panelId>Open`, e.g. `panel-quickOpen`) and the host owns it, so a
 * new standard panel needs no code. An existing panel keeps its registered
 * flag. A manifest-only panel that names any other flag is a manifest bug and
 * fails the build (a state name must never be silently invented).
 *
 * PURE: no GTK, no AGS, no JSX; the live host and the stock-runner tests read
 * the same rules.
 */

import type {
  ConsumerManifest,
  ConsumerPanel,
  ConsumerSlot,
} from "ags-platform/ports/consumer-manifest"
import { OPEN_FLAGS } from "./consumer-registry.ts"
import { flattenElements } from "./consumer-model.ts"
import { BAR_LAYOUT_TABLE } from "./layout-table.ts"

/** The open flags the app's own overlay modules already register. */
export const EXISTING_OPEN_FLAGS: ReadonlySet<string> = new Set(OPEN_FLAGS)

/**
 * The manifest slots that already have a placement in `BAR_LAYOUT_TABLE`.
 *
 * The media strip and the three network families are drawn by ONE table row
 * each, so their sibling slots are placed too and must not become generic bar
 * items (that would draw the glyph twice).
 */
const MEDIA_STRIP_SLOT_IDS = [
  "bar-media",
  "bar-media-shuffle",
  "bar-media-previous",
  "bar-media-play",
  "bar-media-next",
  "bar-media-repeat",
] as const

const NETWORK_SLOT_IDS = [
  "bar-network",
  "bar-network-wifi-status",
  "bar-network-ethernet",
] as const

/** Every slot id the placement table (or a row's alternative reading) draws. */
export function placedSlotIds(): ReadonlySet<string> {
  const ids = new Set<string>(MEDIA_STRIP_SLOT_IDS)
  for (const id of NETWORK_SLOT_IDS) ids.add(id)
  for (const row of BAR_LAYOUT_TABLE) {
    if (row.slot !== undefined) ids.add(row.slot)
  }
  return ids
}

/** The open flag a manifest-only panel derives from its id. */
export function derivedPanelOpenFlag(panelId: string): string {
  return `${panelId}Open`
}

/** Whether a flag is one the app's existing overlays already register. */
export function isExistingOpenFlag(flag: string): boolean {
  return EXISTING_OPEN_FLAGS.has(flag)
}

/**
 * Whether the generic host owns this panel's open state.
 *
 * Existing overlays keep their registered flag; every other panel is
 * manifest-only and its open flag is host-managed.
 */
export function isHostManagedPanel(panel: ConsumerPanel): boolean {
  return !isExistingOpenFlag(panel.trigger.open)
}

/** The manifest-only panels, in manifest order. */
export function hostManagedPanels(
  manifest: ConsumerManifest,
): readonly ConsumerPanel[] {
  return manifest.panels.filter(isHostManagedPanel)
}

/** The open flags the generic host owns, in manifest order. */
export function hostManagedOpenFlags(
  manifest: ConsumerManifest,
): readonly string[] {
  return hostManagedPanels(manifest).map((panel) => panel.trigger.open)
}

/** One manifest open-flag mistake. */
export interface PanelOpenFlagIssue {
  readonly panelId: string
  readonly flag: string
  readonly message: string
}

/**
 * Validate the open-flag rule:
 *
 * - a registered flag is an existing panel and is accepted as-is;
 * - an unregistered flag must be exactly the derived `<panelId>Open`, so a
 *   typo fails the build instead of silently managing a second flag.
 */
export function validatePanelOpenFlags(
  manifest: ConsumerManifest,
): readonly PanelOpenFlagIssue[] {
  const issues: PanelOpenFlagIssue[] = []
  for (const panel of manifest.panels) {
    if (isHostManagedPanel(panel)) {
      const expected = derivedPanelOpenFlag(panel.id)
      if (panel.trigger.open !== expected) {
        issues.push({
          panelId: panel.id,
          flag: panel.trigger.open,
          message: `manifest-only panel "${panel.id}" must use the derived open flag "${expected}", got "${panel.trigger.open}"`,
        })
      }
    }
  }
  return issues
}

/** A slot that is a panel trigger but has no placement row yet. */
export function manifestOnlyTriggerSlots(
  manifest: ConsumerManifest,
  placed: ReadonlySet<string> = placedSlotIds(),
): readonly ConsumerSlot[] {
  const triggers = new Set(
    hostManagedPanels(manifest).map((panel) => panel.trigger.slot),
  )
  const byId = new Map(manifest.slots.map((slot) => [slot.id, slot]))
  const slots: ConsumerSlot[] = []
  for (const trigger of triggers) {
    const slot = byId.get(trigger)
    if (slot === undefined) continue
    if (placed.has(slot.id)) continue
    slots.push(slot)
  }
  // Preserve the manifest's slot order, not trigger order.
  return manifest.slots.filter((slot) => slots.includes(slot))
}

/**
 * The panel a bar slot opens, or undefined when the slot is not a panel
 * trigger (the media transport glyphs, for example).
 */
export function panelForTriggerSlot(
  manifest: ConsumerManifest,
  slotId: string,
): ConsumerPanel | undefined {
  return manifest.panels.find((panel) => panel.trigger.slot === slotId)
}

/** The first bespoke component a panel declares, if any. */
export function panelComponent(panel: ConsumerPanel): string | undefined {
  for (const element of flattenElements(panel.elements)) {
    if (element.kind === "component") return element.component
  }
  return undefined
}

/** Every bespoke component a panel declares, in document order. */
export function panelComponents(panel: ConsumerPanel): readonly string[] {
  return flattenElements(panel.elements)
    .filter((element) => element.kind === "component")
    .map((element) => element.component)
}

/** The live open-state map the host owns (panel id → open). */
export type HostPanelOpenState = Readonly<Record<string, boolean>>

/** Whether a host-managed panel is open in a state map. */
export function isHostPanelOpen(
  state: HostPanelOpenState,
  panelId: string,
): boolean {
  return state[panelId] === true
}

/** Return a new open-state map with one panel toggled. */
export function withPanelOpen(
  state: HostPanelOpenState,
  panelId: string,
  open: boolean,
): HostPanelOpenState {
  if (isHostPanelOpen(state, panelId) === open) return state
  return { ...state, [panelId]: open }
}
