/**
 * The generic manifest panel host's open state (REQ-156).
 *
 * The app's own overlays keep their `state.ts` modules and registered flags.
 * A panel that exists only in `icon-consumer.yaml` gets its open flag here,
 * keyed by panel id and derived/named by `bar/manifest-panels.ts`
 * (`<panelId>Open`). This is the whole code seam a manifest-only panel needs:
 * no per-panel state module, no per-panel window file.
 *
 * AGS-only (createState). The pure reducer lives in `manifest-panels.ts` so the
 * stock-runner suite can test the open/close rule without a desktop.
 */

import { createState } from "ags"
import {
  isHostPanelOpen,
  withPanelOpen,
  type HostPanelOpenState,
} from "./manifest-panels.ts"

const [openState, setOpenState] = createState<HostPanelOpenState>({})

/** Whether a host-managed panel is open. */
export function hostPanelOpen(panelId: string): boolean {
  return isHostPanelOpen(openState(), panelId)
}

/** The whole host open-state map (the descriptor reads it as extra state). */
export function hostOpenSnapshot(): HostPanelOpenState {
  return openState()
}

/** Open or close one host-managed panel. */
export function setHostPanelOpen(panelId: string, open: boolean): void {
  setOpenState((current) => withPanelOpen(current, panelId, open))
}

export function openHostPanel(panelId: string): void {
  setHostPanelOpen(panelId, true)
}

export function closeHostPanel(panelId: string): void {
  setHostPanelOpen(panelId, false)
}

export function toggleHostPanel(panelId: string): void {
  setHostPanelOpen(panelId, !hostPanelOpen(panelId))
}

/** Dismiss every host-managed panel (the `popup-close` request). */
export function closeAllHostPanels(panelIds: readonly string[]): void {
  setOpenState((current) => {
    let next = current
    for (const panelId of panelIds) next = withPanelOpen(next, panelId, false)
    return next
  })
}
